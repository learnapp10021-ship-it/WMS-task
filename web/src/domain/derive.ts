/* Turunan data, jadwal, status, notifikasi, hak akses. Padanan 1:1 aplikasi asli. */
import type { Alert, Area, Conf, DoneMap, Entry, Eval, Period, Person, Rack, Sched } from "../lib/types.ts";
import { addDays, atTime, dateVal, dayStart, dur, fdt, fdy, nat, r6 } from "../lib/util.ts";
import { D, R, S, onDirty } from "../store/state.ts";

/* Cache turunan. Prinsip: cache TIDAK PERNAH dipakai bila sumber datanya berubah.
   - entries(): kunci = identitas R.log / R.legacy / D.log + panjang D.log (riwayat hanya ditambah atau diganti utuh).
   - doneIn(): hasil per (awal, akhir) dan hanya berlaku untuk satu hasil entries() yang sama.
   - allRacks(): dibuang setiap emit() (isi D.racks / konfigurasi diubah di tempat).
   Sebelumnya semuanya dihitung ulang di setiap emit() (juga untuk klik UI biasa). Lihat docs/PERFORMANCE.md. */
let CE: Entry[] | null = null, CK: unknown[] = [], CD = new Map<string, DoneMap>();
let CR: Record<string, Rack> | null = null;
onDirty(() => { CR = null; });
const TS = new WeakMap<Entry, number>();
const ts = (e: Entry) => { let t = TS.get(e); if (t === undefined) { t = Date.parse(e.t); TS.set(e, t); } return t; };
const stale = () => !CE || CK[0] !== R.log || CK[1] !== R.legacy || CK[2] !== D.log || CK[3] !== D.log.length;
export function entries(): Entry[] {
  if (!stale()) return CE!; const m = new Map<string, Entry>();
  [R.legacy, ...Object.values(R.log), D.log].forEach((l) => l.forEach((e) => m.set(e.id, e)));
  CK = [R.log, R.legacy, D.log, D.log.length]; CD = new Map();
  return (CE = [...m.values()].sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0)));
}
/* rak selesai di rentang waktu; entri "batal" membatalkan hasil sejak awal siklusnya. Hasilnya read-only (di-cache). */
export function doneIn(start: number, end: number): DoneMap {
  const list = entries(), key = start + "|" + end, hit = CD.get(key); if (hit) return hit;
  const m: DoneMap = {};
  for (const e of list) {
    const t = ts(e);
    if (e.a === "ok") { if (t >= start && t < end) m[e.rack] = { e, first: m[e.rack] ? m[e.rack].first : t }; }
    else if (m[e.rack] && ts(m[e.rack].e) >= (+(e.from as number) || 0)) delete m[e.rack];
  }
  CD.set(key, m); return m;
}
export const conf = (): Conf => D.conf;
export const person = (id: string) => conf().people.find((p) => p.id === id);
export const pname = (id: string) => person(id)?.name || "";
export const areaObj = (c: string) => conf().areas.find((a) => a.code === c);
export const activePics = () => conf().people.filter((p) => p.active && p.role === "pic");
export const owner = (c: string): Person | null => { const a = areaObj(c), p = a && person(a.pic); return p && p.active && p.role === "pic" ? p : null; };
export const areasOf = (pid: string) => conf().areas.filter((a) => a.active && a.pic === pid).map((a) => a.code);
export function ownerAt(a: Area, t: number) { let o = a.pic; for (let i = a.moves.length - 1; i >= 0; i--) if (a.moves[i].t > t) o = a.moves[i].from; return o; }
export function allRacks(): Record<string, Rack> {
  if (CR) return CR; const o: Record<string, Rack> = {};
  Object.entries(D.racks).forEach(([c, r]) => (o[c] = { area: r.area, status: r.status || "", items: r.items || [] }));
  Object.entries(conf().racks).forEach(([c, v]) => { if (o[c]) o[c].area = v.area || o[c].area; else if (v.add) o[c] = { area: v.area, status: "Manual", items: [] }; if (v.off && o[c]) delete o[c]; });
  const on = new Set(conf().areas.filter((a) => a.active).map((a) => a.code));
  Object.keys(o).forEach((c) => { if (!on.has(o[c].area)) delete o[c]; });
  return (CR = o);
}
export function rackCount() { const m: Record<string, number> = {}; Object.values(allRacks()).forEach((r) => (m[r.area] = (m[r.area] || 0) + 1)); return m; }

