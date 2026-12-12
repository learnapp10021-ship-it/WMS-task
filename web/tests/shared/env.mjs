/* Lingkungan uji Supabase lokal: Postgres 16 + PostgREST asli (bukan tiruan), dengan peran anon/authenticated/authenticator dan JWT HS256 seperti Supabase.
   Prasyarat (sekali): apt install postgresql; unduh PostgREST (https://github.com/PostgREST/postgrest/releases) → POSTGREST_BIN (default /tmp/pgrst/postgrest).
   Dijalankan sebagai root di sandbox (psql lewat `su postgres`); sebagai non-root set PGSUPER="psql -h /var/run/postgresql" dst. Lihat docs/DEPLOY_VERCEL_SUPABASE.md bagian "Menguji lokal". */
import { spawn, spawnSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
export const SECRET = "test-secret-test-secret-test-secret-123456", PORT = +process.env.PGRST_PORT || 3999, DB = process.env.SO_DB || "so_test";
const b64 = (o) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");
export const jwt = (role) => { const h = b64({ alg: "HS256", typ: "JWT" }), p = b64({ role, iss: "supabase-test", iat: 1700000000, exp: 4102444800 }); return `${h}.${p}.${createHmac("sha256", SECRET).update(`${h}.${p}`).digest("base64url")}`; };
export const ANON = jwt("anon");
export function psql(sql, { db = DB, user = "postgres", input } = {}) {
  const r = spawnSync("su", [user, "-c", `psql -X -q -tA -v ON_ERROR_STOP=1 -d ${db}`], { input: input ?? sql, encoding: "utf8" });
  if (r.status !== 0) throw new Error((r.stderr || r.stdout).trim());
  return r.stdout.trim();
}
export const psqlTry = (sql, o) => { try { return { ok: true, out: psql(sql, o) }; } catch (e) { return { ok: false, err: e.message }; } };
let proc = null;
export async function startEnv({ fresh = true } = {}) {
  spawnSync("pg_ctlcluster", ["16", "main", "start"], { encoding: "utf8" });
  for (let i = 0; i < 40 && psqlTry("select 1", { db: "postgres" }).ok === false; i++) await new Promise((r) => setTimeout(r, 250));
  if (fresh) {
    psql(`do $$ begin if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if; if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if; if not exists (select 1 from pg_roles where rolname='authenticator') then create role authenticator noinherit login password 'authpw'; end if; end $$; grant anon, authenticated to authenticator; drop database if exists ${DB} with (force); create database ${DB};`, { db: "postgres" });
    psql("", { input: readFileSync(resolve(root, "supabase/shared.sql"), "utf8") });
  }
  writeFileSync("/tmp/pgrst.conf", `db-uri = "postgres://authenticator:authpw@127.0.0.1:5432/${DB}"\ndb-schemas = "public"\ndb-anon-role = "anon"\njwt-secret = "${SECRET}"\nserver-port = ${PORT}\nserver-host = "127.0.0.1"\n`);
  proc = spawn(process.env.POSTGREST_BIN || "/tmp/pgrst/postgrest", ["/tmp/pgrst.conf"], { stdio: ["ignore", "ignore", "pipe"] }); let err = ""; proc.stderr.on("data", (d) => (err += d));
  const url = `http://127.0.0.1:${PORT}`;
  for (let i = 0; i < 60; i++) { try { const r = await fetch(`${url}/rpc/so_ping`, { method: "POST", headers: hdr(), body: "{}" }); if (r.ok) return { url }; } catch { /* aún no */ } await new Promise((r) => setTimeout(r, 250)); }
  throw new Error("PostgREST tidak siap: " + err.slice(-400));
}
export const stopEnv = () => { if (proc) { proc.kill(); proc = null; } };
export const hdr = () => ({ "content-type": "application/json", apikey: ANON, authorization: `Bearer ${ANON}` });
/* panggil RPC; kembalikan { status, body } (tanpa melempar) */
export async function rpc(name, args = {}) { const r = await fetch(`http://127.0.0.1:${PORT}/rpc/${name}`, { method: "POST", headers: hdr(), body: JSON.stringify(args) }); let body = null; const t = await r.text(); try { body = JSON.parse(t); } catch { body = t; } return { status: r.status, body }; }
