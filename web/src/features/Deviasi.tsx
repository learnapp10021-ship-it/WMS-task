/* Dashboard deviasi stock (Supervisor/Admin): seberapa jauh stok fisik menyimpang dari stok sistem. Hanya baca. Rumus: docs/DEVIASI.md. */
import { useEffect } from "react";
import { fdy, today } from "../lib/util.ts";
import { allRacks, conf, cycle, doneIn, owner, pname, primary } from "../domain/derive.ts";
import { deviasi, devTone, DEV_OK, DEV_WARN, type DevSum, type DevTone } from "../domain/deviasi.ts";
import { fmtPct, periodRange } from "../domain/report.ts";
import { S, repaint } from "../store/state.ts";
import { saveFile, sheetFile, warmXlsx } from "../store/files.ts";
import { Btn, Card, Empty, FilterBar, FilterSelect, Note, Seg, Table } from "../components/ui.tsx";

const TEXT: Record<DevTone, string> = { ok: "text-ok", wa: "text-wa", er: "text-er", none: "text-tx" };
const LABEL: Record<DevTone, string> = { ok: "Dalam batas", wa: "Waspada", er: "Perlu tindakan", none: "" };
const pcs = (n: number) => `${+n.toFixed(6)}`;
const sgn = (n: number) => (n > 0 ? "+" : "") + pcs(n);
const dayLabel = (k: string) => fdy(new Date(k + "T00:00:00").getTime());

