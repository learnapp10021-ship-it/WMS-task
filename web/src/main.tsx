import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { App } from "./App.tsx";
import { emit, loadLocal, save, setOnStorageFull } from "./store/state.ts";
import { connect, flush, notifyCheck } from "./store/sync.ts";
import { toast } from "./store/ui.ts";
import { loadMaster, loadMasterCache } from "./store/master.ts";

setOnStorageFull(() => toast("Penyimpanan HP penuh. Unduh cadangan di tab Data."));
loadLocal();
loadMasterCache();
save();
createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
connect();
loadMaster();

setInterval(() => { emit(); notifyCheck(); flush(); }, 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) { emit(); notifyCheck(); flush(); loadMaster(false); } });
