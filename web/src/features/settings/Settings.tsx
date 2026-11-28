import { S, emit } from "../../store/state.ts";
import { Chip, ChipRow } from "../../components/ui.tsx";
import { History } from "../History.tsx";
import { PicManagement, UserManagement } from "./People.tsx";
import { AreaRack, Assignment } from "./Areas.tsx";
import { Access, Deadlines, FileSettings } from "./Misc.tsx";

const SUB: [string, string, () => any][] = [["user", "Pengguna", UserManagement], ["pic", "PIC", PicManagement], ["assign", "Assignment", Assignment], ["area", "Area & Rak", AreaRack], ["due", "Deadline", Deadlines], ["akses", "Akses", Access], ["file", "File", FileSettings], ["hist", "Riwayat", History]];
export function Settings() {
  const cur = SUB.find((s) => s[0] === S.set) || SUB[0], Page = cur[2];
  return <><h1>Pengaturan → PIC & Area Management</h1><ChipRow label="Menu pengaturan" cls="mb-3">{SUB.map(([k, l]) => <Chip key={k} on={cur[0] === k} onClick={() => { S.set = k; emit(); }}>{l}</Chip>)}</ChipRow><Page /></>;
}
