'use client';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import ClassificationPicker from '../ClassificationPicker';
import { loadClassification, type ClassItem } from '@/lib/classification';
import {
  DOC_TYPES,
  MANAGERS_FALLBACK,
  buildLetterNo,
  cancelOutgoing,
  createOutgoing,
  listAllOutgoing,
  listManagers,
  nextOutgoingSeq,
  nextSubNo,
  openOutgoingFile,
  seqLabel,
  uploadOutgoingFile,
  type DocType,
  type Manager,
  type OutgoingInput,
  type OutgoingLetter,
} from '@/lib/outgoing';
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpDown,
  Ban,
  CalendarDays,
  ChevronDown,
  Copy,
  FilePlus2,
  FileText,
  ListFilter,
  Pencil,
  Plus,
  Printer,
  Search,
  X,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import { copyLetterNumber, errMsg, fmt, localISO } from '../components/types';

function Field({ label, children, wide = false }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <label className={'field' + (wide ? ' wide' : '')}>
      <span>{label}</span>
      {children}
    </label>
  );
}

type OutgoingForm = {
  letter_date: string;
  classification_code: string;
  doc_type: DocType;
  manager_id: string;
  subject: string;
  destination: string;
  insertion: boolean;
  parent_no: string;
};

const emptyOutgoing = (): OutgoingForm => ({
  letter_date: localISO(new Date()),
  classification_code: '',
  doc_type: 'KH',
  manager_id: '',
  subject: '',
  destination: '',
  insertion: false,
  parent_no: '',
});

const MONTH_OPTS = [
  ['01', 'Januari'], ['02', 'Februari'], ['03', 'Maret'], ['04', 'April'],
  ['05', 'Mei'], ['06', 'Juni'], ['07', 'Juli'], ['08', 'Agustus'],
  ['09', 'September'], ['10', 'Oktober'], ['11', 'November'], ['12', 'Desember'],
];

