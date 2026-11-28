import type { Person, Role } from "../lib/types.ts";
import { areasOf, conf } from "../domain/derive.ts";
import { R } from "../store/state.ts";
import { doLogin } from "../store/rack.ts";
import { Btn } from "../components/ui.tsx";

export function Login() {
  const P = conf().people.filter((p) => p.active), grp = (r: Role) => P.filter((p) => p.role === r);
  const btn = (p: Person) => (
    <Btn key={p.id} data-user={p.id} cls={`mb-2 ${p.role === "pic" ? "" : p.role === "admin" ? "s" : "o"}`} onClick={() => doLogin(p.id)}>
      {p.name}{p.pin ? " · PIN" : ""}{p.role === "pic" && <><br /><span className="text-[13px] font-normal">Area {areasOf(p.id).join(", ") || "belum ditugaskan"}</span></>}
    </Btn>
  );
  const adm = R.db && !R.editor ? [] : grp("admin");
  return (
    <>
      <h1>Siapa kamu?</h1><div className="mut mb-2.5">Ketuk namamu sekali. Pilihan akan diingat.</div>
      <h2>PIC</h2>{grp("pic").length ? grp("pic").map(btn) : <div className="mut">Belum ada PIC aktif.</div>}
      {grp("supervisor").length > 0 && <><h2>Supervisor</h2>{grp("supervisor").map(btn)}</>}
      {adm.length ? <><h2>Admin</h2>{adm.map(btn)}</> : <div className="mut mt">Menu Admin hanya tampil untuk pemilik atau Editor aplikasi ini.</div>}
    </>
  );
}
