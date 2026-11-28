/* State global (padanan D / R / S di aplikasi asli). Mutasi lalu panggil emit() agar React render ulang. */
import type { Conf, CorrType, Entry, Hist, Item, LocalData } from "../lib/types.ts";
import { defaultConf, legacyEntry, normalize } from "../domain/config.ts";
import { rid, ymd } from "../lib/util.ts";

export const K = "so_rak_v3", KOLD = "so_rak_v2";
export const D: LocalData = { dev: rid(), installed: Date.now(), racks: {}, rackUpd: {}, names: {}, log: [], conf: null as unknown as Conf, hist: [], who: "" };
export const R = {
  db: null as any, user: null as any, dl: null as any, connected: false, ready: false, cfgSeen: false, uid: "", owner: false, editor: false,
  log: {} as Record<string, Entry[]>, legacy: [] as Entry[], hist: [] as Hist[], akun: {} as Record<string, { who: string; t: string }>,
  profiles: {} as Record<string, string>, cfgRemote: false, blocked: false,
};
export type Sheet =
  | { kind: "rack"; n: number; c: string; items: Item[]; val: Record<number, string | number>; type: CorrType; was: boolean }
  | { kind: "pic"; id: string; role?: string } | { kind: "area"; code: string } | { kind: "rackcfg"; code: string } | { kind: "due"; id: string };
export const S = {
  tab: "", area: "", q: "", pend: true, msg: "", auto: false, sheet: null as Sheet | null, sched: "", per: 0, set: "user",
  hpic: "", rq: "", paste: "", seen: null as Set<string> | null,
};

let version = 0;
const subs = new Set<() => void>();
const caches: (() => void)[] = [];
export const onDirty = (f: () => void) => { caches.push(f); };
export const dirty = () => caches.forEach((f) => f());
export const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const getVersion = () => version;
export function emit() { dirty(); version++; subs.forEach((f) => f()); }

export function loadLocal() {
  let x: any = null; try { x = JSON.parse(localStorage.getItem(K) as string); } catch { /* data rusak: abaikan */ }
  if (x) Object.assign(D, x);
  else try {
    const o = JSON.parse(localStorage.getItem(KOLD) as string);
    if (o) { D.racks = o.racks || {}; D.names = o.names || {}; D.log = Object.entries<any>(o.done || {}).map(([c, d]) => legacyEntry(c, d)); D.conf = defaultConf(o.cfg); }
  } catch { /* abaikan */ }
  D.conf = D.conf ? normalize(D.conf) : defaultConf();
  dirty();
}
let saveWarned = false;
export function save() {
  const old = Date.now() - 120 * 864e5;
  if (R.db) D.log = D.log.filter((e) => !e.s || ymd(e.t) >= ymd(old));
  try { localStorage.setItem(K, JSON.stringify(D)); }
  catch { if (!saveWarned) { saveWarned = true; onFullHandler(); } }
}
let onFullHandler = () => {};
export const setOnStorageFull = (f: () => void) => { onFullHandler = f; };