export default function SuratKeluarPage() {
  const [outgoing, setOutgoing] = useState<OutgoingLetter[]>([]);
  const [managers, setManagers] = useState<Manager[]>(MANAGERS_FALLBACK);
  const [classItems, setClassItems] = useState<ClassItem[] | null>(null);
  const [classError, setClassError] = useState(false);
  const [notice, setNotice] = useState('');

  const [oqYear, setOqYear] = useState<number>(new Date().getFullYear());
  const [oqMonth, setOqMonth] = useState('');
  const [oqFrom, setOqFrom] = useState('');
  const [oqTo, setOqTo] = useState('');
  const [oqManager, setOqManager] = useState('');
  const [oqStatus, setOqStatus] = useState('Semua status');
  const [oQuery, setOQuery] = useState('');
  const [sort, setSort] = useState<{ key: string; dir: 'asc' | 'desc' }>({ key: 'letter_date', dir: 'desc' });
  const [copiedId, setCopiedId] = useState('');

  const [oModal, setOModal] = useState(false);
  const [oForm, setOForm] = useState<OutgoingForm>(emptyOutgoing());
  const [oFile, setOFile] = useState<File | null>(null);
  const [oSaving, setOSaving] = useState(false);

  const [bModal, setBModal] = useState(false);
  const [bForm, setBForm] = useState({
    letter_date: localISO(new Date()),
    classification_code: '',
    doc_type: 'KH' as DocType,
    manager_id: '',
    destination: '',
    subjectsText: '',
  });
  const [bSaving, setBSaving] = useState(false);
  const [bProgress, setBProgress] = useState('');

  const [eOutModal, setEOutModal] = useState(false);
  const [eOutTarget, setEOutTarget] = useState<OutgoingLetter | null>(null);
  const [eOutForm, setEOutForm] = useState({ manager_id: '', subject: '', destination: '' });
  const [eOutSaving, setEOutSaving] = useState(false);

  useEffect(() => {
    loadClassification().then(setClassItems).catch(() => setClassError(true));
  }, []);

  useEffect(() => {
    (async () => {
      if (supabase) {
        try {
          const [m, o] = await Promise.all([listManagers(), listAllOutgoing()]);
          if (m.length) setManagers(m);
          setOutgoing(o);
        } catch (e) {
          setNotice('Tidak dapat memuat surat keluar: ' + errMsg(e));
        }
      }
    })();
  }, []);

  const managerName = (id: number) => managers.find((m) => m.id === id)?.name || '-';
  const hasRange = !!(oqFrom || oqTo);

  const years = useMemo(() => {
    const s = new Set<number>([new Date().getFullYear()]);
    outgoing.forEach((l) => s.add(l.letter_year));
    return Array.from(s).sort((a, b) => b - a);
  }, [outgoing]);

  const outFiltered = useMemo(
    () =>
      outgoing.filter((l) => {
        const d = (l.letter_date || '').slice(0, 10);
        const matchDate = hasRange
          ? (!oqFrom || d >= oqFrom) && (!oqTo || d <= oqTo)
          : l.letter_year === oqYear && (!oqMonth || d.slice(5, 7) === oqMonth);
        return (
          matchDate &&
          (!oqManager || String(l.manager_id) === oqManager) &&
          (oqStatus === 'Semua status' || l.status === oqStatus) &&
          [l.letter_no, l.subject, l.destination].join(' ').toLowerCase().includes(oQuery.toLowerCase())
        );
      }),
    [outgoing, oqYear, oqMonth, oqFrom, oqTo, hasRange, oqManager, oqStatus, oQuery]
  );

  const sortedRows = useMemo(
    () =>
      [...outFiltered].sort((a, b) => {
        const av = String((a as any)[sort.key] ?? '');
        const bv = String((b as any)[sort.key] ?? '');
        const cmp = av.localeCompare(bv, 'id', { numeric: true, sensitivity: 'base' });
        return sort.dir === 'asc' ? cmp : -cmp;
      }),
    [outFiltered, sort]
  );

  const bSubjects = useMemo(
    () => bForm.subjectsText.split('\n').map((s) => s.trim()).filter(Boolean),
    [bForm.subjectsText]
  );

  const oDate = oForm.letter_date || localISO(new Date());
  const oSeq = nextOutgoingSeq(oDate, outgoing);
  const oYear = Number(oDate.slice(0, 4));
  const oParent = Number(oForm.parent_no);
  const oParentOk = oForm.insertion && Number.isInteger(oParent) && oParent >= 1 && outgoing.some((l) => l.letter_year === oYear && l.seq_no === oParent && !l.sub_no);
  const oSub = oParentOk ? nextSubNo(oDate, oParent, outgoing) : 0;

  async function saveOutgoing() {
    const f = oForm;
    if (!f.letter_date || !f.classification_code.trim() || !f.manager_id || !f.subject.trim() || !f.destination.trim()) {
      setNotice('Lengkapi tanggal surat, kode klasifikasi, pengelola, perihal, dan tujuan surat.');
      return;
    }
    if (!classItems || !classItems.some((i) => i.code === f.classification_code.trim())) {
      setNotice('Pilih kode klasifikasi dari daftar yang tersedia.');
      return;
    }
    if (oFile && (oFile.type !== 'application/pdf' || oFile.size > 5 * 1024 * 1024)) {
      setNotice('File harus berformat PDF dan berukuran maksimal 5 MB.');
      return;
    }
    setOSaving(true);
    try {
      const input: OutgoingInput = {
        classification_code: f.classification_code.trim(),
        doc_type: f.doc_type,
        letter_date: f.letter_date,
        manager_id: Number(f.manager_id),
        subject: f.subject.trim(),
        destination: f.destination.trim(),
        ...(f.insertion ? { is_insertion: true, seq_no: Number(f.parent_no) } : {}),
      };
      if (!supabase) return;
      const r = await createOutgoing(input, oFile);
      setOutgoing((v) => [r.letter, ...v]);
      setOqYear(r.letter.letter_year);
      setOqMonth('');
      setOqFrom('');
      setOqTo('');
      setOModal(false);
      setNotice('Surat keluar berhasil dicatat dengan nomor naskah ' + r.letter.letter_no + (r.uploadError ? ' (PDF gagal diunggah: ' + r.uploadError + ')' : '.'));
    } catch (e) {
      setNotice('Gagal menyimpan surat keluar: ' + errMsg(e));
    } finally {
      setOSaving(false);
    }
  }

  async function saveBulkOutgoing() {
    if (!bForm.letter_date || !bForm.classification_code.trim() || !bForm.manager_id || !bForm.destination.trim()) {
      setNotice('Lengkapi tanggal surat, kode klasifikasi, pengelola, dan tujuan surat.');
      return;
    }
    if (!classItems || !classItems.some((i) => i.code === bForm.classification_code.trim())) {
      setNotice('Pilih kode klasifikasi dari daftar yang tersedia.');
      return;
    }
    if (bSubjects.length === 0 || !supabase) return;

    setBSaving(true);
    const created: OutgoingLetter[] = [];
    try {
      for (let i = 0; i < bSubjects.length; i++) {
        setBProgress(`Menyimpan ${i + 1} dari ${bSubjects.length}...`);
        const r = await createOutgoing(
          {
            classification_code: bForm.classification_code.trim(),
            doc_type: bForm.doc_type,
            letter_date: bForm.letter_date,
            manager_id: Number(bForm.manager_id),
            subject: bSubjects[i],
            destination: bForm.destination.trim(),
          },
          null
        );
        created.push(r.letter);
      }
      setOutgoing((v) => [...created.reverse(), ...v]);
      setOqYear(created[0].letter_year);
      setOqMonth('');
      setOqFrom('');
      setOqTo('');
      setBModal(false);
      setNotice(`Berhasil meregister ${created.length} surat keluar sekaligus.`);
    } catch (e) {
      if (created.length) setOutgoing((v) => [...created.reverse(), ...v]);
      setNotice(`Berhasil ${created.length} dari ${bSubjects.length}. Gagal: ${errMsg(e)}`);
    } finally {
      setBSaving(false);
      setBProgress('');
    }
  }

  async function saveEditOutgoing() {
    if (!eOutTarget || !supabase) return;
    setEOutSaving(true);
    try {
      const patch = {
        manager_id: Number(eOutForm.manager_id),
        subject: eOutForm.subject.trim(),
        destination: eOutForm.destination.trim(),
      };
      const { data, error } = await supabase.from('outgoing_letters').update(patch).eq('id', eOutTarget.id).select().single();
      if (error) throw error;
      setOutgoing((v) => v.map((x) => (x.id === eOutTarget.id ? (data as OutgoingLetter) : x)));
      setEOutModal(false);
      setEOutTarget(null);
      setNotice(`Surat ${(data as OutgoingLetter).letter_no} berhasil diperbarui.`);
    } catch (e) {
      setNotice('Gagal memperbarui surat keluar: ' + errMsg(e));
    } finally {
      setEOutSaving(false);
    }
  }

  async function cancelLetter(l: OutgoingLetter) {
    if (!confirm('Batalkan surat ' + l.letter_no + '?\nNomor ini tetap terpakai dan tidak akan diterbitkan ulang.')) return;
    const reason = prompt('Alasan pembatalan (boleh dikosongkan):');
    if (reason === null || !supabase) return;
    try {
      const upd = await cancelOutgoing(l.id, reason.trim());
      setOutgoing((v) => v.map((x) => (x.id === l.id ? upd : x)));
      setNotice('Surat dibatalkan. Nomor urut ' + seqLabel(l) + ' tetap terpakai.');
    } catch (e) {
      setNotice('Gagal membatalkan surat: ' + errMsg(e));
    }
  }

  async function attachFile(l: OutgoingLetter, file: File) {
    if (!supabase) return;
    const r = await uploadOutgoingFile(l, file);
    if (r.error || !r.letter) {
      setNotice('Gagal mengunggah PDF: ' + (r.error || 'tidak diketahui'));
      return;
    }
    setOutgoing((v) => v.map((x) => (x.id === l.id ? r.letter! : x)));
    setNotice('File PDF berhasil diunggah.');
  }

  async function openPdf(l: OutgoingLetter) {
    if (!l.file_path || !supabase) return;
    try {
      const url = await openOutgoingFile(l.file_path);
      window.open(url, '_blank', 'noopener');
    } catch (e) {
      setNotice('Gagal membuka file: ' + errMsg(e));
    }
  }

  function exportExcel() {
    const x = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const head = ['No. Urut', 'Nomor Naskah', 'Tanggal Surat', 'Perihal', 'Tujuan', 'Pengelola', 'Status'];
    const body = outFiltered.map((l) => [seqLabel(l), l.letter_no, l.letter_date, l.subject, l.destination, managerName(l.manager_id), l.status]);
    const html = '<html><head><meta charset="utf-8"></head><body><table border="1"><tr>' + head.map((h) => '<th>' + h + '</th>').join('') + '</tr>' + body.map((r) => '<tr>' + r.map((c) => '<td style="mso-number-format:\\@">' + x(c) + '</td>').join('') + '</tr>').join('') + '</table></body></html>';
    const url = URL.createObjectURL(new Blob(['\ufeff' + html], { type: 'application/vnd.ms-excel;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'surat-keluar-' + oqYear + '.xls';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const head = (label: string, key: string) => (
    <th>
      <button
        type="button"
        onClick={() => setSort((cur) => (cur.key === key ? { key, dir: cur.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }))}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, border: 0, background: 'transparent', font: 'inherit', fontWeight: 700, color: 'inherit', padding: 0, cursor: 'pointer' }}
      >
        {label}
        {sort.key === key ? (sort.dir === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />) : <ArrowUpDown size={13} opacity={0.55} />}
      </button>
    </th>
  );

  return (
    <AppShell
      pageKey="outgoing"
      title="Daftar Surat Keluar"
      crumb="Surat Keluar"
      notice={notice}
      onClearNotice={() => setNotice('')}
    >
      {() => (
        <>
          <div className="panel listing">
            <div className="panel-head">
              <div>
                <h3>Seluruh Surat Keluar</h3>
                <p>{outFiltered.length} data ditemukan</p>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <button className="secondary" onClick={() => window.print()}><Printer size={17} /> Cetak Laporan PDF</button>
                <button className="secondary" onClick={exportExcel}><ArrowDownToLine size={17} /> Ekspor Excel</button>
                <button className="primary" onClick={() => { setBForm({ letter_date: localISO(new Date()), classification_code: '', doc_type: 'KH', manager_id: '', destination: '', subjectsText: '' }); setBModal(true); }}>
                  <FilePlus2 size={17} /> Register Massal
                </button>
                <button className="primary" onClick={() => { setOForm(emptyOutgoing()); setOFile(null); setOModal(true); }}>
                  <Plus size={17} /> Catat Surat Keluar
                </button>
              </div>
            </div>

            <div className="toolbar" style={{ flexWrap: 'wrap' }}>
              <div className="search">
                <Search size={17} />
                <input placeholder="Cari nomor naskah, perihal, atau tujuan..." value={oQuery} onChange={(e) => setOQuery(e.target.value)} />
              </div>
              <div className="selectwrap">
                <CalendarDays size={16} />
                <select value={oqYear} disabled={hasRange} onChange={(e) => setOqYear(Number(e.target.value))}>
                  {years.map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
                <ChevronDown size={15} />
              </div>
              <div className="selectwrap">
                <select value={oqMonth} disabled={hasRange} onChange={(e) => setOqMonth(e.target.value)}>
                  <option value="">Semua bulan</option>
                  {MONTH_OPTS.map(([v, lbl]) => <option key={v} value={v}>{lbl}</option>)}
                </select>
                <ChevronDown size={15} />
              </div>
              <div className="selectwrap">
                <ListFilter size={16} />
                <select value={oqManager} onChange={(e) => setOqManager(e.target.value)}>
                  <option value="">Semua pengelola</option>
                  {managers.map((m) => <option key={m.id} value={String(m.id)}>{m.name}</option>)}
                </select>
                <ChevronDown size={15} />
              </div>
              <div className="selectwrap">
                <select value={oqStatus} onChange={(e) => setOqStatus(e.target.value)}>
                  <option>Semua status</option>
                  <option>Terbit</option>
                  <option>Dibatalkan</option>
                </select>
                <ChevronDown size={15} />
              </div>
              <span className="rangefields" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <input type="date" value={oqFrom} max={oqTo || undefined} onChange={(e) => setOqFrom(e.target.value)} />
                <span style={{ fontSize: '12px', color: '#64748b' }}>s/d</span>
                <input type="date" value={oqTo} min={oqFrom || undefined} onChange={(e) => setOqTo(e.target.value)} />
                {hasRange && (
                  <button type="button" className="iconbtn" onClick={() => { setOqFrom(''); setOqTo(''); }}>
                    <X size={14} />
                  </button>
                )}
              </span>
            </div>

            <div className="tablewrap outgoing-tablewrap">
              <table>
                <thead>
                  <tr>
                    {head('Nomor Naskah', 'letter_no')}
                    {head('Tanggal Surat', 'letter_date')}
                    {head('Perihal', 'subject')}
                    {head('Tujuan', 'destination')}
                    {head('Pengelola', 'manager_id')}
                    {head('Status', 'status')}
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedRows.length === 0 ? (
                    <tr><td colSpan={7} className="empty">Belum ada data surat keluar yang sesuai.</td></tr>
                  ) : sortedRows.map((l) => (
                    <tr key={l.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <b>{l.letter_no}</b>
                          <button
                            type="button"
                            className="iconbtn"
                            title="Salin nomor surat"
                            onClick={async () => {
                              const ok = await copyLetterNumber(l.letter_no);
                              setCopiedId(ok ? l.id : '');
                              if (ok) setTimeout(() => setCopiedId((c) => (c === l.id ? '' : c)), 1800);
                            }}
                            style={{ padding: 4 }}
                          >
                            {copiedId === l.id ? 'Tersalin' : <Copy size={14} />}
                          </button>
                        </div>
                        <small className="subline">No. urut {seqLabel(l)}{l.is_insertion ? ' · sisipan' : ''}</small>
                      </td>
                      <td>{fmt(l.letter_date)}</td>
                      <td className="subject">{l.subject}</td>
                      <td className="sender">{l.destination}</td>
                      <td className="sender">{managerName(l.manager_id)}</td>
                      <td>
                        <span className={'status ' + (l.status === 'Terbit' ? 'done' : 'cancelled')}>{l.status}</span>
                        {l.cancel_reason && <small className="subline">{l.cancel_reason}</small>}
                      </td>
                      <td>
                        <div className="actions">
                          {l.file_path && <button title="Buka file PDF" onClick={() => openPdf(l)}><FileText size={16} /></button>}
                          {!l.file_path && l.status === 'Terbit' && (
                            <label title="Unggah file PDF" className="iconbtn filelabel">
                              <Plus size={16} />
                              <input type="file" accept="application/pdf" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) attachFile(l, f); e.target.value = ''; }} />
                            </label>
                          )}
                          {l.status === 'Terbit' && (
                            <button title="Edit surat" onClick={() => { setEOutTarget(l); setEOutForm({ manager_id: String(l.manager_id), subject: l.subject, destination: l.destination }); setEOutModal(true); }}>
                              <Pencil size={16} />
                            </button>
                          )}
                          {l.status === 'Terbit' && (
                            <button className="danger" title="Batalkan surat" onClick={() => cancelLetter(l)}><Ban size={16} /></button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p style={{ fontSize: '11px', color: '#8997a8', margin: '14px 0 0' }}>
              Surat salah input tidak dihapus, melainkan dibatalkan. Nomornya tetap terpakai dan tidak diterbitkan ulang.
            </p>
          </div>

          <div className="printarea archive-report-print">
            <div className="printhead">
              <img className="print-logo" src="/logo-ponorogo.png" alt="Logo Kabupaten Ponorogo" />
              <div className="printhead-text">
                <b>PEMERINTAH KABUPATEN PONOROGO</b>
                <strong>KECAMATAN SAMPUNG</strong>
                <div>Jalan Sampung Raya Nomor 51, Sampung, Ponorogo, Jawa Timur 63454</div>
                <div>Telepon (0352) 7129052; Faksimile (0352) 7129052</div>
                <div>Laman sampung.ponorogo.go.id; Pos-el sampung@ponorogo.go.id</div>
              </div>
            </div>
            <h2 style={{ textAlign: 'center', margin: '18px 0 4px' }}>LAPORAN REGISTER SURAT KELUAR</h2>
            <p style={{ textAlign: 'center', margin: '0 0 16px' }}>Tahun {oqYear} · {oqManager ? managerName(Number(oqManager)) : 'Semua pengelola'}</p>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10pt' }}>
              <thead>
                <tr>
                  {['No.', 'Nomor Naskah', 'Tanggal Surat', 'Perihal', 'Tujuan', 'Pengelola', 'Status'].map((h) => (
                    <th key={h} style={{ border: '1px solid #333', padding: '6px', textAlign: 'center' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {outFiltered.map((l) => (
                  <tr key={l.id}>
                    <td style={{ border: '1px solid #333', padding: '6px', textAlign: 'center' }}>{seqLabel(l)}</td>
                    <td style={{ border: '1px solid #333', padding: '6px' }}><b>{l.letter_no}</b></td>
                    <td style={{ border: '1px solid #333', padding: '6px' }}>{fmt(l.letter_date)}</td>
                    <td style={{ border: '1px solid #333', padding: '6px' }}>{l.subject}</td>
                    <td style={{ border: '1px solid #333', padding: '6px' }}>{l.destination}</td>
                    <td style={{ border: '1px solid #333', padding: '6px' }}>{managerName(l.manager_id)}</td>
                    <td style={{ border: '1px solid #333', padding: '6px' }}>{l.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {oModal && (
            <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget && !oSaving) setOModal(false); }}>
              <div className="modal">
                <div className="modalhead">
                  <div><h3>Catat Surat Keluar</h3><p>Nomor naskah diberikan otomatis saat disimpan.</p></div>
                  <button className="iconbtn" onClick={() => setOModal(false)}><X /></button>
                </div>
                <div className="formgrid">
                  <label className="field wide autono">
                    <span>Nomor Naskah (Otomatis)</span>
                    <input readOnly value={oForm.insertion ? buildLetterNo(oForm.classification_code.trim() || '…', oForm.doc_type, oParentOk ? oParent : '…', oYear, oParentOk ? oSub : null) : buildLetterNo(oForm.classification_code.trim() || '…', oForm.doc_type, oSeq, oYear)} />
                  </label>
                  <label className="field wide check">
                    <input type="checkbox" checked={oForm.insertion} onChange={(e) => setOForm({ ...oForm, insertion: e.target.checked, parent_no: '' })} />
                    <span>Surat sisipan (contoh 100.1)</span>
                  </label>
                  {oForm.insertion && (
                    <Field label="Sisipkan setelah nomor urut *" wide>
                      <input type="number" min={1} value={oForm.parent_no} onChange={(e) => setOForm({ ...oForm, parent_no: e.target.value })} />
                    </Field>
                  )}
                  <div className="field wide">
                    <span>Kode Klasifikasi *</span>
                    <ClassificationPicker value={oForm.classification_code} items={classItems} loadError={classError} onChange={(code) => setOForm((f) => ({ ...f, classification_code: code }))} />
                  </div>
                  <Field label="Tanggal Surat *"><input type="date" value={oForm.letter_date} onChange={(e) => setOForm({ ...oForm, letter_date: e.target.value })} /></Field>
                  <Field label="Jenis Naskah *">
                    <select value={oForm.doc_type} onChange={(e) => setOForm({ ...oForm, doc_type: e.target.value as DocType })}>
                      {DOC_TYPES.map((d) => <option key={d.code} value={d.code}>{d.code} – {d.label}</option>)}
                    </select>
                  </Field>
                  <Field label="Pengelola / Seksi *" wide>
                    <select value={oForm.manager_id} onChange={(e) => setOForm({ ...oForm, manager_id: e.target.value })}>
                      <option value="" disabled>Pilih pengelola / seksi</option>
                      {managers.map((m) => <option key={m.id} value={String(m.id)}>{m.name}</option>)}
                    </select>
                  </Field>
                  <Field label="Perihal *" wide><textarea rows={3} value={oForm.subject} onChange={(e) => setOForm({ ...oForm, subject: e.target.value })} /></Field>
                  <Field label="Tujuan Surat *" wide><input value={oForm.destination} onChange={(e) => setOForm({ ...oForm, destination: e.target.value })} /></Field>
                  <Field label="Unggah File Surat (Opsional)" wide>
                    <input type="file" accept="application/pdf" onChange={(e) => setOFile(e.target.files?.[0] || null)} />
                  </Field>
                </div>
                <div className="modalfoot">
                  <button className="secondary" disabled={oSaving} onClick={() => setOModal(false)}>Batal</button>
                  <button className="primary" disabled={oSaving} onClick={saveOutgoing}><FilePlus2 size={17} /> {oSaving ? 'Menyimpan...' : 'Simpan Surat'}</button>
                </div>
              </div>
            </div>
          )}

          {bModal && (
            <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget && !bSaving) setBModal(false); }}>
              <div className="modal">
                <div className="modalhead">
                  <div><h3>Register Surat Keluar Massal</h3><p>Kode klasifikasi, jenis naskah, tujuan, dan pengelola sama; beda perihal saja.</p></div>
                  <button className="iconbtn" disabled={bSaving} onClick={() => setBModal(false)}><X /></button>
                </div>
                <div className="formgrid">
                  <div className="field wide">
                    <span>Kode Klasifikasi *</span>
                    <ClassificationPicker value={bForm.classification_code} items={classItems} loadError={classError} onChange={(code) => setBForm((f) => ({ ...f, classification_code: code }))} />
                  </div>
                  <Field label="Tanggal Surat *"><input type="date" value={bForm.letter_date} onChange={(e) => setBForm({ ...bForm, letter_date: e.target.value })} /></Field>
                  <Field label="Jenis Naskah *">
                    <select value={bForm.doc_type} onChange={(e) => setBForm({ ...bForm, doc_type: e.target.value as DocType })}>
                      {DOC_TYPES.map((d) => <option key={d.code} value={d.code}>{d.code} – {d.label}</option>)}
                    </select>
                  </Field>
                  <Field label="Pengelola / Seksi *" wide>
                    <select value={bForm.manager_id} onChange={(e) => setBForm({ ...bForm, manager_id: e.target.value })}>
                      <option value="" disabled>Pilih pengelola / seksi</option>
                      {managers.map((m) => <option key={m.id} value={String(m.id)}>{m.name}</option>)}
                    </select>
                  </Field>
                  <Field label="Tujuan Surat *" wide><input value={bForm.destination} onChange={(e) => setBForm({ ...bForm, destination: e.target.value })} /></Field>
                  <Field label={`Daftar Perihal * (1 baris = 1 surat · ${bSubjects.length} surat siap diregister)`} wide>
                    <textarea rows={7} value={bForm.subjectsText} onChange={(e) => setBForm({ ...bForm, subjectsText: e.target.value })} />
                  </Field>
                </div>
                <div className="modalfoot">
                  <button className="secondary" disabled={bSaving} onClick={() => setBModal(false)}>Batal</button>
                  <button className="primary" disabled={bSaving || bSubjects.length === 0} onClick={saveBulkOutgoing}>
                    <FilePlus2 size={17} /> {bSaving ? bProgress : `Register ${bSubjects.length} Surat`}
                  </button>
                </div>
              </div>
            </div>
          )}

          {eOutModal && eOutTarget && (
            <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget && !eOutSaving) setEOutModal(false); }}>
              <div className="modal">
                <div className="modalhead">
                  <div><h3>Edit Surat Keluar</h3><p>{eOutTarget.letter_no} · {fmt(eOutTarget.letter_date)}</p></div>
                  <button className="iconbtn" disabled={eOutSaving} onClick={() => setEOutModal(false)}><X /></button>
                </div>
                <div className="formgrid">
                  <Field label="Nomor Naskah (Terkunci)" wide><input readOnly value={eOutTarget.letter_no} /></Field>
                  <Field label="Pengelola / Seksi *" wide>
                    <select value={eOutForm.manager_id} onChange={(e) => setEOutForm({ ...eOutForm, manager_id: e.target.value })}>
                      {managers.map((m) => <option key={m.id} value={String(m.id)}>{m.name}</option>)}
                    </select>
                  </Field>
                  <Field label="Perihal *" wide><textarea rows={3} value={eOutForm.subject} onChange={(e) => setEOutForm({ ...eOutForm, subject: e.target.value })} /></Field>
                  <Field label="Tujuan Surat *" wide><input value={eOutForm.destination} onChange={(e) => setEOutForm({ ...eOutForm, destination: e.target.value })} /></Field>
                </div>
                <div className="modalfoot">
                  <button className="secondary" disabled={eOutSaving} onClick={() => setEOutModal(false)}>Batal</button>
                  <button className="primary" disabled={eOutSaving} onClick={saveEditOutgoing}><Pencil size={16} /> {eOutSaving ? 'Menyimpan...' : 'Simpan Perubahan'}</button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
