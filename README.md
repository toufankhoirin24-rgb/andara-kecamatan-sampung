# ANDARA – Kecamatan Sampung

MVP aplikasi pencatatan surat masuk dan pencetakan lembar disposisi Camat.

## Fitur
- Dashboard jumlah surat masuk, belum/sudah didisposisi.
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
4. Jalankan SQL pada `supabase/schema.sql` di Supabase SQL Editor.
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
