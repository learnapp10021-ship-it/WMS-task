/* Pembaca minimal untuk berkas adjustment buatan aplikasi (ZIP "stored" tanpa kompresi): isi bagian XML dan baris selnya. */
const parts = (buf) => {
  const out = {};
  for (let at = 0; buf.readUInt32LE(at) === 0x04034b50; ) {
    if (buf.readUInt16LE(at + 8) !== 0) throw new Error("bagian terkompresi: bukan berkas adjustment buatan aplikasi");
    const size = buf.readUInt32LE(at + 18), n = buf.readUInt16LE(at + 26), start = at + 30 + n + buf.readUInt16LE(at + 28);
    out[buf.toString("utf8", at + 30, at + 30 + n)] = buf.toString("utf8", start, start + size); at = start + size;
  }
  return out;
};
const lepas = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
function rows(buf) {
  const p = parts(buf), sst = [...p["xl/sharedStrings.xml"].matchAll(/<si><t[^>]*>([\s\S]*?)<\/t><\/si>/g)].map((m) => lepas(m[1]));
  return [...p["xl/worksheets/sheet1.xml"].matchAll(/<row [^>]*>([\s\S]*?)<\/row>/g)].map((r) => [...r[1].matchAll(/<c r="[A-Z]+\d+"(?: s="\d+")?( t="s")?><v>([^<]*)<\/v><\/c>/g)].map((c) => (c[1] ? sst[+c[2]] : +c[2])));
}
module.exports = { parts, rows };
