import express from "express";
import { db } from "./db.js";

export const app = express();
app.use(express.json());

app.get("/api/health", async (_req, res) => {
  await db.$queryRaw`SELECT 1`;
  res.json({ ok: true });
});
