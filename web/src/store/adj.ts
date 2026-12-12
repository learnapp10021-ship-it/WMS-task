/* Admin mencatat hasil SO yang sudah di-upload ke WMS (atau mencabut catatan itu). Hanya menambah entri log "adj"; hasil SO tidak diubah. */
import type { Entry } from "../lib/types.ts";
import { fdt } from "../lib/util.ts";
import { adjustedBy, pname, role, scope } from "../domain/derive.ts";
import { S, repaint } from "./state.ts";
import { ask, notify } from "./ui.ts";
import { addLog } from "./rack.ts";

export async function tandaiAdj() {
  if (role() !== "admin") return;
  const sel = scope().sel.filter(([, e]) => !adjustedBy(e.id)); if (!sel.length) { notify("in", "Tidak ada rak baru", { detail: "Semua rak di pilihan ini sudah ditandai.", key: "adj" }); return; }
  if (!(await ask(`Tandai ${sel.length} rak sudah di-upload ke WMS?\nPastikan file Tahap 1 dan Tahap 2 sudah selesai di-upload. Rak ini tidak muncul lagi di "Belum di-adjust".`, { ok: "Sudah di-upload" }))) return;
  const ids = scope().sel.filter(([, e]) => !adjustedBy(e.id)).map(([, e]) => e.id); if (!ids.length) return;
  addLog({ a: "adj", rack: "", area: "", rows: [], ids }); repaint();
  notify("ok", "Adjustment dicatat", { detail: `${ids.length} rak ditandai sudah di-upload ke WMS`, key: "adj" });
}
export async function bukaAdj(e: Entry) {
  if (role() !== "admin") return;
  const n = (e.ids || []).filter((i) => adjustedBy(i) === e).length; if (!n) return;
  if (!(await ask(`Buka lagi ${n} rak yang ditandai ${fdt(e.t)} oleh ${pname(e.pic) || e.name}?\nRak itu kembali ke "Belum di-adjust" dan ikut file berikutnya. Lakukan ini hanya bila file belum jadi di-upload ke WMS.`, { ok: "Buka lagi", danger: true }))) return;
  addLog({ a: "adj", rack: "", area: "", rows: [], ids: (e.ids || []).filter((i) => adjustedBy(i) === e), buka: true }); S.batch = ""; repaint();
  notify("in", "Tanda adjustment dibuka", { detail: `${n} rak kembali ke Belum di-adjust`, key: "adj" });
}
