-- ANDARA: Peran pengguna. 'admin' = akses penuh, 'outgoing_only' = hanya Surat Keluar.
-- Urutan: schema.sql, classification_codes.sql, outgoing_letters.sql (dan skrip lain), lalu berkas ini PALING AKHIR.
-- Aman dijalankan ulang. Skrip lain boleh dijalankan ulang kapan saja tanpa membuka akses kembali (kebijakan di sini bersifat penjaga).
-- Jalankan ulang berkas ini hanya setelah MEMBUAT TABEL BARU di schema public, agar tabel itu ikut dikunci untuk admin.
-- Prinsip: pengguna login TANPA peran tidak punya akses apa pun (tolak secara bawaan).

-- 1. Tabel peran dan fungsi pemeriksa -------------------------------------------------
create table if not exists public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'outgoing_only')),
  created_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from public.user_roles where user_id = auth.uid()), false)
$$;
create or replace function public.can_outgoing() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('admin', 'outgoing_only') from public.user_roles where user_id = auth.uid()), false)
$$;
revoke all on function public.is_admin(), public.can_outgoing() from public, anon;
grant execute on function public.is_admin(), public.can_outgoing() to authenticated, service_role;

alter table public.user_roles enable row level security;
drop policy if exists "read own role" on public.user_roles;
create policy "read own role" on public.user_roles for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.user_roles from anon, authenticated;
grant select on public.user_roles to authenticated;                         -- peran hanya diatur admin lewat SQL Editor
grant select, insert, update, delete on public.user_roles to service_role;

-- Hanya pada pemasangan pertama: semua akun yang SUDAH ada dijadikan admin agar tidak terkunci.
-- Akun yang dibuat setelah itu tidak punya peran sampai diberi peran (lihat panduan di bawah).
insert into public.user_roles (user_id, role)
  select id, 'admin' from auth.users where not exists (select 1 from public.user_roles);

-- 2. Surat keluar: admin dan outgoing_only ---------------------------------------------
-- Kebijakan PENJAGA (restrictive) berlaku di atas kebijakan lama, dan tidak dihapus oleh skrip lain,
-- jadi menjalankan ulang outgoing_letters.sql atau classification_codes.sql tidak membuka akses kembali.
drop policy if exists andara_outgoing_guard on public.outgoing_letters;
create policy andara_outgoing_guard on public.outgoing_letters as restrictive for all to authenticated
  using ((select public.can_outgoing())) with check ((select public.can_outgoing()));
drop policy if exists andara_outgoing_guard on public.letter_managers;
create policy andara_outgoing_guard on public.letter_managers as restrictive for select to authenticated using ((select public.can_outgoing()));
drop policy if exists andara_outgoing_guard on public.classification_codes;
create policy andara_outgoing_guard on public.classification_codes as restrictive for select to authenticated using ((select public.can_outgoing()));
-- Berkas PDF: hanya bucket surat keluar yang dijaga; bucket lain tidak disentuh.
drop policy if exists andara_outgoing_guard on storage.objects;
create policy andara_outgoing_guard on storage.objects as restrictive for all to authenticated
  using (bucket_id <> 'outgoing-letters' or (select public.can_outgoing()))
  with check (bucket_id <> 'outgoing-letters' or (select public.can_outgoing()));

-- 3. Semua tabel lain di schema public: hanya admin ------------------------------------
-- Memakai kebijakan RESTRICTIVE: berlaku di atas kebijakan lama apa pun (termasuk "using (true)"),
-- jadi tidak perlu mengetahui isi kebijakan tiap tabel (surat masuk, disposisi, agenda, log WhatsApp, dll).
-- Tabel yang RLS-nya belum aktif akan diaktifkan dan diberi akses admin agar tidak terbuka untuk semua.
-- Tabel yang dibuat SETELAH ini tidak otomatis terkunci: jalankan ulang berkas ini setelah membuat tabel baru.
do $$
declare t record;
begin
  for t in
    select c.relname, c.relrowsecurity as rls
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p')
      and c.relname not in ('user_roles', 'outgoing_letters', 'outgoing_letter_counters', 'letter_managers', 'classification_codes')
  loop
    if not t.rls then
      execute format('alter table public.%I enable row level security', t.relname);
      execute format('drop policy if exists andara_admin_access on public.%I', t.relname);
      execute format('create policy andara_admin_access on public.%I as permissive for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t.relname);
      raise notice 'RLS diaktifkan pada tabel %, akses hanya admin.', t.relname;
    end if;
    execute format('drop policy if exists andara_admin_guard on public.%I', t.relname);
    execute format('create policy andara_admin_guard on public.%I as restrictive for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t.relname);
    raise notice 'Tabel % dikunci untuk admin.', t.relname;
  end loop;
end $$;

-- PANDUAN MEMBUAT AKUN HANYA-SURAT-KELUAR ----------------------------------------------
-- 1. Dashboard Supabase > Authentication > Users > Add user > Create new user (isi email dan kata sandi, centang Auto Confirm User).
-- 2. Beri peran (ganti emailnya), jalankan di SQL Editor:
--    insert into public.user_roles (user_id, role) select id, 'outgoing_only' from auth.users where email = 'pegawai@contoh.go.id'
--      on conflict (user_id) do update set role = excluded.role;
-- Untuk mencabut akses sepenuhnya:  delete from public.user_roles where user_id = (select id from auth.users where email = '...');
-- Untuk daftar peran saat ini:      select u.email, r.role from auth.users u left join public.user_roles r on r.user_id = u.id order by 1;
