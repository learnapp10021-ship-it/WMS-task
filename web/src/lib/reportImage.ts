/* Gambar PNG laporan harian (digambar di canvas, tanpa pustaka luar). Warna mengikuti design system di index.css. */
import { fmtPct, kpiPct, type Report } from "../domain/report.ts";
import { verdict, type Kpi } from "../domain/kpi.ts";

const C = { bg: "#ffffff", sub: "#f8f9fb", tx: "#101828", mut: "#5d6676", bd: "#e4e7ec", pri: "#1d4ed8", ok: "#067647", er: "#b42318", wa: "#b54708", track: "#eaecf0" };
const W = 1080, PAD = 48, ROW = 84, FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
const COL = { done: 660, item: 850, bin: W - PAD - 16 };
const color = (ok: number, k: Kpi) => { const t = verdict(ok, k.done, k.total).tone; return t === "none" ? C.tx : C[t]; };

export function reportPng(r: Report): string {
  const cv = document.createElement("canvas"), g = cv.getContext("2d")!;
  const font = (size: number, weight = 400) => (g.font = `${weight} ${size}px ${FONT}`);
  const text = (s: string, x: number, y: number, size: number, fill = C.tx, weight = 400, align: CanvasTextAlign = "left") => { font(size, weight); g.fillStyle = fill; g.textAlign = align; g.fillText(s, x, y); };
  const box = (x: number, y: number, w: number, h: number, fill: string) => { g.fillStyle = fill; g.fillRect(x, y, w, h); };
  /* potong teks yang terlalu panjang */
  const fit = (s: string, max: number, size: number) => { font(size); if (g.measureText(s).width <= max) return s; let t = s; while (t && g.measureText(t + "…").width > max) t = t.slice(0, -1); return t + "…"; };
  const wrap = (s: string, max: number, size: number) => { font(size); const out: string[] = []; let line = ""; s.split(" ").forEach((w) => { const next = line ? `${line} ${w}` : w; if (line && g.measureText(next).width > max) { out.push(line); line = w; } else line = next; }); out.push(line); return out; };

  cv.width = W; cv.height = 10;
  const notes = r.notes.flatMap((n) => wrap(n, W - PAD * 2, 24));
  const top = 640, H = top + 60 + (r.rows.length + 1) * ROW + 40 + notes.length * 36 + 32;
  cv.height = H; g.textBaseline = "alphabetic";
  box(0, 0, W, H, C.bg);
  box(0, 0, W, 196, C.pri);
  text("Laporan Harian SO Rak", PAD, 78, 52, "#fff", 700);
  text(`${r.date} · ${r.time}`, PAD, 128, 30, "#fff");
  text(fit(r.period, W - PAD * 2, 26), PAD, 168, 26, "#dbe6fe");

  const cw = (W - PAD * 2 - 32) / 2;
  ([["Kesesuaian Item WMS", r.all.itemOk], ["Stock per Bin", r.all.binOk]] as const).forEach(([label, ok], i) => {
    const x = PAD + i * (cw + 32), y = 228, k = r.all, bad = k.done - ok, bar = cw - 56;
    g.strokeStyle = C.bd; g.lineWidth = 2; g.strokeRect(x, y, cw, 300);
    text(label, x + 28, y + 52, 30, C.mut, 600);
    text(fmtPct(kpiPct(ok, k)), x + 28, y + 160, 100, color(ok, k), 700);
    box(x + 28, y + 188, bar, 14, C.track);
    if (k.total) { box(x + 28, y + 188, (bar * ok) / k.total, 14, C.ok); box(x + 28 + (bar * ok) / k.total, y + 188, (bar * bad) / k.total, 14, C.er); }
    text(`Sesuai ${ok}  ·  Tidak sesuai ${bad}`, x + 28, y + 244, 25, C.tx);
    text(`Belum dicek ${Math.max(0, k.total - k.done)}`, x + 28, y + 278, 25, C.mut);
  });
  text(`Rak dicek ${r.all.done} dari ${r.all.total}  ·  dicek hari itu ${r.fresh}`, PAD, 590, 32, C.tx, 600);

  let y = top;
  box(PAD, y, W - PAD * 2, 56, C.sub);
  text("Area & PIC", PAD + 16, y + 37, 24, C.mut, 600);
  ([["Rak dicek", COL.done], ["Item WMS", COL.item], ["Per Bin", COL.bin]] as const).forEach(([s, x]) => text(s, x, y + 37, 24, C.mut, 600, "right"));
  y += 56;
  const row = (name: string, pic: string, k: Kpi) => {
    text(fit(name, 440, 32), PAD + 16, y + (pic ? 38 : 52), 32, C.tx, 700);
    if (pic) text(fit(pic, 440, 23), PAD + 16, y + 68, 23, C.mut);
    text(`${k.done}/${k.total}`, COL.done, y + 52, 30, C.tx, 400, "right");
    text(fmtPct(kpiPct(k.itemOk, k)), COL.item, y + 52, 34, color(k.itemOk, k), 700, "right");
    text(fmtPct(kpiPct(k.binOk, k)), COL.bin, y + 52, 34, color(k.binOk, k), 700, "right");
    y += ROW; box(PAD, y - 2, W - PAD * 2, 2, C.bd);
  };
  r.rows.forEach((a) => row(`Area ${a.code}`, a.pic, a.k));
  box(PAD, y, W - PAD * 2, ROW - 2, C.sub); row("Semua area", "", r.all);
  y += 40; notes.forEach((n) => { text(n, PAD, y + 12, 24, C.mut); y += 36; });
  return cv.toDataURL("image/png");
}
