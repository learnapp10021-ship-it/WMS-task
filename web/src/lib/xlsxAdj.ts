/* Penulis berkas .xlsx adjustment, mengikuti template upload WMS (adjust_item_*.xlsx):
   satu sheet "Area Rak", teks di sharedStrings, Tanggal berformat dd/mm/yyyy, Kode Item berformat angka bulat, rata tengah
   pada kolom yang di template juga rata tengah. Tanpa pustaka luar, jadi tetap bisa diunduh saat CDN tidak termuat. */
import type { Cell } from "../domain/adjust.ts";

const SHEET = "Area Rak";
/* indeks gaya per kolom A..H (lihat STYLES): 1 teks tengah, 2 angka bulat tengah, 3 tanggal tengah, 0 tanpa gaya */
const COL_STYLE = [3, 1, 1, 1, 2, 0, 0, 1];
const WIDTH = [12, 8, 10, 12, 18, 22, 8, 14];

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main", REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
const TYPES = `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TYPE}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${TYPE}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${TYPE}styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="${TYPE}sharedStrings+xml"/></Types>`;
const ROOT_RELS = `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
const WORKBOOK = `${XML}<workbook xmlns="${NS}" xmlns:r="${REL}"><bookViews><workbookView/></bookViews><sheets><sheet name="${SHEET}" sheetId="1" r:id="rId1"/></sheets></workbook>`;
const BOOK_RELS = `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rId3" Type="${REL}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`;
const xf = (fmt: number, extra = "") => `<xf numFmtId="${fmt}" fontId="0" fillId="0" borderId="0" xfId="0"${extra} applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>`;
const STYLES = `${XML}<styleSheet xmlns="${NS}"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd\\/mm\\/yyyy;@"/></numFmts><fonts count="1"><font><sz val="11"/><color rgb="FF000000"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>${xf(0)}${xf(1, ' applyNumberFormat="1"')}${xf(164, ' applyNumberFormat="1"')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

/* karakter yang tidak sah di XML dibuang agar berkas tidak rusak */
const esc = (s: string) => s.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F￾￿]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function sheetParts(head: string[], rows: Cell[][]) {
  const text: string[] = [], seen = new Map<string, number>(); let uses = 0;
  const shared = (s: string) => { uses++; let i = seen.get(s); if (i === undefined) { i = text.push(s) - 1; seen.set(s, i); } return i; };
  const cell = (v: Cell, c: number, r: number, style: number) => {
    const at = `r="${String.fromCharCode(65 + c)}${r}"${style ? ` s="${style}"` : ""}`;
    return typeof v === "number" && Number.isFinite(v) ? `<c ${at}><v>${v}</v></c>` : `<c ${at} t="s"><v>${shared(String(v))}</v></c>`;
  };
  const row = (v: Cell[], r: number, style: (c: number) => number) => `<row r="${r}">${v.map((x, c) => cell(x, c, r, style(c))).join("")}</row>`;
  const body = [row(head, 1, () => 1), ...rows.map((v, i) => row(v, i + 2, (c) => COL_STYLE[c]))].join("");
  const last = String.fromCharCode(64 + head.length) + (rows.length + 1);
  const cols = WIDTH.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w + 0.83203125}" customWidth="1"/>`).join("");
  const sheet = `${XML}<worksheet xmlns="${NS}" xmlns:r="${REL}"><dimension ref="A1:${last}"/><sheetViews><sheetView tabSelected="1" workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="14.5"/><cols>${cols}</cols><sheetData>${body}</sheetData><pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/></worksheet>`;
  const sst = `${XML}<sst xmlns="${NS}" count="${uses}" uniqueCount="${text.length}">${text.map((s) => `<si><t${s !== s.trim() ? ' xml:space="preserve"' : ""}>${esc(s)}</t></si>`).join("")}</sst>`;
  return { sheet, sst };
}

/* ---- ZIP tanpa kompresi (metode "stored"), cukup untuk .xlsx ---- */
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b: Uint8Array) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
/* angka little-endian: [nilai, jumlah byte] */
const le = (...f: [number, number][]) => { const out: number[] = []; f.forEach(([v, n]) => { for (let i = 0; i < n; i++) out.push((v >>> (8 * i)) & 255); }); return new Uint8Array(out); };
const join = (list: Uint8Array[]) => { const out = new Uint8Array(list.reduce((n, a) => n + a.length, 0)); let at = 0; list.forEach((a) => { out.set(a, at); at += a.length; }); return out; };
function zip(files: [string, string][]) {
  const enc = new TextEncoder(), local: Uint8Array[] = [], central: Uint8Array[] = []; let offset = 0;
  files.forEach(([path, content]) => {
    const name = enc.encode(path), data = enc.encode(content);
    /* versi 20, tanpa flag, stored, waktu 00:00 tanggal 1980-01-01, CRC, ukuran, panjang nama, tanpa extra */
    const meta: [number, number][] = [[20, 2], [0, 2], [0, 2], [0, 2], [33, 2], [crc32(data), 4], [data.length, 4], [data.length, 4], [name.length, 2], [0, 2]];
    const head = le([0x04034b50, 4], ...meta);
    local.push(head, name, data);
    central.push(le([0x02014b50, 4], [20, 2], ...meta, [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]), name);
    offset += head.length + name.length + data.length;
  });
  const dir = join(central);
  return join([...local, dir, le([0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [dir.length, 4], [offset, 4], [0, 2])]);
}

export function adjXlsx(head: string[], rows: Cell[][]): ArrayBuffer {
  const { sheet, sst } = sheetParts(head, rows);
  return zip([["[Content_Types].xml", TYPES], ["_rels/.rels", ROOT_RELS], ["xl/workbook.xml", WORKBOOK], ["xl/_rels/workbook.xml.rels", BOOK_RELS], ["xl/styles.xml", STYLES], ["xl/sharedStrings.xml", sst], ["xl/worksheets/sheet1.xml", sheet]]).buffer as ArrayBuffer;
}