export function Deviasi() {
  useEffect(warmXlsx, []);
  const per = cycle(S.per), once = primary().freq === "sekali", racks = allRacks();
  const areas = conf().areas.filter((a) => a.active), area = areas.some((a) => a.code === S.darea) ? S.darea : "";
  const list = Object.entries(doneIn(per.start, per.end)).map(([c, g]) => ({ rack: c, area: racks[c]?.area || g.e.area, e: g.e })).filter((x) => !area || x.area === area);
  const r = deviasi(list), t = devTone(r.all.pct), who = (a: string) => owner(a)?.name || "Tanpa PIC";
  const filters = (
    <FilterBar label="Filter deviasi">
      {!once && <Seg label="Siklus" value={String(S.per)} onChange={(v) => { S.per = +v; repaint(); }} options={[["0", "Siklus ini"], ["1", "Siklus lalu"]]} />}
      <FilterSelect id="dev-area" label="Filter area" value={area} onChange={(v) => { S.darea = v; repaint(); }} list={[["", "Semua area"], ...areas.map((a): [string, string] => [a.code, `Area ${a.code} · ${who(a.code)}`])]} />
    </FilterBar>
  );
  if (!r.all.racks) return <>{filters}<div className="cd"><Empty icon="dev" title="Belum ada hasil SO untuk dihitung.">Deviasi muncul setelah ada rak yang selesai SO{area ? ` di area ${area}` : " pada siklus ini"}.</Empty></div></>;

  const unduh = async () => {
    const rows = r.lines.sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).map((l) => [l.rack, l.area, pname(l.pic), l.sku, l.name, l.sys, l.act, l.d, l.d < 0 ? "Kurang" : "Lebih", l.x ? "Barang di luar sistem" : ""]);
    return saveFile(`deviasi_stock_${area || "semua"}_${today()}.xlsx`, await sheetFile(["Rak", "Area", "PIC", "Kode Item", "Nama Item", "Sistem", "Aktual", "Selisih", "Arah", "Catatan"], rows, "Deviasi"));
  };
  const Cell = ({ v, l, cls = "" }: { v: string | number; l: string; cls?: string }) => <div><b className={cls}>{v}</b><span>{l}</span></div>;
  const baris = (s: { kurang: number; lebih: number }) => `${pcs(s.kurang)} kurang · ${pcs(s.lebih)} lebih`;
  return (
    <>
      {filters}
      <Card id="dev-ringkas" title="Deviasi stock" desc={`${primary().name} · ${periodRange(per)}${area ? ` · area ${area}` : ""}`} actions={<Btn cls="s sm" icon="down" disabled={!r.lines.length} data-act="dev-xlsx" aria-label="Unduh rincian deviasi (Excel)" onClick={unduh}>Excel</Btn>}>
        <div className="gr grid-cols-2! sm:grid-cols-4!" data-dev="ringkas">
          <Cell v={fmtPct(r.all.pct)} l="Deviasi dari stok sistem" cls={TEXT[t]} />
          <Cell v={pcs(r.all.dev)} l="Total deviasi (pcs)" />
          <Cell v={pcs(r.all.kurang)} l="Kurang dari sistem" cls={r.all.kurang ? "text-er" : ""} />
          <Cell v={pcs(r.all.lebih)} l="Lebih dari sistem" cls={r.all.lebih ? "text-wa" : ""} />
        </div>
        <div className="gr grid-cols-2! sm:grid-cols-4!">
          <Cell v={r.all.racks} l="Rak dicek" />
          <Cell v={r.all.rackDif} l="Rak berdeviasi" />
          <Cell v={sgn(r.all.net)} l="Selisih bersih (pcs)" />
          <Cell v={r.all.asing} l="Barang di luar sistem" />
        </div>
        <div className={`text-xs font-medium ${t === "none" ? "text-mut" : TEXT[t]}`}>{LABEL[t]}{t === "none" ? "" : ` · batas ${DEV_OK}% (waspada sampai ${DEV_WARN}%)`}</div>
        <div className="mut mt-1">Deviasi % = jumlah selisih (kurang + lebih) ÷ total stok sistem pada rak yang sudah dicek, dibulatkan ke atas.</div>
      </Card>

      <Card flush title="Per area" id="dev-area-tbl">
        <Table cols="minmax(0,1.4fr) 76px 76px 92px 92px 84px" head={["Area & PIC", ["Rak dicek", "right"], ["Rak deviasi", "right"], ["Kurang", "right"], ["Lebih", "right"], ["Deviasi", "right"]]}>
          {r.areas.map(([a, s]) => { const tn = devTone(s.pct); return (
            <div className="tr" key={a} data-dev-area={a}>
              <div><b className="block">Area {a}</b><span className="mut block break-words">{who(a)}</span></div>
              <span className="dk right num">{s.racks}</span><span className="dk right num">{s.rackDif}</span>
              <span className={`dk right num ${s.kurang ? "text-er" : "text-mut"}`}>{pcs(s.kurang)}</span><span className={`dk right num ${s.lebih ? "text-wa" : "text-mut"}`}>{pcs(s.lebih)}</span>
              <b className={`dk right num ${TEXT[tn]}`}>{fmtPct(s.pct)}</b>
              <b className={`end mb num ${TEXT[tn]}`}>{fmtPct(s.pct)}</b>
              <span className="mb sub mut num">{s.rackDif} dari {s.racks} rak · {baris(s)}</span>
            </div>
          ); })}
        </Table>
      </Card>

      <Card flush title="Barang paling menyimpang" desc="Menurut jumlah deviasi, digabung dari semua rak." id="dev-item">
        {r.items.length ? (
          <Table cols="minmax(0,2fr) minmax(0,1fr) 64px 80px 80px 80px" head={["Barang", "Kode", ["Rak", "right"], ["Kurang", "right"], ["Lebih", "right"], ["Bersih", "right"]]}>
            {r.items.slice(0, 10).map((i) => (
              <div className="tr" key={i.sku}>
                <b className="truncate">{i.name}</b>
                <span className="dk num truncate text-mut">{i.sku}</span>
                <span className="dk right num">{i.racks}</span><span className={`dk right num ${i.kurang ? "text-er" : "text-mut"}`}>{pcs(i.kurang)}</span><span className={`dk right num ${i.lebih ? "text-wa" : "text-mut"}`}>{pcs(i.lebih)}</span>
                <b className="dk right num">{sgn(i.net)}</b>
                <b className="end mb num">{pcs(i.dev)} pcs</b>
                <span className="mb sub mut num">{i.sku} · {i.racks} rak · {baris(i)}</span>
              </div>
            ))}
          </Table>
        ) : <div className="cd-b mut">Tidak ada barang yang berselisih.</div>}
      </Card>

      <Card flush title="Rak paling menyimpang" id="dev-rak">
        {r.racks.length ? (
          <Table cols="minmax(0,1.2fr) minmax(0,1fr) 92px 92px 92px" head={["Rak", "PIC", ["Kurang", "right"], ["Lebih", "right"], ["Deviasi", "right"]]}>
            {r.racks.slice(0, 10).map((x) => (
              <div className="tr" key={x.rack}>
                <b className="truncate">{x.rack}</b>
                <span className="dk truncate">{pname(x.pic) || "-"}</span>
                <span className={`dk right num ${x.kurang ? "text-er" : "text-mut"}`}>{pcs(x.kurang)}</span><span className={`dk right num ${x.lebih ? "text-wa" : "text-mut"}`}>{pcs(x.lebih)}</span>
                <b className="dk right num">{pcs(x.dev)}</b>
                <b className="end mb num">{pcs(x.dev)} pcs</b>
                <span className="mb sub mut num">{pname(x.pic) || "-"} · {pcs(x.kurang)} kurang · {pcs(x.lebih)} lebih</span>
              </div>
            ))}
          </Table>
        ) : <div className="cd-b mut">Semua rak yang dicek sesuai.</div>}
      </Card>

      {r.days.length > 1 && (
        <Card flush title="Tren harian" desc="Menurut hari rak selesai SO." id="dev-hari">
          <Table cols="minmax(0,1fr) 84px 84px 92px 84px" head={["Tanggal", ["Rak dicek", "right"], ["Rak deviasi", "right"], ["Deviasi", "right"], ["%", "right"]]}>
            {r.days.map(([k, s]) => { const tn = devTone(s.pct); return (
              <div className="tr" key={k}>
                <b>{dayLabel(k)}</b>
                <span className="dk right num">{s.racks}</span><span className="dk right num">{s.rackDif}</span><span className="dk right num">{pcs(s.dev)}</span><b className={`dk right num ${TEXT[tn]}`}>{fmtPct(s.pct)}</b>
                <b className={`end mb num ${TEXT[tn]}`}>{fmtPct(s.pct)}</b>
                <span className="mb sub mut num">{s.racks} rak dicek · {s.rackDif} berdeviasi · {pcs(s.dev)} pcs</span>
              </div>
            ); })}
          </Table>
        </Card>
      )}
      {S.per === 0 && <Note kind="in">Hasil SO yang dibatalkan tidak ikut dihitung; rak yang di-SO ulang memakai hasil terbarunya.</Note>}
    </>
  );
}
