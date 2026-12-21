-- ANDARA: Register Surat Keluar
-- Urutan: schema.sql, lalu classification_codes.sql, lalu berkas ini. Aman dijalankan ulang.

-- 1. Daftar pengelola (6 pilihan tetap untuk dropdown) ------------------------
create table if not exists public.letter_managers (
  id smallint primary key,
  name text not null unique,
  sort_order smallint not null
);
insert into public.letter_managers (id, name, sort_order) values
  (1, 'Sekretariat', 1),
  (2, 'Seksi Pemberdayaan Masyarakat', 2),
  (3, 'Seksi Tata Pemerintahan', 3),
  (4, 'Seksi Kesejahteraan Masyarakat', 4),
  (5, 'Seksi Ketentraman dan Ketertiban Umum', 5),
  (6, 'Seksi Pelayanan Umum', 6)
on conflict (id) do update set name = excluded.name, sort_order = excluded.sort_order;

-- 2. Penghitung nomor urut: satu baris per tahun (otomatis mulai 1 tiap tahun) --
create table if not exists public.outgoing_letter_counters (
  letter_year integer primary key,
  last_no integer not null default 0 check (last_no >= 0)
);

-- 3. Register surat keluar -----------------------------------------------------
create table if not exists public.outgoing_letters (
  id uuid primary key default gen_random_uuid(),
  letter_year integer not null,
  seq_no integer not null check (seq_no >= 1),            -- angka asli, tanpa nol di depan (pada sisipan: nomor induk)
  sub_no integer check (sub_no >= 1),                      -- akhiran sisipan (100.1, 100.2); kosong untuk nomor biasa
  is_insertion boolean not null default false,
  classification_code text not null
    constraint outgoing_letters_classification_fkey references public.classification_codes(code)   -- hanya kode dari daftar resmi
    check (classification_code ~ '^[0-9]+(\.[0-9]+)*$'),
  doc_type text not null check (doc_type in ('KH','KRP','ARH')),
  letter_no text generated always as (
    classification_code || '/' || doc_type || '/' || seq_no::text || coalesce('.' || sub_no::text, '') || '/405.29.14/' || letter_year::text
  ) stored,                                                -- contoh: 000.1.2/KH/100/405.29.14/2026 atau .../100.1/...
  letter_date date not null,
  manager_id smallint not null references public.letter_managers(id),
  subject text not null check (length(btrim(subject)) > 0),
  destination text not null check (length(btrim(destination)) > 0),
  file_path text,                                          -- opsional: path PDF di Storage
  status text not null default 'Terbit' check (status in ('Terbit','Dibatalkan')),
  cancel_reason text,
  cancelled_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint outgoing_letters_insertion_chk check (is_insertion = (sub_no is not null)),
  constraint outgoing_letters_cancel_chk check ((status = 'Dibatalkan') = (cancelled_at is not null))
);
-- Jika tabel sudah ada dari versi lama tanpa batasan kode, pasang batasannya (data lama tidak diperiksa ulang).
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'outgoing_letters_classification_fkey') then
    alter table public.outgoing_letters add constraint outgoing_letters_classification_fkey
      foreign key (classification_code) references public.classification_codes(code) not valid;
  end if;
end $$;
-- Pembaruan dari versi lama (tanpa surat sisipan). Tidak berbuat apa-apa pada instalasi baru.
alter table public.outgoing_letters add column if not exists sub_no integer check (sub_no >= 1);
alter table public.outgoing_letters add column if not exists is_insertion boolean not null default false;
alter table public.outgoing_letters drop constraint if exists outgoing_letters_year_seq_key;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'outgoing_letters_insertion_chk') then
    alter table public.outgoing_letters add constraint outgoing_letters_insertion_chk check (is_insertion = (sub_no is not null));
  end if;
  if not exists (select 1 from pg_attrdef d join pg_attribute a on a.attrelid = d.adrelid and a.attnum = d.adnum
                 where d.adrelid = 'public.outgoing_letters'::regclass and a.attname = 'letter_no' and pg_get_expr(d.adbin, d.adrelid) like '%sub_no%') then
    alter table public.outgoing_letters drop column letter_no;
    alter table public.outgoing_letters add column letter_no text generated always as (
      classification_code || '/' || doc_type || '/' || seq_no::text || coalesce('.' || sub_no::text, '') || '/405.29.14/' || letter_year::text) stored;
  end if;
