/* Tes deviasi stock (domain/deviasi.ts, murni): kurang/lebih, persen dibulatkan ke atas, per area/hari/item. */
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { resolveDep } from "../scripts/deps.mjs";
const web = resolve(dirname(fileURLToPath(import.meta.url)), ".."), require = createRequire(import.meta.url);
const out = require(resolveDep("esbuild")).buildSync({ entryPoints: [resolve(web, "src/domain/deviasi.ts")], bundle: true, write: false, format: "cjs", platform: "node" }).outputFiles[0].text;
const m = { exports: {} }; new Function("module", "exports", "require", out)(m, m.exports, require);
const { deviasi, devPct, devTone } = m.exports;
const row = (sku, sys, act, x = 0) => ({ sku, name: "Brg " + sku, sys, act, x });
const E = (rack, area, t, ...rows) => ({ rack, area, e: { id: rack, t, a: "ok", rack, area, pic: "p", name: "p", type: "stock", rows } });

const r = deviasi([
  E("A1-01", "A1", "2026-12-01T03:00:00Z", row("1", 10, 8), row("2", 5, 5)),            /* kurang 2 */
  E("A1-02", "A1", "2026-12-01T04:00:00Z", row("1", 10, 13), row("3", 0, 4, 1)),         /* lebih 3 + barang asing 4 */
  E("B1-01", "B1", "2026-12-02T03:00:00Z", row("2", 5, 5)),                              /* sesuai */
  E("B1-02", "B1", "2026-12-02T04:00:00Z", row("1", 7, 0)),                              /* hilang 7 */
]);
assert.deepEqual([r.all.racks, r.all.rackDif, r.all.lines, r.all.lineDif], [4, 3, 6, 4]);
assert.equal(r.all.sys, 37); assert.equal(r.all.kurang, 9); assert.equal(r.all.lebih, 7); assert.equal(r.all.net, -2); assert.equal(r.all.dev, 16); assert.equal(r.all.asing, 1);
assert.equal(r.all.pct, 43.3, "16/37 = 43,24% dibulatkan ke atas");
assert.equal(r.areas[0][0], "A1", "area terbesar deviasinya di atas"); assert.equal(r.areas[0][1].dev, 9);
assert.deepEqual(r.days.map(([d, s]) => [d, s.dev]), [["2026-12-01", 9], ["2026-12-02", 7]]);
assert.deepEqual(r.items.map((i) => [i.sku, i.dev, i.kurang, i.lebih, i.racks]), [["1", 12, 9, 3, 3], ["3", 4, 0, 4, 1]], "barang 1 muncul di 3 rak; barang sesuai tidak masuk");
assert.deepEqual(r.racks.map((x) => x.rack), ["B1-02", "A1-02", "A1-01"].sort((a, b) => 0) && ["A1-02", "B1-02", "A1-01"].sort((a, b) => (({ "A1-02": 7, "B1-02": 7, "A1-01": 2 })[b] - ({ "A1-02": 7, "B1-02": 7, "A1-01": 2 })[a])), "rak diurutkan menurut deviasi");
assert.equal(deviasi([]).all.pct, null, "tanpa data = tanpa persen");
assert.equal(deviasi([E("X", "A", "2026-12-01T00:00:00Z", row("1", 0, 0))]).all.pct, null, "stok sistem 0 = tanpa persen");
assert.equal(deviasi([E("X", "A", "2026-12-01T00:00:00Z", row("1", 100, 99))]).all.pct, 1, "tepat 1%");
assert.equal(devPct(1, 3), 33.4, "dibulatkan ke atas"); assert.equal(devTone(2), "ok"); assert.equal(devTone(2.1), "wa"); assert.equal(devTone(5.1), "er"); assert.equal(devTone(null), "none");
assert.equal(deviasi([E("X", "A", "2026-12-01T00:00:00Z", row("1", 0.1, 0.3))]).all.lebih, 0.2, "desimal tidak berkoma panjang");
console.log("Tes deviasi stock LULUS");
