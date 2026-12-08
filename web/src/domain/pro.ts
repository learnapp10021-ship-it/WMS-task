/* Pra RO (permintaan pembelian): impor dari laporan "Report Pra RO" (EAM/QAD), pelacakan status, dan input manual.
   Fungsi di sini murni (tanpa DOM/penyimpanan) supaya bisa diuji terhadap file asli. */
export interface ProItem { kode: string; nama: string; qty: number; um: string; spek: string; prog: string }
export interface ProStep { k: string; who: string; t: string }
export interface ProLog { t: string; by: string; text: string }
export interface Pro {
  no: string; src: string; ro: string; ref: string; dept: string; bu: string; site: string; dso: string; prog: string; urgent: string;
  pemohon: string; pengguna: string; butuh: string; akhir: string; ket: string; note: string;
  items: ProItem[]; steps: ProStep[]; manual: boolean; upd: string; log: ProLog[];
}
/* urutan alur Pra RO; status lain dari file tetap diterima apa adanya */
export const STAGES = ["Approval User", "Proses Pooling", "Proses Pricing", "Proses Buyer", "Parsial Proses Item", "Proses Selesai"];
export const isDone = (s: string) => /selesai/i.test(s) && !/parsial/i.test(s);
export const stageTone = (s: string): "ok" | "ip" | "w" | "od" | "" => (isDone(s) ? "ok" : /approval/i.test(s) ? "w" : /batal|tolak|reject/i.test(s) ? "od" : "ip");

const s = (v: unknown) => String(v ?? "").trim();
/* tanggal dari file: "2026-11-10 13:19:11.000", "09/11/2026" (dd/mm/yyyy), "2026-11-17" → "YYYY-MM-DD" atau "YYYY-MM-DD HH:mm"; tak dikenal → "" */
export function normDate(v: unknown): string {
  const t = s(v); let m = t.match(/^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d))?/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}${m[4] ? ` ${m[4]}:${m[5]}` : ""}`;
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d\d):(\d\d))?/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}${m[4] ? ` ${m[4]}:${m[5]}` : ""}`;
  return "";
}
export const dateMs = (d: string) => (d ? new Date(d.replace(" ", "T") + (d.length === 10 ? "T00:00:00" : ":00")).getTime() : 0);
const num = (v: unknown) => { const n = parseFloat(s(v).replace(",", ".")); return Number.isFinite(n) ? n : 0; };

export interface ParseResult { list: Pro[]; err: string }
/* rows: baris mentah sheet. Judul kolom dibaca dari dua baris judul (baris 2 memberi nama tahap approval). */
export function parsePro(rows: unknown[][], now = new Date().toISOString()): ParseResult {
  const hi = rows.findIndex((r) => r.some((c) => /^no\.?\s*pra\s*ro$/i.test(s(c))));
  if (hi < 0) return { list: [], err: "Kolom \"No. Pra RO\" tidak ditemukan. Pakai file Report Pra RO dari sistem, lengkap dengan baris judul." };
  const h = rows[hi].map((x) => s(x).toLowerCase()), sub = (rows[hi + 1] || []).map((x) => s(x));
  const f = (re: RegExp) => h.findIndex((x) => re.test(x));
  const ix = { no: f(/^no\.?\s*pra\s*ro$/), src: f(/^source$/), ro: f(/^no\.?\s*ro$/), dept: f(/^departemen ro$/), bu: f(/^bisnis unit$/), site: f(/^site$/), dso: f(/^department so$/),
    prog: f(/^progress$/), urgent: f(/^urgent/), pem: f(/^pemohon$/), butuh: f(/^tgl\.?\s*butuh$/), akhir: f(/^tgl\.?\s*akhir$/), peng: f(/^pengguna$/), qty: f(/^qty$/), um: f(/^um$/),
    kode: f(/^kode item$/), nama: f(/^nama item$/), spek: f(/^spek/), ket: f(/^ket\.?\s*detail$/), eam: f(/^ro eam$/) };
  if (ix.prog < 0) return { list: [], err: "Kolom \"Progress\" tidak ditemukan di file ini." };
  /* tahap approval: pasangan (nama, "Tgl...") pada baris judul kedua, mulai dari "Request" */
  const st0 = sub.findIndex((x) => /^request$/i.test(x)), cols: [number, string][] = [];
  if (st0 >= 0) for (let j = st0; j < sub.length - 1; j++) if (sub[j] && !/^tgl/i.test(sub[j]) && /^tgl/i.test(sub[j + 1])) cols.push([j, sub[j]]);
  const g = (r: unknown[], k: keyof typeof ix) => (ix[k] >= 0 ? s(r[ix[k]]) : "");
  const map = new Map<string, Pro>();
  rows.slice(hi + 2).forEach((r) => {
    const no = g(r, "no"); if (!no) return;
    let p = map.get(no);
    if (!p) {
      p = { no, src: g(r, "src"), ro: g(r, "ro"), ref: ix.eam >= 0 ? s(r[ix.eam + 3]) : "", dept: g(r, "dept"), bu: g(r, "bu"), site: g(r, "site"), dso: g(r, "dso"), prog: g(r, "prog"), urgent: g(r, "urgent"),
        pemohon: g(r, "pem"), pengguna: g(r, "peng"), butuh: normDate(r[ix.butuh]), akhir: normDate(r[ix.akhir]), ket: g(r, "ket"), note: "",
        items: [], steps: cols.map(([j, k]) => ({ k, who: s(r[j]), t: normDate(r[j + 1]) })), manual: false, upd: now, log: [] };
      map.set(no, p);
    }
    const kode = g(r, "kode"), nama = g(r, "nama");
    if (kode || nama) p.items.push({ kode, nama, qty: num(r[ix.qty]), um: g(r, "um"), spek: g(r, "spek"), prog: g(r, "prog") });
  });
  const list = [...map.values()];
  return { list, err: list.length ? "" : "Tidak ada baris data di file ini." };
}

