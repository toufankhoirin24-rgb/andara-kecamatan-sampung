# ANDARA – Kecamatan Sampung

MVP aplikasi pencatatan surat masuk dan pencetakan lembar disposisi Camat.

## Fitur
- Dashboard jumlah surat masuk, surat keluar, belum/sudah didisposisi, grafik per bulan, dan rekap surat keluar per pengelola.
- Register Surat Keluar: nomor naskah otomatis (angka asli tanpa nol di depan, reset tiap tahun, tidak ganda), pengelola 6 pilihan, unggah PDF opsional, pembatalan (tanpa hapus), cetak laporan PDF, dan ekspor Excel.
- Tambah, cari, filter, lihat, dan hapus surat masuk.
- Login email/kata sandi melalui Supabase Auth.
- Form detail untuk menyimpan instruksi, tujuan, dan catatan disposisi.
- Cetak lembar disposisi A5 landscape melalui dialog print browser.
- Mode demo lokal jika variabel Supabase belum diisi.
- Supabase PostgreSQL dengan Row Level Security (RLS).

## Menjalankan lokal
1. Instal Node.js 20+.
2. `npm install`
3. Salin `.env.example` menjadi `.env.local` dan isi URL serta anon/publishable key Supabase.
4. Jalankan SQL berurutan di Supabase SQL Editor: `supabase/schema.sql`, `supabase/classification_codes.sql` (2.988 kode klasifikasi, berkas besar; bila editor menolak, pakai `psql -f`), lalu `supabase/outgoing_letters.sql` (surat keluar). Bila tahun berjalan sudah memiliki surat keluar manual, isi nomor terakhir pada bagian 10 skrip tersebut sebelum dipakai.
5. Buat akun pengguna melalui Supabase Dashboard > Authentication > Users (nonaktifkan public sign-up).
6. `npm run dev` lalu buka http://localhost:3000.

## Deploy ke Vercel
- Push folder project ke GitHub.
- Import repository di Vercel.
- Isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` pada Environment Variables.
- Deploy.

## Catatan
- Jika konfigurasi Supabase belum diisi, aplikasi berjalan dengan data contoh dan menyimpan perubahan di localStorage browser/perangkat tersebut.
- Jika Supabase sudah dihubungkan, pengguna harus login. RLS hanya mengizinkan operasi bagi pengguna terautentikasi.
- Format kop, alamat, daftar pejabat tujuan, dan redaksi disposisi masih perlu dicocokkan dengan formulir resmi Kecamatan Sampung.
- Pengembangan lanjutan yang disarankan: role Admin/Pimpinan, unggah scan surat ke Supabase Storage, nomor agenda otomatis, export Excel/PDF, dan filter periode.

## Kode klasifikasi (surat keluar)
- Pilihan kode klasifikasi pada form Surat Keluar diambil dari `public/kode-klasifikasi.json` (Buku Pintar Kode Klasifikasi Arsip, Permendagri 83/2022, lembar **Daerah**, 2.988 kode).
- Daftar juga tersimpan di tabel `classification_codes` (Supabase). Kolom `classification_code` pada surat keluar memakai foreign key ke tabel itu, sehingga database menolak kode di luar daftar.
- Untuk memperbarui daftar: `python3 scripts/build_klasifikasi.py <berkas-excel>` (perlu `pip install openpyxl`). Skrip menghasilkan `public/kode-klasifikasi.json` dan `supabase/classification_codes.sql` sekaligus, lalu jalankan ulang SQL-nya di Supabase.
- Salah ketik di berkas sumber sudah dikoreksi lewat tabel `CORRECTIONS` di skrip tersebut (baris 46, 274–278, 392, 613–615). Koreksi hanya diterapkan jika kode lama di baris itu cocok.
- Bila suatu saat ada kode ganda atau salah posisi lagi pada berkas sumber, kode itu otomatis diberi tanda "perlu verifikasi" di daftar pilihan.

## Surat sisipan (menyisipkan nomor yang sudah lalu)
- Pada form Surat Keluar, centang "Surat sisipan" dan isi nomor induk yang sudah terbit di tahun yang sama. Database memberi akhiran otomatis: `.../100.1/...`, lalu `.../100.2/...`, dan seterusnya.
- Nomor induk harus sudah ada. Sisipan tidak memakai nomor reguler, jadi nomor reguler berikutnya tetap berlanjut.
- Akhiran yang sudah dibatalkan tidak dipakai ulang, dan nomor sisipan terkunci setelah terbit seperti nomor biasa.
- Jika `outgoing_letters.sql` versi lama sudah pernah dijalankan, jalankan ulang berkas terbaru: kolom dan indeks baru ditambahkan tanpa menghapus data.

## Pemecahan masalah
- Galat `permission denied for table ...` pada surat keluar: jalankan ulang `supabase/classification_codes.sql` lalu `supabase/outgoing_letters.sql` versi terbaru. Keduanya kini memberi hak akses (GRANT) secara eksplisit ke pengguna login (tanpa hak hapus).

## Akun dengan akses terbatas (hanya Surat Keluar)
- Peran disimpan di tabel `user_roles`: `admin` (semua menu) dan `outgoing_only` (hanya Surat Keluar). Akun tanpa peran tidak bisa mengakses apa pun.
- Pembatasan dijaga di database lewat Row Level Security (`supabase/roles.sql`), bukan hanya disembunyikan di menu. Tabel lain di schema `public` (surat masuk, disposisi, agenda, log WhatsApp, dll) dikunci untuk admin.
- Jalankan `roles.sql` PALING AKHIR. Akun yang sudah ada saat pertama kali dijalankan otomatis menjadi admin. Setelah membuat tabel baru di schema `public`, jalankan ulang `roles.sql` agar tabel itu ikut dikunci.
- Membuat akun terbatas: Dashboard Supabase > Authentication > Users > Add user (centang Auto Confirm User), lalu jalankan di SQL Editor:
  `insert into public.user_roles (user_id, role) select id, 'outgoing_only' from auth.users where email = 'pegawai@contoh.go.id' on conflict (user_id) do update set role = excluded.role;`
- Matikan pendaftaran mandiri: Dashboard Supabase > Authentication > Sign In / Providers > nonaktifkan "Allow new users to sign up" (akun hanya dibuat administrator).
