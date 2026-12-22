/*
 * Prijem upita sa sajta. Bez zavisnosti (Node 18+ zbog globalnog fetch).
 *
 * Tajni podaci se čitaju isključivo iz promenljivih okruženja (env) na serveru.
 * Uspeh (200 { ok: true }) vraća se SAMO kada provajder potvrdi prijem poruke.
 *
 * INQUIRY_PROVIDER:
 *   resend  - šalje email preko Resend API (RESEND_API_KEY, INQUIRY_TO, INQUIRY_FROM)
 *   outbox  - samo za lokalni razvoj: upisuje upit u fajl; odbija rad kada je NODE_ENV=production
 *   (prazno) - nije podešeno: vraća 503, forma prikazuje grešku, upit se ne gubi tiho
 */
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const require = createRequire(import.meta.url);
const V = require("../inquiry-validation.js");

const buckets = new Map();

function intEnv(env, name, fallback) {
  const n = parseInt(env[name], 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/* Jednostavno ograničenje po IP adresi, u memoriji jedne instance servera. */
export function rateLimit(key, env = process.env, now = Date.now()) {
  const max = intEnv(env, "RATE_LIMIT_MAX", 5);
  const windowMs = intEnv(env, "RATE_LIMIT_WINDOW_MS", 10 * 60 * 1000);
  const hits = (buckets.get(key) || []).filter((t) => now - t < windowMs);
  if (hits.length >= max) {
    buckets.set(key, hits);
    return { allowed: false, retryAfter: Math.ceil((windowMs - (now - hits[0])) / 1000) };
  }
  hits.push(now);
  buckets.set(key, hits);
  if (buckets.size > 5000) for (const [k, v] of buckets) if (!v.some((t) => now - t < windowMs)) buckets.delete(k);
  return { allowed: true };
}
export function resetRateLimit() { buckets.clear(); }

export function config(env = process.env) {
  const provider = (env.INQUIRY_PROVIDER || "").trim().toLowerCase();
  const uploadsEnabled = String(env.INQUIRY_UPLOADS_ENABLED || "").toLowerCase() === "true";
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  let problem = null;
  if (!provider) problem = "INQUIRY_PROVIDER nije podešen";
  else if (provider === "resend") {
    if (!env.RESEND_API_KEY) problem = "RESEND_API_KEY nije podešen";
    else if (!env.INQUIRY_TO) problem = "INQUIRY_TO nije podešen";
    else if (!env.INQUIRY_FROM) problem = "INQUIRY_FROM nije podešen";
  } else if (provider === "outbox") {
    if ((env.NODE_ENV || "").toLowerCase() === "production") problem = "outbox je samo za lokalni razvoj";
  } else problem = "nepoznat INQUIRY_PROVIDER: " + provider;
  return { provider, uploadsEnabled, allowed, problem, ready: !problem };
}

export function corsHeaders(origin, env = process.env) {
  const { allowed } = config(env);
  const h = { "Vary": "Origin" };
  if (origin && allowed.includes(origin)) {
    h["Access-Control-Allow-Origin"] = origin;
    h["Access-Control-Allow-Methods"] = "POST, OPTIONS";
    h["Access-Control-Allow-Headers"] = "Content-Type, Accept";
    h["Access-Control-Max-Age"] = "600";
  }
  return h;
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function buildMessage(v, meta) {
  const rows = [
    ["Ime i prezime", v.ime],
    ["Telefon", v.telefonNormalized + (v.telefon !== v.telefonNormalized ? " (uneto: " + v.telefon + ")" : "")],
    ["Email", v.email || "nije unet"],
    ["Kategorija", v.kategorija],
    ["Mesto projekta", v.lokacija],
    ["Okvirne dimenzije", v.dimenzije || "nisu unete"],
    ["Prilog", v.prilog ? v.prilog.name : "bez priloga"],
  ];
  const subject = `Novi upit: ${v.kategorija}, ${v.lokacija} (${v.ime})`;
  const text = rows.map(([k, val]) => `${k}: ${val}`).join("\n") + `\n\nOpis projekta:\n${v.poruka}\n\nPrimljeno: ${meta.receivedAt}\n`;
  const html =
    `<h2 style="font-family:Georgia,serif">Novi upit sa sajta</h2><table cellpadding="6" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px">` +
    rows.map(([k, val]) => `<tr><td style="color:#666;vertical-align:top">${esc(k)}</td><td><strong>${esc(val)}</strong></td></tr>`).join("") +
    `</table><p style="font-family:Arial,sans-serif;font-size:14px;white-space:pre-wrap">${esc(v.poruka)}</p>` +
    `<p style="font-family:Arial,sans-serif;font-size:12px;color:#888">Primljeno: ${esc(meta.receivedAt)}</p>`;
  return { subject, text, html };
}

async function deliverResend(v, msg, env) {
  const body = {
    from: env.INQUIRY_FROM,
    to: env.INQUIRY_TO.split(",").map((s) => s.trim()).filter(Boolean),
    subject: msg.subject,
    text: msg.text,
    html: msg.html,
  };
  if (v.email) body.reply_to = v.email;
  if (v.prilog) body.attachments = [{ filename: v.prilog.name, content: v.prilog.data }];
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Authorization": "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.id) throw new Error("Resend je odbio poruku: HTTP " + res.status + " " + (json.message || ""));
  return json.id;
}

async function deliverOutbox(v, msg, env, meta) {
  const dir = path.resolve(env.OUTBOX_DIR || "outbox");
  await mkdir(dir, { recursive: true });
  const id = meta.receivedAt.replace(/[:.]/g, "-") + "-" + crypto.randomBytes(3).toString("hex");
  const record = { id, receivedAt: meta.receivedAt, subject: msg.subject, values: { ...v, prilog: v.prilog ? { name: v.prilog.name, type: v.prilog.type, bytes: Buffer.from(v.prilog.data, "base64").length } : null } };
  await writeFile(path.join(dir, "upit-" + id + ".json"), JSON.stringify(record, null, 2), "utf8");
  return id;
}

/*
 * Glavna funkcija. Vraća { status, headers, json } i ne zavisi od okvira (Vercel, Node http, ...).
 * input: { method, body (objekat ili JSON string), ip, origin, env, now }
 */
export async function handleInquiry({ method, body, ip = "unknown", origin = "", env = process.env, now = Date.now() }) {
  const headers = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...corsHeaders(origin, env) };
  const reply = (status, json, extra = {}) => ({ status, headers: { ...headers, ...extra }, json });

  if (method === "OPTIONS") return reply(204, null);
  if (method !== "POST") return reply(405, { ok: false, error: "method_not_allowed" }, { Allow: "POST, OPTIONS" });

  const cfg = config(env);
  if (origin && cfg.allowed.length && !cfg.allowed.includes(origin)) return reply(403, { ok: false, error: "origin_not_allowed" });

  let data = body;
  if (typeof data === "string") {
    try { data = JSON.parse(data); } catch { return reply(400, { ok: false, error: "invalid_json" }); }
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return reply(400, { ok: false, error: "invalid_body" });

  const rl = rateLimit(ip, env, now);
  if (!rl.allowed) return reply(429, { ok: false, error: "rate_limited" }, { "Retry-After": String(rl.retryAfter) });

  const result = V.validate(data, { uploadsEnabled: cfg.uploadsEnabled, now });
  if (result.spam) return reply(400, { ok: false, error: "rejected" });
  if (!result.ok) return reply(422, { ok: false, error: "validation", errors: result.errors });

  if (!cfg.ready) {
    console.error("[upit] prijem nije podešen:", cfg.problem);
    return reply(503, { ok: false, error: "not_configured" });
  }

  const meta = { receivedAt: new Date(now).toISOString() };
  const msg = buildMessage(result.values, meta);
  try {
    const id = cfg.provider === "resend" ? await deliverResend(result.values, msg, env) : await deliverOutbox(result.values, msg, env, meta);
    return reply(200, { ok: true, id });
  } catch (err) {
    console.error("[upit] slanje nije uspelo:", err && err.message);
    return reply(502, { ok: false, error: "delivery_failed" });
  }
}

export function maxBodyBytes(env = process.env) {
  return config(env).uploadsEnabled ? 8 * 1024 * 1024 : 64 * 1024;
}
