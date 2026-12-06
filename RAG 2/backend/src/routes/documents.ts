import { Router } from "express";
import multer from "multer";
import { pool } from "../db";
import { requireAuth } from "../middleware/auth";
import { ingestFile } from "../ingestion/ingest";

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
  // only accept PDF and plain-text files
  fileFilter: (_req, file, cb) => {
    const ok = file.mimetype === "application/pdf" || file.mimetype === "text/plain";
    cb(ok ? null : Object.assign(new Error("Only PDF and TXT files are allowed."), { status: 400 }));
  },
});

router.use(requireAuth);

router.post("/", upload.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No file uploaded" });
  const { rows } = await pool.query(
    "INSERT INTO documents(user_id, filename) VALUES($1, $2) RETURNING id, filename, status",
    [req.userId, req.file.originalname]
  );
  // process in the background; the client polls GET /api/documents for status
  ingestFile(rows[0].id, req.userId!, req.file).catch(console.error);
  res.status(202).json(rows[0]);
});

router.get("/", async (req, res) => {
  const { rows } = await pool.query(
    "SELECT id, filename, status, created_at FROM documents WHERE user_id = $1 ORDER BY created_at DESC",
    [req.userId]
  );
  res.json(rows);
});

router.delete("/:id", async (req, res) => {
  await pool.query("DELETE FROM documents WHERE id = $1 AND user_id = $2", [req.params.id, req.userId]);
  res.status(204).end();
});

export default router;