export function period(s: Sched, now = Date.now()): Period {
  const d0 = dayStart(now); let start: Date, end: Date | null, due: number;
  if (s.freq === "harian") { start = d0; end = addDays(d0, 1); due = atTime(d0, s.time); }
  else if (s.freq === "mingguan") { start = addDays(d0, -((d0.getDay() - s.weekStart + 7) % 7)); end = addDays(start, 7); due = atTime(addDays(start, (s.weekday - s.weekStart + 7) % 7), s.time); }
  else if (s.freq === "bulanan") { const y = d0.getFullYear(), m = d0.getMonth(); start = new Date(y, m, 1); end = new Date(y, m + 1, 1); due = atTime(new Date(y, m, Math.min(s.monthDay, new Date(y, m + 1, 0).getDate())), s.time); }
  else { start = new Date(dateVal(s.startDate) || dayStart(s.since || D.installed).getTime()); end = null; due = atTime(new Date(dateVal(s.dueDate) || start.getTime()), s.time); }
  return { start: start.getTime(), end: end ? end.getTime() : Infinity, due, begins: s.freq === "sekali" ? start.getTime() : dateVal(s.startDate) };
}
export const primary = () => conf().sched.find((s) => s.id === conf().primary) || conf().sched[0];
/* back=0 siklus berjalan, back=1 siklus sebelumnya */
export function cycle(back = 0) { const s = primary(); let p = period(s); if (back && s.freq !== "sekali") p = period(s, p.start - 1); return p; }
export const scopeOf = (s: Sched) => activePics().filter((p) => !s.who.length || s.who.includes(p.id));
export const targetOf = (s: Sched, n: number) => (!n ? 0 : Math.min(n, s.target.mode === "rak" ? s.target.val : Math.ceil((n * Math.min(100, s.target.val)) / 100)));
export const dq = (e: Entry) => r6(e.rows.reduce((s, x) => s + Math.abs((+x.act || 0) - (+x.sys || 0)), 0));
export const hasDif = (e: Entry) => dq(e) > 0 || e.rows.some((x) => x.x);
/* ---- Kapan rak selesai muncul lagi ----
   Bawaan ("putaran"): rak selesai tetap tertutup lintas hari/minggu sampai Admin memulai putaran baru untuk areanya.
   Pilihan "cycle": perilaku lama, status diulang tiap siklus utama. */
