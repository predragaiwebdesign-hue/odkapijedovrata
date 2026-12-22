/* Testovi validacije i serverske obrade upita: node --test tests/ */
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdtemp, readdir, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { handleInquiry, resetRateLimit, config } from "../server/inquiry-handler.mjs";

const require = createRequire(import.meta.url);
const V = require("../inquiry-validation.js");

const NOW = 1_800_000_000_000;
const valid = () => ({
  ime: "Petar Test", telefon: "064 000 0000", email: "", kategorija: "Kamen",
  lokacija: "Obrenovac", dimenzije: "", poruka: "Fasada od lomljenog kamena, oko 40 m2.",
  website: "", startedAt: NOW - 60_000,
});

test("normalizacija telefona", () => {
  assert.equal(V.normalizePhone("069 393 50 90"), "+381693935090");
  assert.equal(V.normalizePhone("+381 69 393 50 90"), "+381693935090");
  assert.equal(V.normalizePhone("00381693935090"), "+381693935090");
  assert.equal(V.normalizePhone("011/123-4567"), "+381111234567");
  assert.equal(V.normalizePhone("+49 151 2345 6789"), "+4915123456789");
  assert.equal(V.normalizePhone("12345"), null);
  assert.equal(V.normalizePhone("0693935090abc"), null);
  assert.equal(V.normalizePhone(""), null);
});

test("email provera", () => {
  assert.ok(V.isEmail("ime@primer.rs"));
  assert.ok(!V.isEmail("ime@primer"));
  assert.ok(!V.isEmail("ime primer@x.rs"));
});

test("obavezna polja i kategorija", () => {
  const r = V.validate({ ...valid(), ime: "", telefon: "12", kategorija: "", lokacija: "", poruka: "kratko" }, { skipTiming: true });
  assert.equal(r.ok, false);
  assert.deepEqual(Object.keys(r.errors).sort(), ["ime", "kategorija", "lokacija", "poruka", "telefon"]);
  assert.ok(V.validate({ ...valid(), kategorija: "Nešto drugo" }, { skipTiming: true }).errors.kategorija);
  assert.equal(V.validate(valid(), { skipTiming: true }).ok, true);
});

test("prilog se odbija kada slanje fotografija nije uključeno", () => {
  const r = V.validate({ ...valid(), prilog: { name: "a.jpg", type: "image/jpeg", data: "QUJD" } }, { skipTiming: true, uploadsEnabled: false });
  assert.ok(r.errors.prilog);
  const ok = V.validate({ ...valid(), prilog: { name: "a.jpg", type: "image/jpeg", data: "QUJD" } }, { skipTiming: true, uploadsEnabled: true });
  assert.equal(ok.ok, true);
  const bad = V.validate({ ...valid(), prilog: { name: "a.pdf", type: "application/pdf", data: "QUJD" } }, { skipTiming: true, uploadsEnabled: true });
  assert.ok(bad.errors.prilog);
});

test("server: bez podešenog provajdera vraća 503, nikad uspeh", async () => {
  resetRateLimit();
  const out = await handleInquiry({ method: "POST", body: valid(), ip: "a", env: {}, now: NOW });
  assert.equal(out.status, 503);
  assert.equal(out.json.ok, false);
});

test("server: zamka za botove i prebrzo slanje", async () => {
  resetRateLimit();
  const env = { INQUIRY_PROVIDER: "outbox" };
  assert.equal((await handleInquiry({ method: "POST", body: { ...valid(), website: "http://spam" }, ip: "b", env, now: NOW })).status, 400);
  assert.equal((await handleInquiry({ method: "POST", body: { ...valid(), startedAt: NOW - 500 }, ip: "b", env, now: NOW })).status, 400);
});

test("server: greške validacije vraćaju 422 sa poljima", async () => {
  resetRateLimit();
  const out = await handleInquiry({ method: "POST", body: { ...valid(), telefon: "x" }, ip: "c", env: { INQUIRY_PROVIDER: "outbox" }, now: NOW });
  assert.equal(out.status, 422);
  assert.ok(out.json.errors.telefon);
});

test("server: ograničenje broja upita (429)", async () => {
  resetRateLimit();
  const dir = await mkdtemp(path.join(os.tmpdir(), "upit-"));
  const env = { INQUIRY_PROVIDER: "outbox", OUTBOX_DIR: dir, RATE_LIMIT_MAX: "2" };
  assert.equal((await handleInquiry({ method: "POST", body: valid(), ip: "d", env, now: NOW })).status, 200);
  assert.equal((await handleInquiry({ method: "POST", body: valid(), ip: "d", env, now: NOW + 1 })).status, 200);
  const third = await handleInquiry({ method: "POST", body: valid(), ip: "d", env, now: NOW + 2 });
  assert.equal(third.status, 429);
  assert.ok(Number(third.headers["Retry-After"]) > 0);
});

test("server: outbox upisuje upit sa normalizovanim telefonom", async () => {
  resetRateLimit();
  const dir = await mkdtemp(path.join(os.tmpdir(), "upit-"));
  const out = await handleInquiry({ method: "POST", body: JSON.stringify(valid()), ip: "e", env: { INQUIRY_PROVIDER: "outbox", OUTBOX_DIR: dir }, now: NOW });
  assert.equal(out.status, 200);
  assert.equal(out.json.ok, true);
  const files = await readdir(dir);
  assert.equal(files.length, 1);
  const rec = JSON.parse(await readFile(path.join(dir, files[0]), "utf8"));
  assert.equal(rec.values.telefonNormalized, "+381640000000");
  assert.equal(rec.values.kategorija, "Kamen");
});

test("server: outbox se odbija u produkciji", () => {
  assert.equal(config({ INQUIRY_PROVIDER: "outbox", NODE_ENV: "production" }).ready, false);
});

test("server: resend bez ključa nije spreman", () => {
  assert.equal(config({ INQUIRY_PROVIDER: "resend", INQUIRY_TO: "a@b.rs", INQUIRY_FROM: "c@d.rs" }).ready, false);
});

test("server: nedozvoljen origin i pogrešna metoda", async () => {
  resetRateLimit();
  const env = { INQUIRY_PROVIDER: "outbox", ALLOWED_ORIGINS: "https://odkapijedovrata.rs" };
  assert.equal((await handleInquiry({ method: "POST", body: valid(), ip: "f", origin: "https://zlo.example", env, now: NOW })).status, 403);
  assert.equal((await handleInquiry({ method: "GET", ip: "f", env, now: NOW })).status, 405);
});

test("server: neispravan JSON", async () => {
  resetRateLimit();
  assert.equal((await handleInquiry({ method: "POST", body: "{nije json", ip: "g", env: { INQUIRY_PROVIDER: "outbox" }, now: NOW })).status, 400);
});
