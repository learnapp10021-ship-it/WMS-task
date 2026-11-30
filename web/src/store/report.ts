/* Membagikan laporan harian: gambar (lembar bagikan HP, atau unduh) dan teks (clipboard). */
import { reportText, type Report } from "../domain/report.ts";
import { reportPng } from "../lib/reportImage.ts";
import { saveFile } from "./files.ts";
import { R } from "./state.ts";
import { notify } from "./ui.ts";

export async function shareReport(r: Report) {
  /* disusun tanpa jeda (toDataURL) agar lembar bagikan masih dianggap hasil ketukan pengguna */
  const bin = atob(reportPng(r).split(",")[1]), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const name = `laporan_so_${r.day}.png`, nav = navigator as any;
  if (!R.dl && nav.share && nav.canShare) {
    const file = new File([bytes], name, { type: "image/png" });
    if (nav.canShare({ files: [file] })) {
      try { await nav.share({ files: [file], title: `Laporan Harian SO Rak ${r.day}` }); return; }
      catch (e: any) { if (e && e.name === "AbortError") return; /* gagal selain dibatalkan: unduh saja */ }
    }
  }
  await saveFile(name, bytes.buffer);
}
/* mengembalikan null bila sudah tersalin, atau teks untuk disalin manual */
export async function copyReport(r: Report): Promise<string | null> {
  const tx = reportText(r);
  try { await navigator.clipboard.writeText(tx); notify("ok", "Laporan disalin", { detail: "Tempel di WhatsApp atau email.", key: "copy" }); return null; }
  catch { notify("wa", "Salin manual", { detail: "Tekan lama teksnya, lalu pilih Salin.", key: "copy" }); return tx; }
}