export const roundMode = () => conf().reopen !== "cycle";
/* awal putaran area yang berlaku pada waktu asOf; 0 = belum pernah direset */
export function roundStart(area: string, asOf = Infinity) { const r = areaObj(area)?.resets || []; for (let i = r.length - 1; i >= 0; i--) if (r[i] <= asOf) return r[i]; return 0; }
/* rak yang tertutup: hasil sebelum `before` yang masih termasuk putaran pada waktu asOf (pembatalan membukanya lagi) */
export function closedIn(before = Infinity, asOf = Infinity): DoneMap {
  const m: DoneMap = {}, racks = allRacks(), start = new Map<string, number>();
  for (const [c, g] of Object.entries(doneIn(0, before))) {
    const area = racks[c]?.area || g.e.area; let from = start.get(area); if (from === undefined) start.set(area, (from = roundStart(area, asOf)));
    if (ts(g.e) >= from) m[c] = g;
  }
  return m;
}
export function evalPeriod(s: Sched, pid: string, per: Period, areas: string[], done: DoneMap, now: number): Eval {
  const set = new Set(areas), mineR = Object.entries(allRacks()).filter(([, r]) => set.has(r.area)), n = mineR.length;
  /* mode putaran: rak yang sudah tertutup sebelum periode ini tidak muncul di daftar SO, jadi target tidak boleh melebihi rak yang masih terbuka */
  const carried = roundMode() ? closedIn(per.start, per.end - 1) : null, open = carried ? mineR.filter(([c]) => !carried[c]).length : n;
  const T = Math.min(targetOf(s, n), open);
  const got = mineR.map(([c]) => done[c]).filter(Boolean), A = got.length, times = got.map((g) => g.first).sort((a, b) => a - b);
  const doneAt = T && A >= T ? times[T - 1] : 0;
  const st = !n ? "none" : now < per.begins ? "soon" : A >= T ? "ok" : now > per.due ? "od" : A ? "ip" : "ns";
  return { pid, n, T, A, left: Math.max(0, T - A), other: got.filter((g) => g.e.pic && g.e.pic !== pid).length, st, late: !!doneAt && doneAt > per.due, due: per.due, per, last: got.reduce((m, g) => (g.e.t > m ? g.e.t : m), ""), diff: got.filter((g) => hasDif(g.e)).length };
}
export function statusOf(s: Sched, pid: string, done?: DoneMap, now = Date.now()) { const per = period(s, now); return evalPeriod(s, pid, per, areasOf(pid), done || doneIn(per.start, per.end), now); }
/* periode sebelumnya: hanya dinilai jika jadwal sudah berlaku pada saat itu */
export function missed(s: Sched, pid: string): Eval | null {
  if (s.freq === "sekali") return null;
  const prev = period(s, period(s).start - 1), since = Math.max(s.since || D.installed, prev.begins);
  if (prev.due < since) return null;
  const areas = conf().areas.filter((a) => a.active && ownerAt(a, prev.due) === pid).map((a) => a.code);
  const r = evalPeriod(s, pid, prev, areas, doneIn(prev.start, prev.end), prev.end);
  return r.T && r.A < r.T ? r : null;
}
export function remain(r: Pick<Eval, "st" | "late" | "per" | "due">, now = Date.now()) { if (r.st === "ok") return r.late ? "Selesai lewat batas" : "Selesai tepat waktu"; if (r.st === "soon") return "Mulai " + fdy(r.per.begins); return now > r.due ? "Lewat " + dur(now - r.due) : "Sisa " + dur(r.due - now); }
export function alerts(pidOnly?: string): Alert[] {
  const out: Alert[] = [], now = Date.now();
  conf().sched.filter((s) => s.active).forEach((s) => {
    const per = period(s), done = doneIn(per.start, per.end);
    scopeOf(s).filter((p) => !pidOnly || p.id === pidOnly).forEach((p) => {
      const r = statusOf(s, p.id, done), who = pidOnly ? "" : p.name + ": ", k = `${s.id}|${p.id}|${per.due}`;
      if (r.st === "od") out.push({ k: k + "|od", lvl: "er", text: `${who}${s.name} MELEWATI deadline ${fdt(r.due)}. Kurang ${r.left} rak.` });
      else if ((r.st === "ns" || r.st === "ip") && r.due - now <= s.warn * 36e5) out.push({ k: k + "|near", lvl: "", text: `${who}${s.name} mendekati deadline (${dur(r.due - now)} lagi). Kurang ${r.left} rak.` });
      const m = missed(s, p.id); if (m) out.push({ k: k + "|prev", lvl: "er", text: `${who}${s.name} periode lalu tidak tercapai: ${m.A} dari ${m.T} rak (batas ${fdt(m.due)}).` });
    });
  });
  if (!pidOnly) { const cnt = rackCount(), free = conf().areas.filter((a) => a.active && !owner(a.code)); if (free.length) out.push({ k: "free|" + free.map((a) => a.code), lvl: "", text: `Area tanpa PIC: ${free.map((a) => a.code + (cnt[a.code] ? ` (${cnt[a.code]} rak)` : "")).join(", ")}.` }); }
  return out.sort((a, b) => Number(b.lvl === "er") - Number(a.lvl === "er"));
}
/* ringkasan satu deadline untuk Monitor dan Dashboard */
export function summary(s: Sched, now = Date.now()) {
  const per = period(s), done = doneIn(per.start, per.end);
  const rows = scopeOf(s).map((p) => ({ p, r: statusOf(s, p.id, done), m: missed(s, p.id) }));
  const T = rows.reduce((a, x) => a + x.r.T, 0), A = rows.reduce((a, x) => a + Math.min(x.r.A, x.r.T), 0), actual = rows.reduce((a, x) => a + x.r.A, 0), pc = T ? Math.floor((A * 100) / T) : rows.some((x) => x.r.n) ? 100 : 0;
  /* ada rak tetapi semuanya sudah tertutup dari periode sebelumnya: tidak ada sisa pekerjaan (hanya mungkin di mode putaran) */
  const nothing = !T && rows.some((x) => x.r.n);
  const all: Pick<Eval, "st" | "late" | "per" | "due"> = !T ? { st: !nothing ? "none" : now < per.begins ? "soon" : "ok", late: false, per, due: per.due } : { st: now < per.begins ? "soon" : A >= T ? "ok" : now > per.due ? "od" : actual ? "ip" : "ns", late: rows.some((x) => x.r.late), due: per.due, per };
  return { per, done, rows, T, A, actual, pc, all };
}

