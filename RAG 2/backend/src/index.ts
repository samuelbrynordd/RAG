import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import multer from "multer";
import rateLimit from "express-rate-limit";
import { ZodError } from "zod";
import { config } from "./config";
import authRoutes from "./routes/auth";
import documentRoutes from "./routes/documents";
import chatRoutes from "./routes/chat";

const app = express();
app.use(cors({ origin: config.clientOrigin }));
app.use(express.json());

// Every question costs money (LLM calls), so cap how fast one client can hit the API.
app.use("/api", rateLimit({ windowMs: 60_000, limit: 120 }));
app.use("/api/chat", rateLimit({ windowMs: 60_000, limit: 20 }));
app.use("/api/auth", rateLimit({ windowMs: 15 * 60_000, limit: 30 }));

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/chat", chatRoutes);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ZodError) {
    return res.status(400).json({ error: "Please check what you entered (password needs 6+ characters)." });
  }
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: "That file is too large (max 20 MB)." });
  }
  const status = (err as { status?: number })?.status;
  if (status && err instanceof Error) {
    return res.status(status).json({ error: err.message });
  }
  console.error(err);
  res.status(500).json({ error: "Something went wrong on the server." });
});

app.listen(config.port, () => console.log(`API running on http://localhost:${config.port}`));
