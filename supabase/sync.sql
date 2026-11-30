-- Data bersama (hasil SO, data rak, pengaturan) supaya Manager/SPV melihat data semua HP secara otomatis.
-- Jalankan di Supabase: SQL Editor -> New query -> tempel seluruh isi -> GANTI email di baris paling bawah -> Run.
-- Aman dijalankan ulang. Tidak mengubah tabel master item (schema.sql).

create table if not exists public.so_members (email text primary key);   -- akun yang boleh membaca dan menulis data
alter table public.so_members enable row level security;
revoke all on public.so_members from anon, authenticated;
grant select on public.so_members to authenticated;
drop policy if exists "lihat keanggotaan sendiri" on public.so_members;
create policy "lihat keanggotaan sendiri" on public.so_members for select to authenticated
  using (lower(email) = lower(auth.jwt() ->> 'email'));

create or replace function public.so_is_member() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.so_members m where lower(m.email) = lower(auth.jwt() ->> 'email')) $$;

create table if not exists public.so_docs (
  path       text primary key check (path ~ '^so_[a-z]+/[A-Za-z0-9_.-]{1,160}$'),
  coll       text not null generated always as (split_part(path, '/', 1)) stored,
  data       jsonb not null,
  updated_at timestamptz not null default clock_timestamp()
);
create index if not exists so_docs_updated_idx on public.so_docs (updated_at, path);

-- waktu ubah selalu dari server, bukan dari jam HP
create or replace function public.so_touch() returns trigger language plpgsql set search_path = '' as
$$ begin new.updated_at := clock_timestamp(); return new; end $$;
drop trigger if exists so_docs_touch on public.so_docs;
create trigger so_docs_touch before insert or update on public.so_docs for each row execute function public.so_touch();

-- Hanya anggota yang masuk (login). Kunci anon saja TIDAK bisa membaca atau menulis. Tidak ada izin hapus.
alter table public.so_docs enable row level security;
revoke all on public.so_docs from anon, authenticated;
grant select, insert, update on public.so_docs to authenticated;
drop policy if exists "anggota membaca" on public.so_docs;
create policy "anggota membaca" on public.so_docs for select to authenticated using (public.so_is_member());
drop policy if exists "anggota menambah" on public.so_docs;
create policy "anggota menambah" on public.so_docs for insert to authenticated with check (public.so_is_member());
drop policy if exists "anggota mengubah" on public.so_docs;
create policy "anggota mengubah" on public.so_docs for update to authenticated using (public.so_is_member()) with check (public.so_is_member());

-- GANTI dengan email akun tim yang dibuat di Authentication -> Users
insert into public.so_members (email) values ('ganti-dengan-email-tim@contoh.com') on conflict do nothing;