export function identity(): { p?: Person; locked?: boolean; block?: string; wait?: boolean } {
  const P = conf().people, linked = R.uid ? P.find((p) => p.uid === R.uid) : undefined;
  if (linked && !R.owner) return linked.active ? { p: linked, locked: true } : { block: "Akun ini sudah dinonaktifkan. Hubungi Admin." };
  if (conf().strict && !R.owner) { if (!R.ready) return { wait: true }; return { block: "Akun Anda belum ditautkan ke PIC. Minta Admin menautkannya di Pengaturan → Akses, lalu buka lagi." }; }
  const p = P.find((p) => p.id === D.who && p.active);
  if (!p || (p.role === "admin" && R.db && !R.editor)) return {};
  return { p };
}
export const me = () => identity().p;
export const role = () => me()?.role;
export const visibleAreas = () => (role() === "pic" ? areasOf(me()!.id) : conf().areas.filter((a) => a.active).map((a) => a.code));
export const mine = (area?: string) => { const v = new Set(visibleAreas()); return Object.entries(allRacks()).filter(([c, r]) => v.has(r.area) && (!area || r.area === area)).sort((a, b) => nat(a[0], b[0])); };
export const canWork = (c: string) => role() === "pic" && !!allRacks()[c] && areasOf(me()!.id).includes(allRacks()[c].area);
/* hasil yang dikerjakan pada siklus utama berjalan (untuk KPI dan angka "siklus ini") */
export const cycleDone = () => { const p = cycle(); return doneIn(p.start, p.end); };
/* rak yang saat ini tertutup = tidak perlu di-SO lagi (daftar SO, Beranda, progres area) */
export const curDone = () => (roundMode() ? closedIn() : cycleDone());
/* rak selesai pada siklus terpilih, disaring sesuai peran / filter PIC */
export function doneList(): [string, Entry][] {
  const p = cycle(S.per), v = new Set(visibleAreas()), racks = allRacks();
  return Object.entries(doneIn(p.start, p.end)).map(([c, g]): [string, Entry] => [c, g.e]).filter(([c, e]) => { const area = racks[c]?.area || e.area; if (role() === "pic") return v.has(area); return !S.hpic || owner(area)?.id === S.hpic; }).sort((a, b) => nat(a[0], b[0]));
}