end $$;
-- Satu nomor (termasuk akhiran sisipannya) hanya boleh terbit sekali per tahun.
create unique index if not exists outgoing_letters_year_seq_sub_key on public.outgoing_letters (letter_year, seq_no, coalesce(sub_no, 0));
create index if not exists outgoing_letters_year_date_idx on public.outgoing_letters (letter_year, letter_date desc);
create index if not exists outgoing_letters_manager_idx on public.outgoing_letters (manager_id);

-- 4. Pemberian nomor otomatis (atomik), termasuk surat sisipan ----------------------------------------
-- Penghitung dinaikkan di transaksi yang sama dengan insert. Dua operator yang
-- menyimpan bersamaan akan antre pada baris penghitung, jadi nomor tidak bisa ganda.
-- Jika insert gagal, kenaikan penghitung ikut dibatalkan (tidak ada nomor bolong).
create or replace function public.outgoing_letters_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare n integer; parent_id uuid;
begin
  new.letter_year := extract(year from new.letter_date)::integer;
  if new.is_insertion then
    -- Surat sisipan: seq_no dari klien = nomor induk yang SUDAH terbit di tahun yang sama.
    -- Akhiran (.1, .2, ...) dibuat database. Baris induk dikunci agar dua sisipan bersamaan
    -- pada induk yang sama tidak mendapat akhiran sama. Nomor reguler tidak tersentuh.
    if new.seq_no is null then
      raise exception 'Nomor induk wajib diisi untuk surat sisipan.';
    end if;
    select id into parent_id from public.outgoing_letters
      where letter_year = new.letter_year and seq_no = new.seq_no and sub_no is null
      for update;
    if parent_id is null then
      raise exception 'Nomor induk % belum terbit di tahun %. Surat sisipan hanya bisa disisipkan pada nomor yang sudah ada.', new.seq_no, new.letter_year;
    end if;
    select coalesce(max(sub_no), 0) + 1 into n from public.outgoing_letters
      where letter_year = new.letter_year and seq_no = new.seq_no and sub_no is not null;
    new.sub_no := n;                     -- akhiran dari klien selalu diabaikan
  else
    insert into public.outgoing_letter_counters as c (letter_year, last_no)
      values (new.letter_year, 1)
      on conflict (letter_year) do update set last_no = c.last_no + 1
      returning c.last_no into n;
    new.seq_no := n;                     -- nomor dari klien selalu diabaikan
    new.sub_no := null;
  end if;
  new.status := 'Terbit';
  new.cancel_reason := null;
  new.cancelled_at := null;
  new.created_by := auth.uid();
  new.created_at := now();
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists outgoing_letters_bi on public.outgoing_letters;
create trigger outgoing_letters_bi before insert on public.outgoing_letters
  for each row execute function public.outgoing_letters_before_insert();

-- 5. Nomor yang sudah terbit tidak boleh diubah; surat dibatalkan dikunci --------
create or replace function public.outgoing_letters_before_update() returns trigger
language plpgsql set search_path = public as $$
begin
  if old.status = 'Dibatalkan' then
    raise exception 'Surat yang sudah dibatalkan tidak dapat diubah.';
  end if;
  if new.id <> old.id or new.letter_year <> old.letter_year or new.seq_no <> old.seq_no or new.sub_no is distinct from old.sub_no or new.is_insertion <> old.is_insertion
     or new.classification_code <> old.classification_code or new.doc_type <> old.doc_type
     or new.letter_date <> old.letter_date or new.created_by is distinct from old.created_by
     or new.created_at <> old.created_at then
    raise exception 'Nomor, klasifikasi, jenis naskah, dan tanggal surat yang sudah terbit tidak dapat diubah. Batalkan surat lalu terbitkan nomor baru.';
  end if;
  if new.status = 'Dibatalkan' then
    new.cancelled_at := now();
  else
    new.cancel_reason := null;
    new.cancelled_at := null;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists outgoing_letters_bu on public.outgoing_letters;
