import { useEffect } from "react";
import { role } from "../domain/derive.ts";
import { DEMO, S, emit } from "../store/state.ts";
import { backup, fileIn, paste, restore, resync, wipe } from "../store/data.ts";
import { warmXlsx } from "../store/files.ts";
import { Btn } from "../components/ui.tsx";
import { M, loadMaster } from "../store/master.ts";
import { fdt } from "../lib/util.ts";

const rich = (s: string) => s.split("\n").map((line, i) => <div key={i}>{line.split("**").map((t, j) => (j % 2 ? <b key={j}>{t}</b> : t))}</div>);
/* kosongkan nilai agar file yang sama bisa dipilih ulang */
const pick = (f: (x?: File) => void) => (e: any) => { f(e.target.files?.[0]); e.target.value = ""; };
/* input file bawaan browser tampil sebagai teks polos (gaya dasar Tailwind), jadi dibungkus label bergaya tombol; input aslinya tetap ada untuk aksesibilitas dan tes */
function FilePick({ id, accept, label, aria, cls = "", onFile }: { id: string; accept: string; label: string; aria: string; cls?: string; onFile: (x?: File) => void }) {
  return (
    <label htmlFor={id} className={`btn ${cls} mt flex items-center justify-center text-center text-base has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-pri`}>
      {label}
      <input type="file" id={id} accept={accept} aria-label={aria} className="sr-only" onChange={pick(onFile)} />
    </label>
  );
}
/* PIC: halaman Data dibuat ringkas (satu langkah utama; tempel-dari-Excel dan cadangan dilipat). Admin/Supervisor: tampilan lengkap seperti semula. */
export function DataPage() {
  useEffect(warmXlsx, []);
  const pic = role() === "pic";
  const pasteBox = (
    <>
      <label htmlFor="pt">Tempel dari Excel (termasuk baris judul)</label><textarea id="pt" value={S.paste} onChange={(e) => { S.paste = e.target.value; emit(); }} />
      <Btn cls="mt" data-act="paste" onClick={paste}>Proses data</Btn>
    </>
  );
  return (
    <>
      <div className="cd">
        <b>Import Informasi Rak (tarikan WMS)</b>
        {pic ? <div className="mut mt">Tarik file Excel <b>Informasi Rak</b> dari WMS, lalu pilih filenya di sini.</div>
          : <ol><li>Tarik data dari WMS (file Excel Informasi Rak).</li><li>Ketuk <b>Pilih file</b>, atau tempel isinya lalu ketuk <b>Proses data</b>.</li></ol>}
        <FilePick id="f" accept=".csv,.txt,.xlsx,.xls" label="Pilih file" aria="File Informasi Rak" onFile={fileIn} />
        {pic ? <details className="mt" id="paste-box"><summary>Atau tempel dari Excel</summary>{pasteBox}</details> : pasteBox}
        {S.msg && <div id="msg" className="al in mt mb-0!">{rich(S.msg)}</div>}
        <div className="mut mt">{pic ? "Hanya area tugasmu yang diproses. Riwayat SO tetap tersimpan." : <>Area yang ada di file diperbarui, area lain tidak berubah. {role() === "admin" ? "Data rak dikirim ke semua pengguna." : "Hanya area tugasmu yang diproses."} Riwayat SO tetap tersimpan.</>}</div>
      </div>
      {!DEMO && <div className="cd" id="master">
        <b>Master item (Supabase)</b>
        <div className="mut mt">
          {M.status === "loading" ? "Memuat master item…"
            : M.status === "ok" ? `${M.items.length} item · diperbarui ${fdt(M.t)}`
            : M.status === "error" ? `Gagal memuat master: ${M.err}.${M.items.length ? ` Memakai salinan terakhir (${M.items.length} item).` : ""}`
            : M.items.length ? `Belum tersambung ke Supabase. Memakai salinan terakhir (${M.items.length} item).` : "Belum tersambung ke Supabase. Daftar \"Barang lain\" memakai nama dari data import."}
        </div>
        <Btn cls="s mt" onClick={() => loadMaster(true)}>Muat ulang master</Btn>
      </div>}
      {(() => {
        const backups = <><Btn cls="s mt" data-act="backup" onClick={backup}>Unduh cadangan</Btn><Btn cls="s mt" onClick={resync}>Kirim ulang data</Btn><FilePick id="rs" accept=".json" label="Pulihkan dari file cadangan" aria="Pulihkan dari file cadangan" cls="s" onFile={restore} /><Btn cls="dg mt" data-act="wipe" onClick={wipe}>Hapus data di HP ini</Btn></>;
        return pic ? <details className="cd" id="backup-box"><summary>Cadangan &amp; pemeliharaan</summary>{backups}</details> : <div className="cd"><b>Cadangan</b>{backups}</div>;
      })()}
    </>
  );
}