export interface MergeStat { baru: number; berubah: number; sama: number; total: number }
/* gabungkan hasil impor ke daftar yang ada, kunci = No. Pra RO. Catatan, riwayat, dan data yang tidak ada di file dipertahankan; perubahan status dicatat. */
export function mergePro(cur: Pro[], inc: Pro[], by: string, now = new Date().toISOString()): { list: Pro[]; stat: MergeStat } {
  const m = new Map(cur.map((p) => [p.no, p])), stat: MergeStat = { baru: 0, berubah: 0, sama: 0, total: inc.length };
  inc.forEach((n) => {
    const o = m.get(n.no);
    if (!o) { m.set(n.no, { ...n, upd: now, log: [{ t: now, by, text: `Diimpor · status ${n.prog || "-"}` }] }); stat.baru++; return; }
    const log = o.log.slice();
    if (o.prog !== n.prog) { log.push({ t: now, by, text: `Status: ${o.prog || "-"} → ${n.prog || "-"}` }); stat.berubah++; } else stat.sama++;
    m.set(n.no, { ...n, note: o.note, manual: false, upd: now, log });
  });
  return { list: [...m.values()], stat };
}

/* input manual: satu barang per baris, "kode | nama | qty | satuan" (pemisah | ; atau tab) */
export function parseItems(text: string): ProItem[] {
  return text.split("\n").map((l) => l.split(/\s*[|;\t]\s*/)).filter((a) => a.some((x) => x.trim())).map((a) => ({
    kode: s(a[0]), nama: s(a[1]), qty: num(a[2]), um: s(a[3]), spek: "", prog: "" }));
}
export const itemsText = (it: ProItem[]) => it.map((i) => [i.kode, i.nama, i.qty || "", i.um].join(" | ")).join("\n");

/* menunggu di tahap mana: tahap terakhir yang sudah terisi */
export function lastStep(p: Pro): ProStep | null { for (let i = p.steps.length - 1; i >= 0; i--) if (p.steps[i].who || p.steps[i].t) return p.steps[i]; return null; }
export const sortPro = (a: Pro, b: Pro) => Number(isDone(a.prog)) - Number(isDone(b.prog)) || (dateMs(a.butuh) || 9e15) - (dateMs(b.butuh) || 9e15) || a.no.localeCompare(b.no, undefined, { numeric: true });
export const overdue = (p: Pro, nowMs = Date.now()) => !isDone(p.prog) && !!p.butuh && dateMs(p.butuh) + 864e5 <= nowMs;
export const ageDays = (p: Pro, nowMs = Date.now()) => { const t = dateMs(p.steps[0]?.t || ""); return t ? Math.max(0, Math.floor((nowMs - t) / 864e5)) : null; };
