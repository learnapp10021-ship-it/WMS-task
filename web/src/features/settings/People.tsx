import { useState } from "react";
import type { Person, Role } from "../../lib/types.ts";
import { nat } from "../../lib/util.ts";
import { ROLE } from "../../domain/config.ts";
import { activePics, allRacks, areasOf, conf, primary, statusOf } from "../../domain/derive.ts";
import { editPic } from "../../store/admin.ts";
import { Bar, Btn, Card, Empty, FilterBar, Pill, SearchBox, Seg, Table, run } from "../../components/ui.tsx";

const sorted = (l: Person[]) => [...l].sort((a, b) => Number(b.active) - Number(a.active) || nat(ROLE[a.role], ROLE[b.role]) || nat(a.name, b.name));
export function UserManagement() {
  const [role, setRole] = useState<"" | Role>(""), [q, setQ] = useState("");
  const list = sorted(conf().people).filter((p) => (!role || p.role === role) && p.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <FilterBar label="Filter pengguna" cls="m-0! min-w-0 flex-1">
          <Seg label="Role" value={role} onChange={(v) => setRole(v as "" | Role)} options={[["", "Semua"], ...(["admin", "supervisor", "pic"] as Role[]).map((r): [string, string] => [r, ROLE[r]])]} />
          <SearchBox placeholder="Cari nama" label="Cari pengguna" value={q} onChange={setQ} />
        </FilterBar>
        <Btn cls="w-full md:w-auto" onClick={() => editPic("")}>+ Tambah pengguna</Btn>
      </div>
      <div className="cd flush">
        <Table cols="minmax(120px,1.3fr) 84px minmax(100px,1.6fr) 52px 76px 78px" head={["Nama", "Role", "Area", "PIN", "Akun", "Status"]}>
          {list.map((p) => {
            const area = p.role === "pic" ? "Area " + (areasOf(p.id).join(", ") || "belum ada") : "Semua area";
            return (
              <button type="button" className={`rk tr ${p.active ? "" : "text-mut"}`} key={p.id} data-edit={p.id} onClick={() => run(() => editPic(p.id))}>
                <b className="truncate">{p.name}</b>
                <span className="dk">{ROLE[p.role]}</span>
                <span className="dk truncate">{area}</span>
                <span className="dk mut">{p.pin ? "Aktif" : "–"}</span>
                <span className="dk mut">{p.uid ? "Tertaut" : "–"}</span>
                <span className="end"><span className={`tg ${p.active ? "ok" : "w"}`}>{p.active ? "Aktif" : "Nonaktif"}</span></span>
                <span className="mb sub mut">{ROLE[p.role]} · {area}{p.pin ? " · PIN aktif" : ""}{p.uid ? " · akun tertaut" : ""}</span>
              </button>
            );
          })}
        </Table>
        {!list.length && <Empty icon="search" title="Tidak ada pengguna yang cocok." />}
      </div>
    </>
  );
}
export function PicManagement() {
  const racks = Object.values(allRacks()), s = primary(), pics = activePics().sort((a, b) => nat(a.name, b.name));
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="mut">Target dan progres mengikuti siklus utama: {s.name}</div>
        <Btn cls="w-full md:w-auto" onClick={() => editPic("", "pic")}>+ Tambah PIC</Btn>
      </div>
      <div className="cd flush">
        <Table cols="minmax(110px,1.2fr) minmax(72px,1fr) 44px minmax(110px,1.4fr) 92px 64px" head={["PIC", "Area", ["Rak", "right"], "Progres", "Status", ""]}>
          {pics.map((p) => {
            const ar = areasOf(p.id), set = new Set(ar), n = racks.filter((r) => set.has(r.area)).length, r = statusOf(s, p.id);
            return (
              <div className="tr" key={p.id} data-pic={p.id}>
                <b className="truncate">{p.name}</b>
                <span className="dk truncate">{ar.join(", ") || "belum ada"}</span>
                <span className="dk right num">{n}</span>
                <div className="sub"><span className="mut num"><span className="mo">Area {ar.join(", ") || "belum ada"} · {n} rak · </span>target {r.T}, selesai {r.A}</span><Bar a={r.A} b={r.T} cls="my-1!" /></div>
                <span className="end"><Pill r={r} /></span>
                <span className="sub justify-self-end @min-[640px]:justify-self-stretch"><Btn cls="s sm @min-[640px]:w-full" aria-label="Ubah PIC & area" onClick={() => editPic(p.id)}>Ubah</Btn></span>
              </div>
            );
          })}
        </Table>
        {!pics.length && <Empty title="Belum ada PIC aktif." />}
      </div>
      <div className="mut">PIC nonaktif bisa diaktifkan kembali di tab Pengguna.</div>
    </>
  );
}
