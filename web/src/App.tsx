import { useEffect, useSyncExternalStore } from "react";
import { alerts, curDone, identity, mine } from "./domain/derive.ts";
import { S, emit, getVersion, subscribe } from "./store/state.ts";
import { startSO } from "./store/rack.ts";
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
  useEffect(() => { if (!p && S.sheet) { S.sheet = null; S.auto = false; emit(); } }, [!p]);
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
      {/* konten bergeser sebesar lebar sidebar: rail di layar kecil, rail atau penuh di layar lebar */}
      <div className={p ? `pl-14 transition-[padding] duration-200 sm:pl-20 ${S.nav ? "lg:pl-64" : "lg:pl-20"}` : ""}>
        <Header />
        <main className={`w ${tab === "dash" ? "wide" : ""}`}>
          {p ? page() : who.wait ? <div className="cd">Menghubungkan…</div> : who.block ? <div className="cd"><b>Akses belum tersedia</b><div className="mut mt">{who.block}</div></div> : <Login />}
        </main>
      </div>
      {fab && <Btn cls="o fixed! right-4 bottom-[calc(20px+env(safe-area-inset-bottom,0px))] z-6 w-auto! rounded-[28px]! px-5.5! shadow-lg" id="fab" onClick={startSO}>Mulai SO</Btn>}
      <SheetHost />
      <Dialog />
      <Toast />
    </>
  );
}
