/* Cari paket di node_modules proyek, atau di folder EXTRA_NODE_MODULES (dipisah ':') */
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dirs = [join(here, "node_modules"), ...(process.env.EXTRA_NODE_MODULES || "").split(":").filter(Boolean)];
export function depRoot(name) {
  const d = dirs.find((x) => existsSync(join(x, name, "package.json")));
  if (!d) throw new Error(`Paket "${name}" tidak ditemukan. Jalankan npm install, atau set EXTRA_NODE_MODULES.`);
  return d;
}
export const resolveDep = (name) => createRequire(join(depRoot(name), "_.js")).resolve(name);
