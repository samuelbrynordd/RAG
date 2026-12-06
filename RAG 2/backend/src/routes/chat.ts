import { Router } from "express";
import { z } from "zod";
import { pool } from "../db";
import { requireAuth } from "../middleware/auth";
import { graph } from "../agent/graph";

const router = Router();
router.use(requireAuth);

const body = z.object({
  question: z.string().min(1),
  conversationId: z.number().optional(),
});

router.post("/", async (req, res) => {
  const { question, conversationId } = body.parse(req.body);
  const userId = req.userId!;

  let convId = conversationId;
  if (convId) {
    const own = await pool.query("SELECT 1 FROM conversations WHERE id = $1 AND user_id = $2", [convId, userId]);
    if (!own.rowCount) return res.status(404).json({ error: "Conversation not found" });
  } else {
    const { rows } = await pool.query(
      "INSERT INTO conversations(user_id, title) VALUES($1, $2) RETURNING id",
      [userId, question.slice(0, 60)]
    );
    convId = rows[0].id;
  }

  await pool.query("INSERT INTO messages(conversation_id, role, content) VALUES($1, 'user', $2)", [convId, question]);

  const result = await graph.invoke({ question, query: question, userId, retries: 0 });

  await pool.query(
    "INSERT INTO messages(conversation_id, role, content, sources) VALUES($1, 'assistant', $2, $3)",
    [convId, result.answer, JSON.stringify(result.sources)]
  );

  res.json({ conversationId: convId, answer: result.answer, sources: result.sources });
});

router.get("/conversations", async (req, res) => {
  const { rows } = await pool.query(
    "SELECT id, title, created_at FROM conversations WHERE user_id = $1 ORDER BY created_at DESC",
    [req.userId]
  );
  res.json(rows);
});

router.get("/conversations/:id", async (req, res) => {
  const { rows } = await pool.query(
    `SELECT m.role, m.content, m.sources, m.created_at
     FROM messages m JOIN conversations c ON c.id = m.conversation_id
     WHERE c.id = $1 AND c.user_id = $2 ORDER BY m.id`,
    [req.params.id, req.userId]
  );
  res.json(rows);
});

export default router;
