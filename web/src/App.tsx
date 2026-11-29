import { useEffect, useSyncExternalStore } from "react";
import { alerts, curDone, identity, mine } from "./domain/derive.ts";
import { S, getVersion, isWide, repaint, subscribe } from "./store/state.ts";
import { startSO } from "./store/rack.ts";
import { UI } from "./store/ui.ts";
import { Btn } from "./components/ui.tsx";
import { Dialog, Header, Nav, SheetHost, TABS, Toast, useKeys } from "./components/Shell.tsx";
import { Login } from "./features/Login.tsx";
import { Home } from "./features/Home.tsx";
import { Racks } from "./features/Racks.tsx";
import { Monitor } from "./features/Monitor.tsx";
import { Dashboard } from "./features/Dashboard.tsx";
import { Diff, Results } from "./features/Results.tsx";
import { History } from "./features/History.tsx";
import { DataPage } from "./features/DataPage.tsx";
import { Settings } from "./features/settings/Settings.tsx";

/* kerangka sementara selagi menunggu sambungan ke penyimpanan bersama */
const Waiting = () => (
  <div role="status" aria-busy="true">
    <div className="mut mb-3">Menghubungkan…</div>
    <div className="cd"><div className="skel h-4 w-40" /><div className="skel mt-3 h-10" /><div className="skel mt-2 h-10" /></div>
    <div className="cd"><div className="skel h-4 w-28" /><div className="skel mt-3 h-20" /></div>
  </div>
);

export function App() {
  useSyncExternalStore(subscribe, getVersion);
  useKeys();
  const who = identity(), p = who.p;
  if (p && !TABS[p.role].some((t) => t[0] === S.tab)) S.tab = TABS[p.role][0][0];
  const al = p ? alerts(p.role === "pic" ? p.id : "") : [];
  const done = p ? curDone() : {};
  const fab = !!p && S.tab === "rak" && mine().some(([c]) => !done[c]);
  const tab = p ? S.tab : "";
  useEffect(() => { window.scrollTo(0, 0); }, [tab]);
  /* pengguna hilang (nonaktif/keluar): jangan sisakan panel terbuka */
  useEffect(() => { if (!p && S.sheet) { S.sheet = null; S.auto = false; repaint(); } }, [!p]);
  /* halaman di belakang panel/dialog tidak ikut tergulir */
  const locked = !!(S.sheet || UI.dlg || (p && S.nav && !isWide()));
  useEffect(() => { document.documentElement.classList.toggle("lock", locked); }, [locked]);
  const page = () => {
    switch (S.tab) {
      case "home": return <Home al={al} />;
      case "rak": return <Racks />;
      case "mon": return <Monitor al={al} />;
      case "dash": return <Dashboard al={al} />;
      case "sel": return <Diff />;
      case "adj": return <Results />;
      case "data": return <DataPage />;
      case "hist": return <History />;
      default: return <Settings />;
    }
  };
  return (
    <>
      {p && <Nav role={p.role} badge={al.length} />}
      {/* HP: ruang untuk bilah tab bawah (dan tombol mengambang). Tablet/desktop: konten bergeser selebar sidebar (rail atau penuh) */}
      <div className={p ? `${fab ? "pb-[calc(8.5rem+env(safe-area-inset-bottom,0px))]" : "pb-[calc(3.6rem+env(safe-area-inset-bottom,0px))]"} transition-[padding] duration-200 md:pb-6 md:pl-19 ${S.nav ? "lg:pl-58" : "lg:pl-19"}` : ""}>
        <Header />
        <main className="w">
          {p ? page() : who.wait ? <Waiting /> : who.block ? <div className="cd mx-auto max-w-md"><b>Akses belum tersedia</b><div className="mut mt">{who.block}</div></div> : <Login />}
        </main>
      </div>
      {fab && <Btn cls="o lg fixed! right-4 bottom-[calc(72px+env(safe-area-inset-bottom,0px))] z-4 rounded-full! px-5 shadow-(--sh3)! md:bottom-5" id="fab" icon="check" onClick={startSO}>Mulai SO</Btn>}
      <SheetHost />
      <Dialog />
      <Toast />
    </>
  );
}
