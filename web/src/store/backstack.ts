/* Tombol Kembali (Android/iOS/browser) menutup lapisan paling atas dulu: dialog → panel → drawer menu. Tanpa ini, Kembali langsung keluar dari
   aplikasi walau ada panel yang terbuka. Setiap lapisan terbuka = satu entri riwayat. Menutup lapisan lewat tombol/Escape/latar mengembalikan
   riwayat (history.go) supaya tidak ada entri sisa. Halaman/tab tidak masuk riwayat (Kembali di layar utama = keluar, seperti aplikasi biasa).
   Operasi riwayat diserialkan: go(-n) baru dianggap selesai setelah popstate-nya tiba, supaya "tutup lalu langsung buka" tidak kacau. */
import { S, isWide, setNav, subscribe } from "./state.ts";
import { UI } from "./ui.ts";
import { closeSheet } from "./rack.ts";

let pushed = 0, busy = false, timer: ReturnType<typeof setTimeout> | 0 = 0;
const depth = () => (UI.dlg ? 1 : 0) + (S.sheet ? 1 : 0) + (S.nav && !isWide() ? 1 : 0); /* sidebar lebar (>=1024px) bukan lapisan */
function release() { busy = false; if (timer) clearTimeout(timer); timer = 0; sync(); }
function sync() {
  if (busy) return; const d = depth();
  if (d > pushed) { while (pushed < d) history.pushState({ so: ++pushed }, ""); }
  else if (d < pushed) { const n = pushed - d; pushed = d; busy = true; timer = setTimeout(release, 600); history.go(-n); } /* popstate yang datang setelah ini = milik kita */
}
function closeTop() {
  if (UI.dlg) UI.dlg.done(null); else if (S.sheet) closeSheet(); else if (S.nav && !isWide()) setNav(false);
}
export function initBackstack() {
  if (typeof history === "undefined" || typeof addEventListener !== "function") return;
  subscribe(sync);
  addEventListener("popstate", () => {
    if (busy) { release(); return; } /* selesainya history.go(-n) milik kita */
    if (pushed > 0) { pushed--; closeTop(); sync(); } /* pengguna menekan Kembali: tutup lapisan teratas */
  });
}
