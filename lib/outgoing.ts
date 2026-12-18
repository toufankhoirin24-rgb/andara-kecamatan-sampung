import { supabase } from '@/lib/supabase';

export const DOC_TYPES = [
  { code: 'KH', label: 'Naskah Khusus' },
  { code: 'KRP', label: 'Naskah Korespondensi' },
  { code: 'ARH', label: 'Naskah Arahan' }
] as const;
export type DocType = (typeof DOC_TYPES)[number]['code'];

export type Manager = { id: number; name: string; sort_order: number };
export type OutgoingLetter = {
  id: string; letter_year: number; seq_no: number; sub_no: number | null; is_insertion: boolean; letter_no: string;
  classification_code: string; doc_type: DocType; letter_date: string;
  manager_id: number; subject: string; destination: string;
  file_path: string | null; status: 'Terbit' | 'Dibatalkan';
  cancel_reason: string | null; cancelled_at: string | null; created_at: string;
};
// Nomor urut dan nomor naskah TIDAK dikirim dari aplikasi: dibuat database.
// Surat sisipan: kirim is_insertion = true dan seq_no = nomor induk yang sudah terbit. Akhiran .1, .2 dibuat database.
export type OutgoingInput = Pick<OutgoingLetter, 'classification_code' | 'doc_type' | 'letter_date' | 'manager_id' | 'subject' | 'destination'> & { is_insertion?: boolean; seq_no?: number };

const BUCKET = 'outgoing-letters';
function db() { if (!supabase) throw new Error('Supabase belum dikonfigurasi.'); return supabase; }

export async function listManagers(): Promise<Manager[]> {
  const { data, error } = await db().from('letter_managers').select('*').order('sort_order');
  if (error) throw error; return data as Manager[];
}

export async function listOutgoing(year: number): Promise<OutgoingLetter[]> {
  const { data, error } = await db().from('outgoing_letters').select('*').eq('letter_year', year).order('seq_no', { ascending: false });
  if (error) throw error; return data as OutgoingLetter[];
}

// Nomor sudah terbit begitu insert berhasil. Jika unggah PDF gagal, surat TIDAK dibatalkan:
// kembalikan uploadError agar operator bisa mengunggah ulang dari register.
export async function createOutgoing(input: OutgoingInput, file?: File | null): Promise<{ letter: OutgoingLetter; uploadError?: string }> {
  const { data, error } = await db().from('outgoing_letters').insert(input).select().single();
  if (error) throw error;
  let letter = data as OutgoingLetter;
  if (file) {
    const up = await uploadOutgoingFile(letter, file);
    if (up.error) return { letter, uploadError: up.error };
    letter = up.letter!;
  }
  return { letter };
}

export async function uploadOutgoingFile(letter: OutgoingLetter, file: File): Promise<{ letter?: OutgoingLetter; error?: string }> {
  if (file.type !== 'application/pdf') return { error: 'File harus berformat PDF.' };
  if (file.size > 5 * 1024 * 1024) return { error: 'Ukuran file maksimal 5 MB.' };
  const path = letter.letter_year + '/' + letter.id + '.pdf';
  const up = await db().storage.from(BUCKET).upload(path, file, { contentType: 'application/pdf', upsert: true });
  if (up.error) return { error: up.error.message };
  const { data, error } = await db().from('outgoing_letters').update({ file_path: path }).eq('id', letter.id).select().single();
  if (error) return { error: error.message };
  return { letter: data as OutgoingLetter };
}

export async function cancelOutgoing(id: string, reason: string): Promise<OutgoingLetter> {
  const { data, error } = await db().from('outgoing_letters').update({ status: 'Dibatalkan', cancel_reason: reason || null }).eq('id', id).select().single();
  if (error) throw error; return data as OutgoingLetter;
}

export async function openOutgoingFile(path: string): Promise<string> {
  const { data, error } = await db().storage.from(BUCKET).createSignedUrl(path, 60);
  if (error) throw error; return data.signedUrl;
}

export type MonthlyStat = { letter_year: number; month_no: number; manager_id: number; total: number };
export async function outgoingStats(year: number): Promise<MonthlyStat[]> {
  const { data, error } = await db().from('outgoing_monthly_stats').select('*').eq('letter_year', year);
  if (error) throw error; return data as MonthlyStat[];
}

export const INSTANSI_CODE = '405.29.14';
export const MANAGERS_FALLBACK: Manager[] = [
  { id: 1, name: 'Sekretariat', sort_order: 1 },
  { id: 2, name: 'Seksi Pemberdayaan Masyarakat', sort_order: 2 },
  { id: 3, name: 'Seksi Tata Pemerintahan', sort_order: 3 },
  { id: 4, name: 'Seksi Kesejahteraan Masyarakat', sort_order: 4 },
  { id: 5, name: 'Seksi Ketentraman dan Ketertiban Umum', sort_order: 5 },
  { id: 6, name: 'Seksi Pelayanan Umum', sort_order: 6 }
];

// Rakitan nomor naskah, sama dengan kolom letter_no di database. Contoh: 000.1.2/KH/100/405.29.14/2026
export function buildLetterNo(classification: string, docType: string, seq: number | string, year: string | number, sub?: number | null) {
  return classification + '/' + docType + '/' + seq + (sub ? '.' + sub : '') + '/' + INSTANSI_CODE + '/' + year;
}
// Nomor urut untuk tampilan: 100 atau 100.1 (sisipan)
export const seqLabel = (l: { seq_no: number; sub_no: number | null }) => l.seq_no + (l.sub_no ? '.' + l.sub_no : '');
// Akhiran sisipan berikutnya untuk nomor induk tertentu (pratinjau/mode demo; database tetap yang memutuskan).
export function nextSubNo(letterDate: string, parentSeq: number, rows: OutgoingLetter[]) {
  const year = Number(letterDate.slice(0, 4));
  return rows.filter(r => r.letter_year === year && r.seq_no === parentSeq && r.sub_no).reduce((m, r) => Math.max(m, r.sub_no as number), 0) + 1;
}
// Pratinjau / mode demo: nomor berikutnya = nomor terbesar tahun itu + 1 (termasuk yang dibatalkan).
// Di mode Supabase nomor final selalu diberikan oleh database.
export function nextOutgoingSeq(letterDate: string, rows: OutgoingLetter[]) {
  const year = Number(letterDate.slice(0, 4));
  return rows.filter(r => r.letter_year === year).reduce((m, r) => Math.max(m, r.seq_no), 0) + 1;
}

export async function listAllOutgoing(): Promise<OutgoingLetter[]> {
  const { data, error } = await db().from('outgoing_letters').select('*').order('letter_year', { ascending: false }).order('seq_no', { ascending: false }).order('sub_no', { ascending: false, nullsFirst: false });
  if (error) throw error; return data as OutgoingLetter[];
}
