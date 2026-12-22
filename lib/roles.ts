import { supabase } from '@/lib/supabase';

// 'admin' = semua menu; 'outgoing_only' = hanya Surat Keluar; 'none' = belum diberi akses.
// Ini hanya mengatur TAMPILAN. Pembatasan sebenarnya dijaga database (supabase/roles.sql).
export type AppRole = 'admin' | 'outgoing_only' | 'none';
const PAGES: Record<AppRole, string[]> = { admin: ['dashboard', 'letters', 'outgoing', 'archive', 'whatsapp'], outgoing_only: ['outgoing'], none: [] };
export const canOpen = (role: AppRole, page: string) => PAGES[role].includes(page);
export const homePage = (role: AppRole) => role === 'outgoing_only' ? 'outgoing' : 'dashboard';

export async function fetchRole(): Promise<{ role: AppRole; error?: string }> {
  if (!supabase) return { role: 'admin' };
  const { data, error } = await supabase.from('user_roles').select('role').maybeSingle();
  if (error) {
    // Tabel peran belum dibuat (roles.sql belum dijalankan): perilaku lama dipertahankan agar tidak ada yang terkunci.
    if (error.code === '42P01' || error.code === 'PGRST205' || /does not exist|schema cache/i.test(error.message)) return { role: 'admin' };
    return { role: 'none', error: 'Peran akun tidak dapat dibaca: ' + error.message };
  }
  const r = data && (data as { role?: string }).role;
  return { role: r === 'admin' || r === 'outgoing_only' ? r : 'none' };
}
