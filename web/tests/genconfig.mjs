/* Tes scripts/gen-config.mjs: env → supabase-config.json, dan pengaman kunci rahasia. */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
const script = resolve(dirname(fileURLToPath(import.meta.url)), "../scripts/gen-config.mjs");
const jwt = (role) => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.sig`;
const run = (env) => { const out = mkdtempSync(join(tmpdir(), "gc-")), r = spawnSync("node", [script, out], { env: { PATH: process.env.PATH, ...env }, encoding: "utf8" }); return { code: r.status, text: r.stdout + r.stderr, file: join(out, "supabase-config.json") }; };
let r = run({ SUPABASE_URL: "https://abc.supabase.co/", SUPABASE_ANON_KEY: jwt("anon") });
assert.equal(r.code, 0); assert.deepEqual(JSON.parse(readFileSync(r.file, "utf8")), { url: "https://abc.supabase.co", anonKey: jwt("anon"), table: "items_master" }, "env SUPABASE_*");
assert.ok(!r.text.includes(jwt("anon")), "kunci tidak dicetak ke log");
r = run({ NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co/rest/v1", NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_abc123", SUPABASE_TABLE: "stok_master" });
assert.equal(r.code, 0); assert.deepEqual(JSON.parse(readFileSync(r.file, "utf8")), { url: "https://abc.supabase.co", anonKey: "sb_publishable_abc123", table: "stok_master" }, "nama integrasi Vercel + normalisasi /rest/v1");
r = run({}); assert.equal(r.code, 0); assert.equal(existsSync(r.file), false, "tanpa env: tidak menulis apa pun"); assert.match(r.text, /bawaan/);
for (const [name, env, re] of [
  ["service_role ditolak", { SUPABASE_URL: "https://abc.supabase.co", SUPABASE_ANON_KEY: jwt("service_role") }, /service_role/],
  ["sb_secret ditolak", { SUPABASE_URL: "https://abc.supabase.co", SUPABASE_ANON_KEY: "sb_secret_xyz" }, /SECRET/],
  ["hanya URL", { SUPABASE_URL: "https://abc.supabase.co" }, /KEDUANYA/],
  ["hanya KEY", { SUPABASE_ANON_KEY: jwt("anon") }, /KEDUANYA/],
  ["URL http ditolak", { SUPABASE_URL: "http://abc.supabase.co", SUPABASE_ANON_KEY: jwt("anon") }, /https/],
  ["JWT rusak", { SUPABASE_URL: "https://abc.supabase.co", SUPABASE_ANON_KEY: "eyJ-rusak" }, /JWT/],
  ["tabel aneh", { SUPABASE_URL: "https://abc.supabase.co", SUPABASE_ANON_KEY: jwt("anon"), SUPABASE_TABLE: "a;drop" }, /SUPABASE_TABLE/],
]) { r = run(env); assert.equal(r.code, 1, name); assert.equal(existsSync(r.file), false, name + ": tidak menulis file"); assert.match(r.text, re, name); }
console.log("Tes gen-config LULUS");
