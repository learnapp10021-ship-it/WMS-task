export type Role = "admin" | "supervisor" | "pic";
export type Freq = "harian" | "mingguan" | "bulanan" | "sekali";
export type CorrType = "stock" | "item";
export type Status = "ns" | "ip" | "ok" | "od" | "none" | "soon";

export interface Person { id: string; name: string; role: Role; active: boolean; pin: string; uid: string }
export interface Move { t: number; from: string; to: string }
export interface Area { code: string; master: number; pic: string; active: boolean; moves: Move[] }
export interface RackCfg { area: string; off: boolean; add: boolean }
export interface Sched {
  id: string; name: string; freq: Freq; weekStart: number; weekday: number; time: string; monthDay: number;
  startDate: string; dueDate: string; target: { mode: "persen" | "rak"; val: number }; who: string[];
  warn: number; active: boolean; since: number;
}
export type AdjKey = "site" | "loc" | "ketN" | "ketA" | "ketS" | "kat";
/* Area yang sedang dipantau: SO ulang dengan deadline sendiri, terpisah dari jadwal rutin (Sched). Tanggal "YYYY-MM-DD" waktu setempat; due berlaku sampai akhir hari. */
export interface Watch { id: string; area: string; start: string; due: string; note: string; active: boolean; closed: string; by: string }
export interface Conf {
  rev: number; people: Person[]; areas: Area[]; racks: Record<string, RackCfg>; sched: Sched[];
  primary: string; strict: boolean; adj: Record<AdjKey, string>;
  watch: Watch[]; watchDays: number; watchWarn: number; /* pantauan area; durasi bawaan (hari); peringatan H-n sebelum deadline */
}
export interface Item { s: string; n: string; q: number; x?: number; ag?: number | null; sg?: string; bs?: number; bm?: number }
export interface Rack { area: string; status: string; items: Item[] }
export interface Row { sku: string; name: string; sys: number; act: number; x: number }
export interface Entry {
  id: string; t: string; a: "ok" | "batal" | "simpan" | "adj" | "tutup"; rack: string; area: string; pic: string; name: string;
  type?: CorrType; rows: Row[]; s?: number; from?: number; cycle?: number;
  /* a = "simpan" (tombol Simpan SO hari ini): ids = hasil rak yang ikut disimpan; upd = versi data rak per area saat disimpan */
  ids?: string[]; upd?: Record<string, number>;
  /* a = "adj" (Admin menandai hasil sudah di-upload ke WMS): ids = hasil rak; buka = tanda dicabut lagi */
  buka?: boolean;
  /* a = "adj" + dl: file Tahap 1 (n0) / Tahap 2 (st) sudah diunduh/disalin untuk hasil di ids; buka = kunci dibuka lagi */
  dl?: "n0" | "st";
  /* a = "tutup" (Admin menutup bulan/periode satu area yang sudah 100%): area = kode area, cycle = awal periode yang ditutup, snap = ringkasan arsip, buka = penutupan dibatalkan */
  snap?: { n: number; a: number; dif: number };
}
export interface Hist { t: string; by: string; sec: string; text: string }
export interface LocalData {
  dev: string; installed: number; racks: Record<string, Rack>; rackUpd: Record<string, number>;
  names: Record<string, string>; log: Entry[]; conf: Conf; hist: Hist[]; who: string;
}
export interface Period { start: number; end: number; due: number; begins: number }
export type DoneMap = Record<string, { e: Entry; first: number }>;
export interface Eval {
  pid: string; n: number; T: number; A: number; left: number; other: number; st: Status; late: boolean;
  due: number; per: Period; last: string; diff: number;
}
export interface Alert { k: string; lvl: "" | "er"; text: string }
