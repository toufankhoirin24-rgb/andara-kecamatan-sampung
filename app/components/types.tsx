export type Letter = {
  id: string;
  agenda_no: string;
  received_date: string;
  letter_no: string;
  letter_date: string;
  sender: string;
  subject: string;
  attachment: string;
  status: 'Belum didisposisi' | 'Sudah didisposisi';
  instruction?: string;
  destination?: string;
  note?: string;
};

export type AgendaRecord = {
  id: string;
  letter_id: string;
  nama_kegiatan: string;
  tanggal_kegiatan: string;
  waktu_kegiatan: string;
  tempat_kegiatan: string;
  keterangan: string | null;
  pengingat_aktif: boolean;
  status: 'Aktif' | 'Dibatalkan';
};

export type AgendaForm = {
  nama_kegiatan: string;
  tanggal_kegiatan: string;
  waktu_kegiatan: string;
  tempat_kegiatan: string;
  keterangan: string;
  pengingat_aktif: boolean;
  status: 'Aktif' | 'Dibatalkan';
};

export type WhatsAppLog = {
  id: string;
  agenda_id: string;
  nama_pegawai: string;
  nomor_whatsapp: string;
  status: string;
  pesan: string | null;
  response_api: string | null;
  waktu_kirim: string | null;
  created_at: string;
  nama_kegiatan?: string;
  tanggal_kegiatan?: string;
};

export const emptyAgenda: AgendaForm = {
  nama_kegiatan: '',
  tanggal_kegiatan: '',
  waktu_kegiatan: '08:00',
  tempat_kegiatan: '',
  keterangan: '',
  pengingat_aktif: true,
  status: 'Aktif',
};

export const emptyLetter = {
  agenda_no: '',
  received_date: new Date().toISOString().slice(0, 10),
  letter_no: '',
  letter_date: '',
  sender: '',
  subject: '',
  attachment: '1 berkas',
};

export const ORIGIN_LIST = [
  'Sekretariat Daerah Kab. Ponorogo',
  'Bagian Tata Pemerintahan dan Kerjasama',
  'Bagian Kesejahteraan Rakyat',
  'Bagian Administrasi Perekonomian dan SDA',
  'Bagian Administrasi Pembangunan',
  'Bagian Hukum',
  'Bagian Umum',
  'Bagian Pengadaan Barang dan Jasa',
  'Bagian Organisasi',
  'Bagian Perencanaan dan Keuangan',
  'Bagian Protokol dan Komunikasi Pimpinan',
  'Dinas Perpustakaan dan Kearsipan',
  'Dinas Pendidikan',
  'Dinas Kebudayaan, Pariwisata, Pemuda dan Olahraga',
  'Dinas Kesehatan',
  'Dinas Sosial, Pemberdayaan Perempuan dan Perlindungan Anak',
  'Dinas Pengendalian Penduduk dan Keluarga Berencana',
  'Dinas Kependudukan dan Pencatatan Sipil',
  'Dinas Pemberdayaan Masyarakat dan Desa',
  'Dinas Penanaman Modal dan Pelayanan Terpadu Satu Pintu',
  'Dinas Perdagangan, Koperasi dan Usaha Mikro',
  'Dinas Tenaga Kerja',
  'Dinas Komunikasi, Informasi dan Statistik',
  'Dinas Pekerjaan Umum, Perumahan, dan Kawasan Permukiman',
  'Dinas Perhubungan',
  'Dinas Pertanian, Ketahanan Pangan dan Perikanan',
  'Dinas Lingkungan Hidup',
  'Satuan Polisi Pamong Praja',
  'Inspektorat',
  'Sekretariat DPRD',
  'Badan Pendapatan, Pengelolaan Keuangan dan Aset Daerah',
  'Badan Kepegawaian dan Pengembangan Sumber Daya Manusia',
  'Badan Kesatuan Bangsa dan Politik',
  'Badan Penanggulangan Bencana Daerah',
  'Badan Perencanaan, Pembangunan Daerah, Penelitian dan Pengembangan',
  'RSUD Dr Harjono S',
  'RSUD Bantarangin',
];

export const EMPLOYEE_LIST = [
  'M. LUQMAN WAKHIDI, S.STP',
  'NISWANDRI PRASOJO, ANDRI, S.Sos, M.Si',
  'JUNJUNG ADI SATWOTO, S.IP, M.Si',
  'NIKEN SRI ENDARWATI, S.Sos',
  'SUGENG PRANOKO, SH,MH',
  'KARJITO, S.Sos.',
  'WIRAWAN CAHYO SASMITO',
  'GUNAWAN',
  'HERU WIDODO',
  'YOSEP PRASETYO HADI,A.Md. KL',
  'RIONO, SE',
  'WELLY SURYAWINATA',
  'ANANG WIDAYANTO',
  'TOUFAN KHOIRIN NASIKHIN, S.Kom.',
  'MUJINAH, S.Sos',
  'DWIANA RIA AVANTI, S.Sos',
];

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function getDestinations(value?: string): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.filter((x): x is string => typeof x === 'string');
  } catch {
    /* Data lama berupa teks biasa. */
  }
  return [value];
}

export function localISO(d: Date) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

export function fmt(s: string) {
  if (!s) return '-';
  return new Date(s + 'T00:00:00').toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export function errMsg(e: unknown): string {
  return e && typeof e === 'object' && 'message' in e
    ? String((e as { message: unknown }).message)
    : String(e);
}

export function nextAgendaNo(receivedDate: string, rows: Letter[]) {
  const year = (receivedDate || new Date().toISOString().slice(0, 10)).slice(0, 4);
  const maxNumber = rows
    .filter((l) => l.received_date?.slice(0, 4) === year)
    .reduce((max, l) => {
      const match = l.agenda_no.match(/^\s*(\d+)/);
      return Math.max(max, match ? Number(match[1]) : 0);
    }, 0);
  return String(maxNumber + 1).padStart(3, '0');
}

export async function copyLetterNumber(value: string) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return true;
    }
    const field = document.createElement('textarea');
    field.value = value;
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.appendChild(field);
    field.select();
    const ok = document.execCommand('copy');
    field.remove();
    return ok;
  } catch {
    return false;
  }
}