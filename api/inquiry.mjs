/*
 * Vercel Serverless funkcija: POST /api/inquiry
 * Promenljive okruženja podesite u Vercel Project Settings > Environment Variables (vidi .env.example).
 */
import { handleInquiry } from "../server/inquiry-handler.mjs";

export const config = { api: { bodyParser: { sizeLimit: "8mb" } } };

export default async function handler(req, res) {
  const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  const out = await handleInquiry({
    method: req.method,
    body: req.body,
    ip: fwd || (req.socket && req.socket.remoteAddress) || "unknown",
    origin: req.headers.origin || "",
  });
  for (const [k, v] of Object.entries(out.headers)) res.setHeader(k, v);
  res.status(out.status);
  if (out.json === null) return res.end();
  return res.send(JSON.stringify(out.json));
}
