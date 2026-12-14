export function authMessage(m: string) {
  const t = m.toLowerCase();
  if (t.includes('invalid login')) return 'Email atau kata sandi salah.';
  if (t.includes('not confirmed')) return 'Email belum dikonfirmasi. Hubungi administrator.';
  if (t.includes('rate limit') || t.includes('too many')) return 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.';
  if (t.includes('fetch') || t.includes('network')) return 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.';
  return m;
}
