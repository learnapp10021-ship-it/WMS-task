/* Menyalin teks laporan harian. */
import { reportText, type Report } from "../domain/report.ts";
import { notify } from "./ui.ts";

/* mengembalikan null bila sudah tersalin, atau teks untuk disalin manual */
export async function copyReport(r: Report): Promise<string | null> {
  const tx = reportText(r);
  try { await navigator.clipboard.writeText(tx); notify("ok", "Laporan disalin", { detail: "Tempel di WhatsApp atau email.", key: "copy" }); return null; }
  catch { notify("wa", "Salin manual", { detail: "Tekan lama teksnya, lalu pilih Salin.", key: "copy" }); return tx; }
}
