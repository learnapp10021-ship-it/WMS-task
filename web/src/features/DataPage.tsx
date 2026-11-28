import { role } from "../domain/derive.ts";
import { S, emit } from "../store/state.ts";
import { backup, fileIn, paste, restore, resync, wipe } from "../store/data.ts";
import { Btn } from "../components/ui.tsx";

const rich = (s: string) => s.split("\n").map((line, i) => <div key={i}>{line.split("**").map((t, j) => (j % 2 ? <b key={j}>{t}</b> : t))}</div>);
/* kosongkan nilai agar file yang sama bisa dipilih ulang */
const pick = (f: (x?: File) => void) => (e: any) => { f(e.target.files?.[0]); e.target.value = ""; };
export function DataPage() {
  return (
    <>
      <div className="cd">
        <b>Import Informasi Rak (tarikan WMS)</b>
        <ol><li>Tarik data dari WMS (file Excel Informasi Rak).</li><li>Ketuk <b>Pilih file</b>, atau tempel isinya lalu ketuk <b>Proses data</b>.</li></ol>
        <input type="file" id="f" accept=".csv,.txt,.xlsx,.xls" aria-label="File Informasi Rak" onChange={pick(fileIn)} />
        <label htmlFor="pt">Atau tempel dari Excel (termasuk baris judul)</label><textarea id="pt" value={S.paste} onChange={(e) => { S.paste = e.target.value; emit(); }} />
        <Btn cls="mt" data-act="paste" onClick={paste}>Proses data</Btn>
        {S.msg && <div id="msg" className="al in mt mb-0!">{rich(S.msg)}</div>}
        <div className="mut mt">Area yang ada di file diperbarui, area lain tidak berubah. {role() === "admin" ? "Data rak dikirim ke semua pengguna." : "Hanya area tugasmu yang diproses."} Riwayat SO tetap tersimpan.</div>
      </div>
      <div className="cd"><b>Cadangan</b><Btn cls="s mt" data-act="backup" onClick={backup}>Unduh cadangan</Btn><Btn cls="s mt" onClick={resync}>Kirim ulang data</Btn><label htmlFor="rs">Pulihkan dari file cadangan</label><input type="file" id="rs" accept=".json" onChange={pick(restore)} /><Btn cls="dg mt" data-act="wipe" onClick={wipe}>Hapus data di HP ini</Btn></div>
    </>
  );
}
