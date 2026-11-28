import { useState } from "react";
import type { Person, Role } from "../../lib/types.ts";
import { nat } from "../../lib/util.ts";
import { ROLE } from "../../domain/config.ts";
import { activePics, allRacks, areasOf, conf, primary, statusOf } from "../../domain/derive.ts";
import { editPic } from "../../store/admin.ts";
import { Bar, Btn, FilterBar, Pill, SearchBox, Seg, run } from "../../components/ui.tsx";

const sorted = (l: Person[]) => [...l].sort((a, b) => Number(b.active) - Number(a.active) || nat(ROLE[a.role], ROLE[b.role]) || nat(a.name, b.name));
export function UserManagement() {
  const [role, setRole] = useState<"" | Role>(""), [q, setQ] = useState("");
  const list = sorted(conf().people).filter((p) => (!role || p.role === role) && p.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <>
      <Btn cls="mb-2.5" onClick={() => editPic("")}>+ Tambah pengguna</Btn>
      <FilterBar label="Filter pengguna">
        <Seg label="Role" value={role} onChange={(v) => setRole(v as "" | Role)} options={[["", "Semua"], ...(["admin", "supervisor", "pic"] as Role[]).map((r): [string, string] => [r, ROLE[r]])]} />
        <SearchBox placeholder="Cari nama" label="Cari pengguna" value={q} onChange={setQ} />
      </FilterBar>
      {list.map((p) => (
        <button type="button" className={`rk ${p.active ? "" : "opacity-65"}`} key={p.id} data-edit={p.id} onClick={() => run(() => editPic(p.id))}>
          <span className="min-w-0 flex-1"><b>{p.name}</b> <span className="tg">{ROLE[p.role]}</span>{!p.active && <> <span className="tg w">Nonaktif</span></>}<br /><span className="mut">{p.role === "pic" ? "Area " + (areasOf(p.id).join(", ") || "belum ada") : "Semua area"}{p.pin ? " · PIN aktif" : ""}{p.uid ? " · akun tertaut" : ""}</span></span>
          <span className="mut">Ubah ›</span>
        </button>
      ))}
      {!list.length && <div className="cd mut">Tidak ada pengguna yang cocok.</div>}
    </>
  );
}
export function PicManagement() {
  const racks = Object.values(allRacks()), s = primary(), pics = activePics().sort((a, b) => nat(a.name, b.name));
  return (
    <>
      <Btn cls="mb-2.5" onClick={() => editPic("", "pic")}>+ Tambah PIC</Btn>
      {pics.map((p) => {
        const ar = areasOf(p.id), set = new Set(ar), n = racks.filter((r) => set.has(r.area)).length, r = statusOf(s, p.id);
        return <div className="cd" key={p.id} data-pic={p.id}><div className="r"><b>{p.name}</b><span className="f0"><Pill r={r} /></span></div><div className="mut">Area {ar.join(", ") || "belum ada"} · {n} rak · target {r.T}, selesai {r.A} ({s.name})</div><Bar a={r.A} b={r.T} /><Btn cls="s sm" onClick={() => editPic(p.id)}>Ubah PIC & area</Btn></div>;
      })}
      {!pics.length && <div className="cd mut">Belum ada PIC aktif.</div>}
      <div className="mut">PIC nonaktif bisa diaktifkan kembali di tab Pengguna.</div>
    </>
  );
}
