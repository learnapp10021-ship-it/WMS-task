import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { App } from "./App.tsx";
import { DEMO, R, emit, loadLocal, save, setOnStorageFull } from "./store/state.ts";
import { connect, flush, notifyCheck } from "./store/sync.ts";
import { toast } from "./store/ui.ts";
import { loadMaster, loadMasterCache } from "./store/master.ts";
import { seedDemo } from "./store/demo.ts";

setOnStorageFull(() => toast("Penyimpanan HP penuh. Unduh cadangan di tab Data."));
loadLocal();
/* demo: data contoh terpisah, tanpa host Claude dan tanpa Supabase supaya data asli tidak tersentuh */
if (DEMO) seedDemo(); else loadMasterCache();
save();
createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
if (DEMO) { R.connected = R.ready = true; emit(); } else { connect(); loadMaster(); }

setInterval(() => { emit(); notifyCheck(); if (!DEMO) flush(); }, 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) { emit(); notifyCheck(); if (!DEMO) { flush(); loadMaster(false); } } });
