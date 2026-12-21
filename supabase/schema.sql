-- Catatan: pembatasan peran dipasang oleh roles.sql (kebijakan penjaga) dan tetap berlaku bila berkas ini dijalankan ulang.
-- Jalankan di Supabase SQL Editor.
create extension if not exists pgcrypto;
create table if not exists public.incoming_letters (
  id uuid primary key default gen_random_uuid(),
  agenda_no text not null,
  received_date date not null default current_date,
  letter_no text not null,
  letter_date date,
  sender text not null,
  subject text not null,
  attachment text default '1 berkas',
  status text not null default 'Belum didisposisi' check (status in ('Belum didisposisi','Sudah didisposisi')),
  instruction text,
  destination text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists incoming_letters_received_date_idx on public.incoming_letters(received_date desc);
create index if not exists incoming_letters_agenda_no_idx on public.incoming_letters(agenda_no);

-- Keamanan: akses data hanya untuk pengguna yang sudah login melalui Supabase Auth.
alter table public.incoming_letters enable row level security;
drop policy if exists "authenticated users can read incoming letters" on public.incoming_letters;
drop policy if exists "authenticated users can insert incoming letters" on public.incoming_letters;
drop policy if exists "authenticated users can update incoming letters" on public.incoming_letters;
drop policy if exists "authenticated users can delete incoming letters" on public.incoming_letters;
create policy "authenticated users can read incoming letters" on public.incoming_letters for select to authenticated using (true);
create policy "authenticated users can insert incoming letters" on public.incoming_letters for insert to authenticated with check (true);
create policy "authenticated users can update incoming letters" on public.incoming_letters for update to authenticated using (true) with check (true);
create policy "authenticated users can delete incoming letters" on public.incoming_letters for delete to authenticated using (true);
