/*
 * Produkcijski build u folder dist/ (izvorni fajlovi ostaju DEMO verzija sa noindex).
 *
 *   node scripts/build-production.mjs                 slike se preuzimaju u dist/assets/img
 *   node scripts/build-production.mjs --remote-images slike ostaju na WordPress adresama (samo za probu)
 *
 * Env (vidi .env.example): PUBLIC_SITE_URL, PUBLIC_INQUIRY_ENDPOINT, INQUIRY_UPLOADS_ENABLED
 *
 * Šta radi:
 *  - robots meta "noindex, nofollow" -> "index, follow" (index.html i politika-privatnosti.html)
 *  - dodaje canonical i og:url sa produkcijskim domenom
 *  - upisuje site-config.js sa javnom adresom endpointa (bez ikakvih tajnih podataka)
 *  - pravi robots.txt i sitemap.xml za stranice koje build sadrži
 *  - preuzima korišćene WordPress slike i prepisuje adrese na /assets/img/
 * Ništa ne objavljuje i ne menja DNS.
 */
import { mkdir, readFile, writeFile, rm, copyFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const SITE = (process.env.PUBLIC_SITE_URL || "https://odkapijedovrata.rs").replace(/\/+$/, "");
const ENDPOINT = process.env.PUBLIC_INQUIRY_ENDPOINT || "/api/inquiry";
const UPLOADS = String(process.env.INQUIRY_UPLOADS_ENABLED || "").toLowerCase() === "true";
const REMOTE = process.argv.includes("--remote-images");
const WP = /https:\/\/odkapijedovrata\.rs\/wp-content\/uploads\/[^\s"',)]+/g;

function setRobots(html) {
  const out = html
    .replace(/<!-- (DEMO|DEMO i NACRT):[^>]*-->\n?/g, "")
    .replace('<meta name="robots" content="noindex, nofollow">', '<meta name="robots" content="index, follow, max-image-preview:large">');
  if (out.includes("noindex")) throw new Error("noindex je ostao u produkcijskom HTML-u");
  return out;
}

function addCanonical(html, url) {
  if (html.includes('rel="canonical"')) return html;
  return html.replace('<meta name="robots"', `<link rel="canonical" href="${url}">\n<meta property="og:url" content="${url}">\n<meta name="robots"`);
}

async function localizeImages(html, seen) {
  const urls = [...new Set(html.match(WP) || [])];
  for (const u of urls) {
    if (seen.has(u)) continue;
    const name = path.basename(new URL(u).pathname);
    const res = await fetch(u);
    if (!res.ok) throw new Error(`Slika nije dostupna (${res.status}): ${u}`);
    await writeFile(path.join(dist, "assets", "img", name), Buffer.from(await res.arrayBuffer()));
    seen.set(u, name);
    console.log("  slika:", name);
  }
  // Apsolutne adrese za og:image i JSON-LD, relativne od korena sajta za ostalo
  return html
    .replace(/(content=|"logo": |"image": )"(https:\/\/odkapijedovrata\.rs\/wp-content\/uploads\/[^"]+)"/g, (m, k, u) => `${k}"${SITE}/assets/img/${path.basename(new URL(u).pathname)}"`)
    .replace(WP, (u) => `/assets/img/${path.basename(new URL(u).pathname)}`);
}

async function main() {
  if (existsSync(dist)) await rm(dist, { recursive: true, force: true });
  await mkdir(path.join(dist, "assets", "img"), { recursive: true });
  const seen = new Map();
  const pages = [
    { src: "index.html", url: SITE + "/" },
    { src: "politika-privatnosti.html", out: "politika-privatnosti/index.html", url: SITE + "/politika-privatnosti/" },
  ];
  for (const p of pages) {
    let html = await readFile(path.join(root, p.src), "utf8");
    html = setRobots(html);
    html = addCanonical(html, p.url);
    html = html
      .replace(/href="politika-privatnosti\.html"/g, 'href="/politika-privatnosti/"')
      .replace(/href="\.\/(#[^"]*)?"/g, (m, h) => `href="/${h || ""}"`);
    if (!REMOTE) html = await localizeImages(html, seen);
    const out = path.join(dist, p.out || p.src);
    await mkdir(path.dirname(out), { recursive: true });
    await writeFile(out, html, "utf8");
    console.log("strana:", path.relative(dist, out));
  }
  await copyFile(path.join(root, "inquiry-validation.js"), path.join(dist, "inquiry-validation.js"));
  await writeFile(path.join(dist, "site-config.js"), `window.SITE_CONFIG = ${JSON.stringify({ inquiryEndpoint: ENDPOINT, uploadsEnabled: UPLOADS })};\n`, "utf8");
  const today = new Date().toISOString().slice(0, 10);
  await writeFile(path.join(dist, "robots.txt"), `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`, "utf8");
  await writeFile(path.join(dist, "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    pages.map((p) => `  <url><loc>${p.url}</loc><lastmod>${today}</lastmod></url>`).join("\n") +
    `\n</urlset>\n`, "utf8");
  console.log(`Gotovo: dist/ (endpoint ${ENDPOINT}, upload ${UPLOADS ? "uključen" : "isključen"}, slike ${REMOTE ? "udaljene" : "lokalne"})`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
