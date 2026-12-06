import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { pool } from "../db";
import { config } from "../config";

const router = Router();
const body = z.object({ email: z.string().email(), password: z.string().min(6) });

const sign = (userId: number) =>
  jwt.sign({ userId }, config.jwtSecret, { expiresIn: "7d" });

router.post("/register", async (req, res) => {
  const { email, password } = body.parse(req.body);
  const hash = await bcrypt.hash(password, 10);
  try {
    const { rows } = await pool.query(
      "INSERT INTO users(email, password_hash) VALUES($1, $2) RETURNING id",
      [email, hash]
    );
    res.status(201).json({ token: sign(rows[0].id) });
  } catch {
    res.status(409).json({ error: "Email already registered" });
  }
});

router.post("/login", async (req, res) => {
  const { email, password } = body.parse(req.body);
  const { rows } = await pool.query("SELECT id, password_hash FROM users WHERE email = $1", [email]);
  if (!rows[0] || !(await bcrypt.compare(password, rows[0].password_hash))) {
    return res.status(401).json({ error: "Invalid credentials" });
  }
  res.json({ token: sign(rows[0].id) });
});

export default router;
