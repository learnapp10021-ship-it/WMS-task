import { Component, type ReactNode } from "react";
import { Empty } from "./ui.tsx";

/* Satu halaman yang error tidak boleh membuat seluruh aplikasi putih. Tampilkan pesan + tombol coba lagi.
   Khusus gagal memuat potongan kode (biasanya karena versi baru baru saja diterbitkan): muat ulang otomatis satu kali. */
const CHUNK = /dynamically imported module|Loading chunk|Importing a module script|error loading dynamically/i;
export class ErrorBoundary extends Component<{ children: ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  componentDidCatch(err: Error) {
    console.error(err);
    if (CHUNK.test(String(err?.message))) { try { if (!sessionStorage.getItem("so_chunk_reload")) { sessionStorage.setItem("so_chunk_reload", "1"); location.reload(); } } catch { /* abaikan */ } }
  }
  render() {
    if (!this.state.err) return this.props.children;
    const chunk = CHUNK.test(String(this.state.err.message));
    return (
      <div className="cd mx-auto max-w-md" role="alert" id="err-boundary">
        <Empty icon="alert" title={chunk ? "Halaman gagal dimuat" : "Terjadi kesalahan"} action={
          <div className="flex flex-wrap justify-center gap-2">
            {!chunk && <button type="button" className="btn" onClick={() => this.setState({ err: null })}>Coba lagi</button>}
            <button type="button" className={`btn ${chunk ? "" : "s"}`} onClick={() => location.reload()}>Muat ulang halaman</button>
          </div>
        }>{chunk ? "Periksa koneksi internet, lalu muat ulang. Data kamu aman di HP ini." : "Data kamu aman. Coba lagi, atau muat ulang halaman kalau masih terjadi."}</Empty>
      </div>
    );
  }
}