create trigger outgoing_letters_bu before update on public.outgoing_letters
  for each row execute function public.outgoing_letters_before_update();

-- 6. Surat keluar tidak boleh dihapus, hanya dibatalkan ---------------------------
create or replace function public.outgoing_letters_no_delete() returns trigger
language plpgsql as $$
begin
  raise exception 'Surat keluar tidak dapat dihapus. Ubah statusnya menjadi Dibatalkan.';
end $$;
drop trigger if exists outgoing_letters_bd on public.outgoing_letters;
create trigger outgoing_letters_bd before delete on public.outgoing_letters
  for each row execute function public.outgoing_letters_no_delete();

-- 7. Statistik untuk dashboard (surat berstatus Terbit) ---------------------------
create or replace view public.outgoing_monthly_stats with (security_invoker = true) as
  select letter_year, extract(month from letter_date)::integer as month_no, manager_id, count(*)::integer as total
  from public.outgoing_letters
  where status = 'Terbit'
  group by 1, 2, 3;

-- 8. Keamanan (RLS): pengguna login boleh baca, tambah, dan ubah; tidak ada hapus --
alter table public.letter_managers enable row level security;
alter table public.outgoing_letter_counters enable row level security;   -- tanpa policy: hanya lewat trigger
alter table public.outgoing_letters enable row level security;
drop policy if exists "authenticated read managers" on public.letter_managers;
drop policy if exists "authenticated read outgoing" on public.outgoing_letters;
drop policy if exists "authenticated insert outgoing" on public.outgoing_letters;
drop policy if exists "authenticated update outgoing" on public.outgoing_letters;
create policy "authenticated read managers" on public.letter_managers for select to authenticated using (true);
create policy "authenticated read outgoing" on public.outgoing_letters for select to authenticated using (true);
create policy "authenticated insert outgoing" on public.outgoing_letters for insert to authenticated with check (true);
create policy "authenticated update outgoing" on public.outgoing_letters for update to authenticated using (status = 'Terbit') with check (true);
revoke all on public.outgoing_letter_counters from anon, authenticated;
revoke all on public.outgoing_letters, public.letter_managers from anon;
-- Hak akses ke Data API dibuat EKSPLISIT, tidak bergantung pada pengaturan bawaan proyek Supabase.
-- (Tanpa ini muncul galat "permission denied for table ..." walau RLS sudah benar.) Tidak ada hak hapus.
grant usage on schema public to authenticated;
grant select on public.letter_managers to authenticated;
grant select on public.classification_codes to authenticated;
grant select, insert, update on public.outgoing_letters to authenticated;
grant select on public.outgoing_monthly_stats to authenticated;

-- 9. Penyimpanan PDF (privat, maksimal 5 MB, hanya PDF) -----------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('outgoing-letters', 'outgoing-letters', false, 5242880, array['application/pdf'])
  on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = array['application/pdf'];
drop policy if exists "authenticated read outgoing files" on storage.objects;
drop policy if exists "authenticated upload outgoing files" on storage.objects;
drop policy if exists "authenticated replace outgoing files" on storage.objects;
create policy "authenticated read outgoing files" on storage.objects for select to authenticated using (bucket_id = 'outgoing-letters');
create policy "authenticated upload outgoing files" on storage.objects for insert to authenticated with check (bucket_id = 'outgoing-letters');
create policy "authenticated replace outgoing files" on storage.objects for update to authenticated using (bucket_id = 'outgoing-letters') with check (bucket_id = 'outgoing-letters');

-- 10. PENTING bila tahun berjalan sudah ada surat keluar yang terbit manual ---------
-- Isi nomor urut terakhir yang SUDAH terpakai agar nomor pertama di ANDARA melanjutkannya.
-- Contoh: nomor terakhir 2026 adalah 87, maka nomor pertama di ANDARA = 88.
-- insert into public.outgoing_letter_counters (letter_year, last_no) values (2026, 87)
--   on conflict (letter_year) do update set last_no = greatest(outgoing_letter_counters.last_no, excluded.last_no);
