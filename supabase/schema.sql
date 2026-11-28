-- Master item untuk SO Rak WMS. Jalankan sekali di Supabase: SQL Editor -> New query -> Run.
-- Aplikasi hanya MEMBACA tabel ini (kunci anon). Tidak ada kebijakan tulis, jadi isi master
-- hanya bisa diubah lewat dashboard Supabase (Table Editor / SQL Editor).

create table if not exists public.items_master (
  code       text primary key,            -- Kode Item (article) yang masuk ke file adjustment
  name       text not null,               -- nama barang yang tampil di daftar pilihan
  updated_at timestamptz not null default now()
);

alter table public.items_master enable row level security;

drop policy if exists "baca master item" on public.items_master;
create policy "baca master item"
  on public.items_master for select
  to anon, authenticated
  using (true);

grant select on public.items_master to anon, authenticated;
