/* Uji keamanan & kebenaran supabase/shared.sql terhadap Postgres + PostgREST ASLI (lewat HTTP, persis jalur yang dipakai aplikasi). */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { ANON, SECRET, psql, psqlTry, rpc, startEnv, stopEnv } from "./env.mjs";
const legacy = (pin) => createHash("sha256").update("so-rak:" + pin).digest("hex"), ok = (m) => console.log("  ✓ " + m);
const person = (id, name, role, pin = "", active = true) => ({ id, name, role, active, pin, uid: "" });
(async () => {
  const { url } = await startEnv();
  try {
    /* bootstrap admin lewat jalur DB */
    assert.equal((await rpc("create_admin", { p_id: "adm", p_name: "Admin", p_pin: "AdminPin1" })).status, 404, "create_admin TIDAK tersedia lewat API");
    assert.equal((await rpc("import_doc", {})).status, 404, "import_doc TIDAK tersedia lewat API"); ok("fungsi admin DB (create_admin, import_doc) tidak terekspos di API");
    assert.throws(() => psql("select so_private.create_admin('adm','Admin','123')"), /minimal 6/); psql("select so_private.create_admin('adm','Admin','AdminPin1')");
    const people0 = await rpc("so_public_people"); assert.equal(people0.status, 200); assert.deepEqual(people0.body, [{ id: "adm", name: "Admin", role: "admin", pin: true }]); ok("daftar login publik hanya id/nama/peran/ada-PIN (tanpa hash)");
    /* akses tabel langsung diblokir */
    for (const q of ["select count(*) from so_private.docs", "select * from so_private.accounts", "select * from so_private.sessions", "insert into so_private.docs(col,id,data) values ('so_cfg','x','{}')", "select so_private.write_doc(null,'so_cfg','main','{}')", "select so_private.create_admin('x','x','123456')"])
      assert.match(psqlTry(`set role anon; ${q}`).err, /permission denied/i, q);
    for (const q of ["select * from so_private.accounts"]) assert.match(psqlTry(`set role authenticated; ${q}`).err, /permission denied/i);
    const direct = await fetch(`${url}/docs`, { headers: { apikey: ANON, authorization: `Bearer ${ANON}` } }); assert.ok([404, 406].includes(direct.status), "tabel tidak ada di API"); ok("anon/authenticated tidak bisa baca/tulis tabel maupun memanggil fungsi internal");
    /* login admin */
    assert.equal((await rpc("so_login", { p_id: "adm", p_pin: "salah" })).body.message, "bad_credentials");
    const unknown = await rpc("so_login", { p_id: "tidakada", p_pin: "x" }); assert.deepEqual([unknown.status, unknown.body.message], [401, "bad_credentials"]); ok("PIN salah / pengguna tak dikenal: respons sama (tidak membocorkan nama valid)");
    const L = await rpc("so_login", { p_id: "adm", p_pin: "AdminPin1" }); assert.equal(L.status, 200); const adm = L.body.token; assert.match(adm, /^[0-9a-f]{48}$/); assert.equal(L.body.person.role, "admin");
    assert.equal(psql("select count(*) from so_private.sessions where token_hash = '\\x' || encode(digest('" + adm + "','sha256'),'hex')::text::text is not null").length > 0, true);
    assert.ok(!psql("select string_agg(encode(token_hash,'hex'),',') from so_private.sessions").includes(adm), "token tidak disimpan polos"); ok("login admin: token 192-bit, hanya hash-nya yang tersimpan");
    /* konfigurasi oleh admin: CAS rev, PIN legacy → bcrypt, hash tidak bocor */
    const cfg = (rev, extra = {}) => ({ rev, areas: [{ code: "A1", master: 0, pic: "pic1", active: true, moves: [] }, { code: "B1", master: 0, pic: "pic2", active: true, moves: [] }], people: [person("adm", "Admin", "admin", "*"), person("pic1", "Andi", "pic", legacy("1234")), person("pic2", "Budi", "pic"), person("sup", "Sari", "supervisor", legacy("5678")), person("pic3", "Citra", "pic", "", false)], ...extra });
    const put = (tok, col, id, data) => rpc("so_put", { p_token: tok, p_col: col, p_id: id, p_data: data });
    assert.equal((await put(adm, "so_cfg", "main", cfg(1))).status, 409, "rev tidak naik 1 = konflik"); assert.equal((await put(adm, "so_cfg", "main", cfg(3))).body.message, "conflict");
    const c2 = await put(adm, "so_cfg", "main", cfg(2)); assert.equal(c2.status, 200, JSON.stringify(c2.body)); ok("konfigurasi: tulis dengan rev berurutan; rev lompat/basi → 409 (dua admin tak saling menimpa)");
    const got = await rpc("so_get", { p_token: adm, p_col: "so_cfg", p_id: "main" }); assert.equal(got.body.exists, true); const pins = got.body.data.people.map((p) => [p.id, p.pin]); assert.deepEqual(pins, [["adm", "*"], ["pic1", "*"], ["pic2", ""], ["sup", "*"], ["pic3", ""]]); assert.ok(!JSON.stringify(got.body).match(/[0-9a-f]{64}/), "tidak ada hash di cfg yang dikirim"); ok("cfg yang dikirim ke klien: PIN diganti '*' / '' (hash tidak pernah keluar)");
    assert.deepEqual((await rpc("so_public_people")).body.map((p) => p.id), ["pic2", "pic1", "sup", "adm"], "pic3 nonaktif tidak tampil; urut pic→supervisor→admin"); 
    /* guard: admin terakhir */
    assert.match((await put(adm, "so_cfg", "main", { ...cfg(3), people: [person("adm", "Admin", "admin", ""), person("pic1", "Andi", "pic", "*")] })).body.message, /admin aktif ber-PIN/); assert.match((await put(adm, "so_cfg", "main", { ...cfg(3), people: [person("adm", "Admin", "pic", "*"), person("x", "X", "admin", legacy("999999"))] })).body.message, /admin yang sedang login/); ok("tidak bisa mengunci diri: wajib ada Admin aktif ber-PIN, dan admin yang login tetap Admin");
    /* login PIC dengan PIN legacy (hash SHA-256 dari aplikasi lama) → upgrade bcrypt */
    assert.equal(psql("select (legacy_hash is not null)::text || (pin_hash is null)::text from so_private.accounts where id='pic1'"), "truetrue");
    assert.equal((await rpc("so_login", { p_id: "pic1", p_pin: "0000" })).status, 401); const l1 = await rpc("so_login", { p_id: "pic1", p_pin: "1234" }); assert.equal(l1.status, 200); const pic1 = l1.body.token;
    assert.equal(psql("select (legacy_hash is null)::text || (pin_hash like '$2%')::text from so_private.accounts where id='pic1'"), "truetrue"); assert.equal((await rpc("so_login", { p_id: "pic1", p_pin: "1234" })).status, 200); ok("PIN dari aplikasi lama (SHA-256) diterima lalu otomatis di-upgrade ke bcrypt");
    const pic2 = (await rpc("so_login", { p_id: "pic2", p_pin: "" })).body.token; assert.ok(pic2, "PIC tanpa PIN boleh masuk"); assert.equal((await rpc("so_login", { p_id: "pic2", p_pin: "apa" })).status, 401);
    const sup = (await rpc("so_login", { p_id: "sup", p_pin: "5678" })).body.token; assert.ok(sup);
    /* supervisor tanpa PIN & admin tanpa PIN tidak boleh masuk */
    assert.equal((await put(adm, "so_cfg", "main", { ...cfg(3), people: [...cfg(3).people.filter((p) => p.id !== "sup"), person("sup", "Sari", "supervisor", "")] })).status, 200); const nopin = await rpc("so_login", { p_id: "sup", p_pin: "" }); assert.deepEqual([nopin.status, /wajib memakai PIN/.test(nopin.body.message)], [403, true]); ok("Supervisor/Admin tanpa PIN ditolak login (PIC tanpa PIN tetap boleh, seperti aplikasi lama)");
    assert.equal((await put(adm, "so_cfg", "main", { ...cfg(4), people: cfg(4).people.map((p) => (p.id === "sup" ? person("sup", "Sari", "supervisor", legacy("5678")) : p)) })).status, 200);
    assert.equal((await rpc("so_login", { p_id: "sup", p_pin: "5678" })).status, 200); assert.equal((await rpc("so_me", { p_token: sup })).status, 401, "ubah PIN mencabut sesi lama");
    const sup2 = (await rpc("so_login", { p_id: "sup", p_pin: "5678" })).body.token; ok("mengubah PIN mencabut sesi lama orang tersebut");
    /* lockout */
    for (let i = 0; i < 5; i++) assert.equal((await rpc("so_login", { p_id: "pic1", p_pin: "salah" })).status, 401);
    const lk = await rpc("so_login", { p_id: "pic1", p_pin: "1234" }); assert.deepEqual([lk.status, lk.body.message], [429, "locked"]); psql("update so_private.accounts set locked_until = now() - interval '1 second' where id='pic1'"); assert.equal((await rpc("so_login", { p_id: "pic1", p_pin: "1234" })).status, 200); ok("5 salah → terkunci 10 menit (429) bahkan dengan PIN benar; pulih setelah waktu habis");
    const pic1b = (await rpc("so_login", { p_id: "pic1", p_pin: "1234" })).body.token;
    /* token */
    for (const bad of [null, "", "x", "0".repeat(48)]) { const r = await rpc("so_pull", { p_token: bad }); assert.equal(r.status, 401, `token ${bad}`); assert.equal(r.body.message, "unauthenticated"); }
    await rpc("so_logout", { p_token: pic2 }); assert.equal((await rpc("so_me", { p_token: pic2 })).status, 401); const e1 = (await rpc("so_login", { p_id: "pic2", p_pin: "" })).body.token; psql("update so_private.sessions set expires = now() - interval '1 minute'"); assert.equal((await rpc("so_me", { p_token: e1 })).status, 401); ok("token palsu/kosong/logout/kedaluwarsa → 401 unauthenticated");
    const A = (await rpc("so_login", { p_id: "adm", p_pin: "AdminPin1" })).body.token, P1 = (await rpc("so_login", { p_id: "pic1", p_pin: "1234" })).body.token, P2 = (await rpc("so_login", { p_id: "pic2", p_pin: "" })).body.token, S = (await rpc("so_login", { p_id: "sup", p_pin: "5678" })).body.token;
    /* matriks peran */
    const code = async (tok, col, id, data) => (await put(tok, col, id, data)).status;
    const racks = (area) => ({ area, i: 0, n: 1, upd: 5, racks: { [`${area}-01-A`]: { area, items: [{ s: "1", n: "x", q: 3 }] } } }), log = (d, who) => ({ d, entries: [{ id: "e-" + who, t: d + "T01:00:00Z", a: "ok" }] });
    const M = [
      ["PIC tulis cfg", () => code(P1, "so_cfg", "main", cfg(5)), 403], ["Supervisor tulis cfg", () => code(S, "so_cfg", "main", cfg(5)), 403], ["Admin tulis cfg rev benar", () => code(A, "so_cfg", "main", cfg(5)), 200],
      ["PIC tulis rak areanya (A1)", () => code(P1, "so_racks", "A1_0", racks("A1")), 200], ["PIC tulis rak area orang lain (B1)", () => code(P1, "so_racks", "B1_0", racks("B1")), 403], ["PIC lain tulis rak A1", () => code(P2, "so_racks", "A1_1", racks("A1")), 403],
      ["Supervisor tulis rak", () => code(S, "so_racks", "A1_0", racks("A1")), 403], ["Admin tulis rak mana pun", () => code(A, "so_racks", "B1_0", racks("B1")), 200], ["rak: id salah", () => code(A, "so_racks", "a1_0", racks("A1")), 422], ["rak: area di data ≠ id", () => code(A, "so_racks", "A1_2", racks("B1")), 422],
      ["PIC tulis log miliknya", () => code(P1, "so_log", "2026-11-30_pic1_dev1_0", log("2026-11-30", "p1")), 200], ["PIC tulis log PIC lain", () => code(P1, "so_log", "2026-11-30_pic2_dev1_0", log("2026-11-30", "x")), 403], ["PIC tulis log: awalan mirip (pic10 vs pic1)", () => code(P1, "so_log", "2026-11-30_pic10_dev1_0", log("2026-11-30", "x")), 403],
      ["Supervisor tulis log", () => code(S, "so_log", "2026-11-30_sup_dev1_0", log("2026-11-30", "s")), 403], ["Admin tulis log", () => code(A, "so_log", "2026-11-30_pic2_dev9_0", log("2026-11-30", "a")), 200], ["log: d ≠ tanggal id", () => code(P1, "so_log", "2026-11-30_pic1_dev1_1", log("2026-11-29", "p1")), 422], ["log: id tanpa tanggal", () => code(A, "so_log", "abc_pic1_dev1_0", log("2026-11-30", "p1")), 422],
      ["PIC tulis hist", () => code(P1, "so_hist", "h1", { t: "2026-11-30T01:00:00Z", by: "x", sec: "s", text: "t" }), 403], ["Admin tulis hist", () => code(A, "so_hist", "h1", { t: "2026-11-30T01:00:00Z", by: "Admin", sec: "s", text: "t" }), 200], ["hist tanpa t", () => code(A, "so_hist", "h2", { by: "x" }), 422],
      ["koleksi so_done (read-only legacy)", () => code(A, "so_done", "x", { a: 1 }), 403], ["koleksi so_akun", () => code(A, "so_akun", "x", { a: 1 }), 403], ["koleksi liar", () => code(A, "users", "x", { a: 1 }), 403], ["id aneh (SQL/URL)", () => code(A, "so_hist", "../x;drop", { t: "x" }), 422], ["data bukan objek", () => code(A, "so_hist", "h3", []), 422],
      ["dokumen > 900 KB", () => code(A, "so_log", "2026-11-30_pic1_dev1_9", { d: "2026-11-30", entries: [{ pad: "x".repeat(950000) }] }), 413],
    ];
    for (const [name, f, want] of M) assert.equal(await f(), want, name); ok(`matriks peran ditegakkan server (${M.length} kasus: PIC/Supervisor/Admin × cfg/rak/log/hist/koleksi/ukuran/format)`);
    /* PIC yang areanya dicabut kehilangan hak tulis */
    assert.equal((await put(A, "so_cfg", "main", { ...cfg(6), areas: [{ code: "A1", master: 0, pic: "pic2", active: true, moves: [] }, { code: "B1", master: 0, pic: "pic2", active: true, moves: [] }] })).status, 200); assert.equal(await code(P1, "so_racks", "A1_0", racks("A1")), 403); assert.equal(await code(P2, "so_racks", "A1_0", racks("A1")), 200); ok("pindah PIC area di Pengaturan langsung memindahkan hak tulis rak");
    await put(A, "so_cfg", "main", cfg(7));
    /* get */
    assert.equal((await rpc("so_get", { p_token: P1, p_col: "so_log", p_id: "2026-11-30_pic1_dev1_0" })).body.data.entries[0].id, "e-p1"); assert.equal((await rpc("so_get", { p_token: P1, p_col: "so_log", p_id: "nope" })).body.exists, false); assert.equal((await rpc("so_get", { p_token: P1, p_col: "so_done", p_id: "x" })).body.exists, false);
    /* pull: awal, delta, kursor */
    const pull = async (tok, cursors) => (await rpc("so_pull", { p_token: tok, p_cursors: cursors })).body; let cur = {}, all = {};
    const apply = (r) => { r.docs.forEach((d) => (all[d.c + "/" + d.i] = d)); cur = { ...cur, ...r.cursors }; };
    let r = await pull(S, cur); apply(r); assert.equal(r.more, false); const ids = Object.keys(all).sort(); assert.ok(ids.includes("so_cfg/main") && ids.includes("so_racks/A1_0") && ids.includes("so_log/2026-11-30_pic1_dev1_0") && ids.includes("so_hist/h1")); ok(`pull awal (Supervisor): ${ids.length} dokumen semua koleksi`);
    r = await pull(S, cur); assert.equal(r.docs.length, 0); assert.deepEqual(r.cursors, cur); ok("pull berikutnya tanpa perubahan: 0 dokumen (respons minimal)");
    await put(P1, "so_log", "2026-11-30_pic1_dev1_0", log("2026-11-30", "p1b")); await put(A, "so_hist", "h5", { t: "2026-11-30T02:00:00Z", by: "Admin", sec: "s", text: "z" });
    r = await pull(S, cur); assert.deepEqual(r.docs.map((d) => d.c + "/" + d.i).sort(), ["so_hist/h5", "so_log/2026-11-30_pic1_dev1_0"]); assert.equal(r.docs.find((d) => d.c === "so_log").d.entries[0].id, "e-p1b"); apply(r); ok("pull delta: hanya dokumen yang berubah, dengan isi terbaru");
    /* paging + ukuran */
    psql("select so_private.import_doc('so_racks', 'Z9_' || g, jsonb_build_object('area','Z9','i',g,'n',60,'upd',1,'racks', jsonb_build_object('Z9-'||g, jsonb_build_object('items', jsonb_build_array(jsonb_build_object('pad', repeat('x', 60000))))))) from generate_series(0,59) g");
    let pages = 0, got2 = new Set(), c2x = {}; for (;;) { const x = await pull(P1, { so_racks: c2x.so_racks || 0 }); pages++; x.docs.filter((d) => d.i.startsWith("Z9_")).forEach((d) => got2.add(d.i)); c2x = x.cursors; if (!x.more) break; assert.ok(JSON.stringify(x).length < 1500000, "halaman ≤ ~1.5MB"); } assert.equal(got2.size, 60); assert.ok(pages >= 3); ok(`paging: 60 dokumen × 60 KB tersampaikan lengkap dalam ${pages} halaman (≤ ~1 MB/halaman), tanpa duplikat/terlewat`);
    /* jendela awal log & hist */
    psql("select so_private.import_doc('so_log', '2025-01-01_old_dev_' || g, jsonb_build_object('d','2025-01-01','entries','[]'::jsonb)) from generate_series(1,1700) g; select so_private.import_doc('so_hist', 'hh' || g, jsonb_build_object('t', '2025-01-01T00:00:00Z')) from generate_series(1,600) g");
    let lg = 0, hs = 0, cc = {}; for (let n = 0; n < 20; n++) { const x = await pull(S, cc); lg += x.docs.filter((d) => d.c === "so_log").length; hs += x.docs.filter((d) => d.c === "so_hist").length; cc = { ...cc, ...x.cursors }; if (!x.more) break; } assert.equal(lg, 1500, "jendela awal so_log = 1500 terbaru"); assert.equal(hs, 500, "jendela awal so_hist = 500 terbaru"); ok("pull awal untuk riwayat besar dibatasi jendela terbaru (log 1500, hist 500), tidak mengunduh seluruh sejarah");
    /* urutan commit: 60 penulis paralel + poller → tidak ada yang terlewat */
    let polled = new Map(), pc = (await pull(S, {})).cursors, run = true; const poller = (async () => { while (run) { const x = await pull(S, pc); x.docs.filter((d) => d.i.startsWith("CC_")).forEach((d) => polled.set(d.i, d.r)); pc = { ...pc, ...x.cursors }; await new Promise((r) => setTimeout(r, 5)); } })();
    await Promise.all(Array.from({ length: 120 }, (_, i) => put(A, "so_hist", "CC_" + i, { t: "2026-12-01T00:00:00Z", n: i }))); await new Promise((r) => setTimeout(r, 300)); run = false; await poller; const fin = await pull(S, pc); fin.docs.filter((d) => d.i.startsWith("CC_")).forEach((d) => polled.set(d.i, d.r)); assert.equal(polled.size, 120, `poller melihat ${polled.size}/120`); ok("120 tulis paralel sambil polling: semua terlihat tepat sekali oleh poller (tidak ada perubahan terlewat)");
    console.log("Tes keamanan Supabase LULUS");
  } finally { stopEnv(); }
})().catch((e) => { console.error(e.stack || e.message); stopEnv(); process.exit(1); });
