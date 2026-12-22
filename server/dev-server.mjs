/*
 * Lokalni server za razvoj i testiranje: statički fajlovi + POST /api/inquiry.
 *   node server/dev-server.mjs            (port 8787, čita .env ako postoji)
 *   PORT=9000 node server/dev-server.mjs
 * Nije namenjen za produkciju.
 */
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { handleInquiry, config, maxBodyBytes } from "./inquiry-handler.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/* Minimalno čitanje .env (KEY=vrednost), bez spoljnih paketa; postojeće env vrednosti imaju prednost. */
const envFile = path.join(root, ".env");
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || line.trim().startsWith("#")) continue;
    const val = m[2].replace(/^(['"])(.*)\1$/, "$2");
    if (process.env[m[1]] === undefined) process.env[m[1]] = val;
  }
}

const PORT = parseInt(process.env.PORT, 10) || 8787;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".xml": "application/xml", ".txt": "text/plain; charset=utf-8", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon" };
const BLOCKED = /^\/(\.env|\.git|server|api|outbox|scripts|node_modules)(\/|$)/;

function siteConfig() {
  const c = config();
  return `window.SITE_CONFIG = ${JSON.stringify({ inquiryEndpoint: "/api/inquiry", uploadsEnabled: c.uploadsEnabled })};\n`;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/api/inquiry") {
    const limit = maxBodyBytes();
    let size = 0; const chunks = [];
    req.on("data", (c) => { size += c.length; if (size > limit) { res.writeHead(413, { "Content-Type": "application/json" }); res.end('{"ok":false,"error":"too_large"}'); req.destroy(); } else chunks.push(c); });
    req.on("end", async () => {
      if (res.writableEnded) return;
      const out = await handleInquiry({ method: req.method, body: Buffer.concat(chunks).toString("utf8") || "{}", ip: req.socket.remoteAddress, origin: req.headers.origin || "" });
      res.writeHead(out.status, out.headers);
      res.end(out.json === null ? undefined : JSON.stringify(out.json));
    });
    return;
  }
  if (url.pathname === "/site-config.js") {
    res.writeHead(200, { "Content-Type": TYPES[".js"], "Cache-Control": "no-store" });
    return res.end(siteConfig());
  }
  let p = decodeURIComponent(url.pathname);
  if (BLOCKED.test(p)) { res.writeHead(404); return res.end("Not found"); }
  if (p.endsWith("/")) p += "index.html";
  const file = path.join(root, p);
  if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
  try {
    const st = await stat(file);
    if (!st.isFile()) throw new Error("not file");
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(await readFile(file));
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
});

server.listen(PORT, "127.0.0.1", () => {
  const c = config();
  console.log(`Dev server: http://127.0.0.1:${PORT}/`);
  console.log(c.ready ? `Prijem upita: ${c.provider}` : `Prijem upita NIJE podešen (${c.problem}); forma će dobiti grešku 503.`);
});
