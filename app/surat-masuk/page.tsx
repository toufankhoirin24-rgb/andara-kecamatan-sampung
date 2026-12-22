'use client';
import { useEffect, useMemo, useState } from 'react';
import { supabase, hasSupabase } from '@/lib/supabase';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CalendarDays,
  ChevronDown,
  FilePlus2,
  FileText,
  ListFilter,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import {
  EMPLOYEE_LIST,
  ORIGIN_LIST,
  type Letter,
  emptyLetter,
  fmt,
  getDestinations,
  nextAgendaNo,
} from '../components/types';

const MONTH_OPTS = [
  ['01', 'Januari'], ['02', 'Februari'], ['03', 'Maret'], ['04', 'April'],
  ['05', 'Mei'], ['06', 'Juni'], ['07', 'Juli'], ['08', 'Agustus'],
  ['09', 'September'], ['10', 'Oktober'], ['11', 'November'], ['12', 'Desember'],
];

function Field({ label, children, wide = false }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <label className={'field' + (wide ? ' wide' : '')}>
      <span>{label}</span>
      {children}
    </label>
  );
}

function DispositionPrint({ letter: l }: { letter: Letter }) {
  const blankRows = ['', '', ''];
  return (
    <div className="printarea">
      <div className="printhead">
        <img className="print-logo" src="/logo-ponorogo.png" alt="Logo Kabupaten Ponorogo" />
        <div className="printhead-text">
          <b>PEMERINTAH KABUPATEN PONOROGO</b>
          <strong>KECAMATAN SAMPUNG</strong>
          <div>Jalan Sampung Raya Nomor 51, Sampung, Ponorogo, Jawa Timur 63454,</div>
          <div>Telepon (0352) 7129052; Faksimile (0352) 7129052,</div>
          <div>Laman sampung.ponorogo.go.id; Pos-el sampung@ponorogo.go.id</div>
        </div>
      </div>
      <h2>LEMBAR DISPOSISI</h2>
      <div className="disp-sheet">
        <div className="disp-top">
          <div className="disp-cell"><span>Surat dari</span><b>{l.sender}</b></div>
          <div className="disp-cell"><span>Diterima Tgl</span><b>{fmt(l.received_date)}</b></div>
          <div className="disp-cell"><span>No. Surat</span><b>{l.letter_no}</b></div>
          <div className="disp-cell"><span>No. Agenda</span><b>{l.agenda_no}</b></div>
          <div className="disp-cell"><span>Tgl. Surat</span><b>{fmt(l.letter_date)}</b></div>
          <div className="disp-cell"><span>Sifat</span><b></b></div>
          <div className="disp-cell subject-cell"><span>Perihal</span><b>{l.subject}</b></div>
          <div className="disp-cell priority-cell">
            <div><i></i><span>Penting</span></div>
            <div><i></i><span>Segera</span></div>
            <div><i></i><span>Sangat Segera</span></div>
          </div>
        </div>
        <div className="disp-options">
          <div className="disp-option-col">
            <div className="option-heading">Diteruskan Kepada Sdr:</div>
            {(getDestinations(l.destination).length ? getDestinations(l.destination) : blankRows).map((name, i) => (
              <div className="forward-row" key={i}><i></i><span>{name}</span></div>
            ))}
          </div>
          <div className="disp-option-col">
            <div className="option-heading">Dengan hormat harap:</div>
            {['Untuk Menjadi Pertimbangan', 'Tindak Lanjut', 'Cukupi', 'Wakili'].map((x) => (
              <div className="action-row" key={x}><i></i><span>{x}</span></div>
            ))}
          </div>
        </div>
        <div className="disp-notes"><span>Catatan</span><b>:</b><div></div></div>
      </div>
    </div>
  );
}

export default function SuratMasukPage() {
  const [letters, setLetters] = useState<Letter[]>([]);
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('Semua status');

  // Filter periode (Tahun, Bulan, Rentang Tanggal)
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [month, setMonth] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [modal, setModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyLetter);
  const [selected, setSelected] = useState<Letter | null>(null);
  const [selectedDestinations, setSelectedDestinations] = useState<string[]>([]);
  const [sort, setSort] = useState<{ key: string; dir: 'asc' | 'desc' }>({ key: 'received_date', dir: 'desc' });

  useEffect(() => {
    (async () => {
      if (supabase) {
        const { data, error } = await supabase
          .from('incoming_letters')
          .select('*')
          .order('received_date', { ascending: false });
        if (!error && data) setLetters(data as Letter[]);
        else setNotice('Tidak dapat memuat data: ' + error?.message);
      } else {
        try {
          const raw = localStorage.getItem('andara-letters');
          if (raw) setLetters(JSON.parse(raw));
        } catch {}
      }
    })();
  }, []);

  const hasRange = !!(dateFrom || dateTo);

  const years = useMemo(() => {
    const s = new Set<number>([new Date().getFullYear()]);
    letters.forEach((l) => {
      const y = Number((l.received_date || '').slice(0, 4));
      if (y) s.add(y);
    });
    return Array.from(s).sort((a, b) => b - a);
  }, [letters]);

  const filtered = useMemo(
    () =>
      letters.filter((l) => {
        const d = (l.received_date || '').slice(0, 10);
        const matchDate = hasRange
          ? (!dateFrom || d >= dateFrom) && (!dateTo || d <= dateTo)
          : Number(d.slice(0, 4)) === year && (!month || d.slice(5, 7) === month);

        return (
          matchDate &&
          (filter === 'Semua status' || l.status === filter) &&
          [l.agenda_no, l.letter_no, l.sender, l.subject].join(' ').toLowerCase().includes(query.toLowerCase())
        );
      }),
    [letters, year, month, dateFrom, dateTo, hasRange, filter, query]
  );

  const sortedRows = useMemo(
    () =>
      [...filtered].sort((a, b) => {
        const av = String((a as any)[sort.key] ?? '');
        const bv = String((b as any)[sort.key] ?? '');
        const cmp = av.localeCompare(bv, 'id', { numeric: true, sensitivity: 'base' });
        return sort.dir === 'asc' ? cmp : -cmp;
      }),
    [filtered, sort]
  );

  const periodLabel = (() => {
    if (hasRange) {
      if (dateFrom && dateTo) return `${fmt(dateFrom)} – ${fmt(dateTo)}`;
      if (dateFrom) return `Sejak ${fmt(dateFrom)}`;
      return `Sampai ${fmt(dateTo)}`;
    }
    const mName = MONTH_OPTS.find(([v]) => v === month)?.[1];
    return mName ? `${mName} ${year}` : `Tahun ${year}`;
  })();

  const changeSort = (key: string) =>
    setSort((cur) => (cur.key === key ? { key, dir: cur.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));

  const head = (label: string, key: string) => (
    <th>
      <button
        type="button"
        onClick={() => changeSort(key)}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 5,
          border: 0,
          background: 'transparent',
          font: 'inherit',
          fontWeight: 700,
          color: 'inherit',
          padding: 0,
          cursor: 'pointer',
        }}
      >
        {label}
        {sort.key === key ? (sort.dir === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />) : <ArrowUpDown size={13} opacity={0.55} />}
      </button>
    </th>
  );

  function openEdit(l: Letter) {
    setForm({
      agenda_no: l.agenda_no,
      received_date: l.received_date,
      letter_no: l.letter_no,
      letter_date: l.letter_date || '',
      sender: l.sender,
      subject: l.subject,
      attachment: l.attachment || '',
    });
    setEditingId(l.id);
    setModal(true);
  }

  function closeModal() {
    setModal(false);
    if (editingId) {
      setEditingId(null);
      setForm({ ...emptyLetter, agenda_no: '' });
    }
  }

  async function save() {
    if (!form.sender || !form.subject || !form.letter_no) {
      setNotice('Lengkapi nomor surat, asal surat, dan perihal.');
      return;
    }

    if (editingId) {
      const patch = {
        received_date: form.received_date,
        letter_no: form.letter_no,
        letter_date: form.letter_date,
        sender: form.sender,
        subject: form.subject,
        attachment: form.attachment,
      };
      let agendaNo = form.agenda_no;
      if (supabase) {
        const { data, error } = await supabase.from('incoming_letters').update(patch).eq('id', editingId).select().single();
        if (error) {
          setNotice('Gagal memperbarui surat: ' + error.message);
          return;
        }
        agendaNo = (data as Letter).agenda_no ?? form.agenda_no;
      }
      const next = letters.map((x) => (x.id === editingId ? { ...x, ...patch, agenda_no: agendaNo } : x));
      setLetters(next);
      if (!hasSupabase) localStorage.setItem('andara-letters', JSON.stringify(next));
      setModal(false);
      setEditingId(null);
      setForm({ ...emptyLetter, agenda_no: '' });
      setNotice(agendaNo !== form.agenda_no ? 'Data surat diperbarui. Nomor agenda baru: ' + agendaNo + '.' : 'Data surat berhasil diperbarui.');
      return;
    }

    const item: Letter = {
      ...form,
      agenda_no: nextAgendaNo(form.received_date, letters),
      id: crypto.randomUUID(),
      status: 'Belum didisposisi',
    };
    let saved: Letter = item;
    if (supabase) {
      const { data, error } = await supabase.from('incoming_letters').insert(item).select().single();
      if (error) {
        setNotice('Gagal menyimpan ke Supabase: ' + error.message);
        return;
      }
      saved = data as Letter;
    }
    const next = [saved, ...letters];
    setLetters(next);
    if (!hasSupabase) localStorage.setItem('andara-letters', JSON.stringify(next));
    setModal(false);
    setForm({ ...emptyLetter, agenda_no: '' });
    setNotice('Surat masuk berhasil ditambahkan dengan nomor agenda ' + saved.agenda_no + '.');
  }

  async function remove(id: string) {
    if (!confirm('Hapus data surat ini?')) return;
    if (supabase) {
      const { error } = await supabase.from('incoming_letters').delete().eq('id', id);
      if (error) {
        setNotice(error.message);
        return;
      }
    }
    const next = letters.filter((x) => x.id !== id);
    setLetters(next);
    if (!hasSupabase) localStorage.setItem('andara-letters', JSON.stringify(next));
  }

  async function updateDisposition() {
    if (!selected) return;
    const destination = JSON.stringify(selectedDestinations);
    const updated = { ...selected, destination, status: 'Sudah didisposisi' as const };
    if (supabase) {
      const { error } = await supabase
        .from('incoming_letters')
        .update({ status: updated.status, instruction: selected.instruction, destination, note: selected.note })
        .eq('id', selected.id);
      if (error) {
        setNotice(error.message);
        return;
      }
    }
    const next = letters.map((x) => (x.id === selected.id ? updated : x));
    setLetters(next);
    if (!hasSupabase) localStorage.setItem('andara-letters', JSON.stringify(next));
    setSelected(null);
    setNotice('Data disposisi diperbarui.');
  }

  return (
    <AppShell
      pageKey="letters"
      title="Daftar Surat Masuk"
      crumb="Surat Masuk"
      notice={notice}
      onClearNotice={() => setNotice('')}
    >
      {() => (
        <>
          <div className="panel listing">
            <div className="panel-head">
              <div>
                <h3>Seluruh Surat Masuk</h3>
                <p>{filtered.length} data ditemukan</p>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <button className="secondary" onClick={() => window.print()}>
                  <Printer size={17} /> Cetak Laporan PDF
                </button>
                <button className="primary" onClick={() => setModal(true)}>
                  <Plus size={17} /> Catat Surat
                </button>
              </div>
            </div>

            <div className="toolbar" style={{ flexWrap: 'wrap' }}>
              <div className="search">
                <Search size={17} />
                <input
                  placeholder="Cari nomor, asal surat, atau perihal..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <div className="selectwrap">
                <CalendarDays size={16} />
                <select value={year} disabled={hasRange} onChange={(e) => setYear(Number(e.target.value))}>
                  {years.map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
                <ChevronDown size={15} />
              </div>
              <div className="selectwrap">
                <select value={month} disabled={hasRange} onChange={(e) => setMonth(e.target.value)}>
                  <option value="">Semua bulan</option>
                  {MONTH_OPTS.map(([v, lbl]) => <option key={v} value={v}>{lbl}</option>)}
                </select>
                <ChevronDown size={15} />
              </div>
              <div className="selectwrap">
                <ListFilter size={16} />
                <select value={filter} onChange={(e) => setFilter(e.target.value)}>
                  <option>Semua status</option>
                  <option>Belum didisposisi</option>
                  <option>Sudah didisposisi</option>
                </select>
                <ChevronDown size={15} />
              </div>
              <span className="rangefields" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <input type="date" value={dateFrom} max={dateTo || undefined} onChange={(e) => setDateFrom(e.target.value)} aria-label="Dari tanggal" />
                <span style={{ fontSize: '12px', color: '#64748b' }}>s/d</span>
                <input type="date" value={dateTo} min={dateFrom || undefined} onChange={(e) => setDateTo(e.target.value)} aria-label="Sampai tanggal" />
                {hasRange && (
                  <button type="button" className="iconbtn" title="Hapus rentang tanggal" onClick={() => { setDateFrom(''); setDateTo(''); }}>
                    <X size={14} />
                  </button>
                )}
              </span>
            </div>

            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    {head('No. Agenda', 'agenda_no')}
                    {head('Tanggal Terima', 'received_date')}
                    {head('Asal Surat', 'sender')}
                    {head('Perihal', 'subject')}
                    {head('Status', 'status')}
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedRows.length === 0 ? (
                    <tr><td colSpan={6} className="empty">Belum ada data surat yang sesuai.</td></tr>
                  ) : sortedRows.map((l) => (
                    <tr key={l.id}>
                      <td><b>{l.agenda_no}</b><small className="subline">{l.letter_no}</small></td>
                      <td>{fmt(l.received_date)}</td>
                      <td className="sender">{l.sender}</td>
                      <td className="subject">{l.subject}</td>
                      <td><span className={'status ' + (l.status === 'Sudah didisposisi' ? 'done' : 'pending')}>{l.status}</span></td>
                      <td>
                        <div className="actions">
                          <button title="Detail / disposisi" onClick={() => { setSelected(l); setSelectedDestinations(getDestinations(l.destination)); }}>
                            <FileText size={16} />
                          </button>
                          <button title="Edit surat" onClick={() => openEdit(l)}>
                            <Pencil size={16} />
                          </button>
                          <button title="Hapus" onClick={() => remove(l.id)}>
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Tampilan cetak Laporan PDF Surat Masuk (hanya muncul saat modal tidak terbuka) */}
          {!selected && !modal && (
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
              <h2 style={{ textAlign: 'center', margin: '18px 0 4px' }}>LAPORAN SURAT MASUK</h2>
              <p style={{ textAlign: 'center', margin: '0 0 16px' }}>
                Kecamatan Sampung · Periode: {periodLabel}{filter !== 'Semua status' ? ` · ${filter}` : ''}
              </p>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10pt' }}>
                <thead>
                  <tr>
                    {['No.', 'No. Agenda / No. Surat', 'Tanggal Terima', 'Asal Surat', 'Perihal', 'Status'].map((h) => (
                      <th key={h} style={{ border: '1px solid #333', padding: '6px', textAlign: 'center' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sortedRows.length === 0 ? (
                    <tr><td colSpan={6} style={{ border: '1px solid #333', padding: '8px', textAlign: 'center' }}>Belum ada data surat masuk.</td></tr>
                  ) : sortedRows.map((l, i) => (
                    <tr key={l.id}>
                      <td style={{ border: '1px solid #333', padding: '6px', textAlign: 'center' }}>{i + 1}</td>
                      <td style={{ border: '1px solid #333', padding: '6px' }}><b>{l.agenda_no}</b><br />{l.letter_no}</td>
                      <td style={{ border: '1px solid #333', padding: '6px' }}>{fmt(l.received_date)}</td>
                      <td style={{ border: '1px solid #333', padding: '6px' }}>{l.sender}</td>
                      <td style={{ border: '1px solid #333', padding: '6px' }}>{l.subject}</td>
                      <td style={{ border: '1px solid #333', padding: '6px', textAlign: 'center' }}>{l.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p style={{ textAlign: 'right', marginTop: '18px' }}>
                Sampung, {new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })}
              </p>
            </div>
          )}

          {modal && (
            <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) closeModal(); }}>
              <div className="modal">
                <div className="modalhead">
                  <div>
                    <h3>{editingId ? 'Edit Surat Masuk' : 'Catat Surat Masuk'}</h3>
                    <p>{editingId ? 'Perbarui informasi surat. Data disposisi tidak berubah.' : 'Masukkan informasi surat sesuai dokumen yang diterima.'}</p>
                  </div>
                  <button className="iconbtn" onClick={closeModal}><X /></button>
                </div>
                <div className="formgrid">
                  <Field label={editingId ? 'Nomor Agenda' : 'Nomor Agenda (Otomatis)'}>
                    <input value={editingId ? form.agenda_no : (hasSupabase ? '' : nextAgendaNo(form.received_date, letters))} readOnly placeholder="Diberikan otomatis saat disimpan" />
                  </Field>
                  <Field label="Tanggal Diterima"><input type="date" value={form.received_date} onChange={(e) => setForm({ ...form, received_date: e.target.value })} /></Field>
                  <Field label="Nomor Surat *"><input value={form.letter_no} onChange={(e) => setForm({ ...form, letter_no: e.target.value })} /></Field>
                  <Field label="Tanggal Surat"><input type="date" value={form.letter_date} onChange={(e) => setForm({ ...form, letter_date: e.target.value })} /></Field>
                  <Field label="Asal Surat / Pengirim *" wide>
                    <select
                      value={ORIGIN_LIST.includes(form.sender) ? form.sender : '__manual__'}
                      onChange={(e) => setForm({ ...form, sender: e.target.value === '__manual__' ? '' : e.target.value })}
                      style={{ width: '100%' }}
                    >
                      <option value="" disabled>Pilih asal surat / instansi</option>
                      {ORIGIN_LIST.map((origin) => <option key={origin} value={origin}>{origin}</option>)}
                      <option value="__manual__">Lainnya (input manual)</option>
                    </select>
                    {!ORIGIN_LIST.includes(form.sender) && (
                      <input value={form.sender} onChange={(e) => setForm({ ...form, sender: e.target.value })} placeholder="Ketik nama asal surat / instansi" style={{ width: '100%', marginTop: '8px' }} />
                    )}
                  </Field>
                  <Field label="Perihal Surat *" wide><textarea rows={3} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></Field>
                  <Field label="Keterangan Lampiran" wide><input value={form.attachment} onChange={(e) => setForm({ ...form, attachment: e.target.value })} /></Field>
                </div>
                <div className="modalfoot">
                  <button className="secondary" onClick={closeModal}>Batal</button>
                  <button className="primary" onClick={save}><FilePlus2 size={17} /> {editingId ? 'Simpan Perubahan' : 'Simpan Surat'}</button>
                </div>
              </div>
            </div>
          )}

          {selected && (
            <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null); }}>
              <div className="modal detailmodal">
                <div className="modalhead">
                  <div>
                    <div className="eyebrow">DETAIL SURAT MASUK</div>
                    <h3>{selected.agenda_no}</h3>
                    <p>{selected.subject}</p>
                  </div>
                  <button className="iconbtn" onClick={() => setSelected(null)}><X /></button>
                </div>
                <div className="detailgrid">
                  <div><small>Nomor Surat</small><b>{selected.letter_no}</b></div>
                  <div><small>Tanggal Surat</small><b>{fmt(selected.letter_date)}</b></div>
                  <div><small>Tanggal Diterima</small><b>{fmt(selected.received_date)}</b></div>
                  <div><small>Asal Surat</small><b>{selected.sender}</b></div>
                </div>
                <div className="dispositionform">
                  <h4>Data Disposisi Camat</h4>
                  <Field label="Instruksi / Petunjuk"><textarea rows={3} value={selected.instruction || ''} onChange={(e) => setSelected({ ...selected, instruction: e.target.value })} /></Field>
                  <Field label="Diteruskan Kepada (Pilih satu atau lebih pegawai)" wide>
                    <div className="employee-picker" style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: '10px 18px', marginTop: '8px' }}>
                      {EMPLOYEE_LIST.map((name) => (
                        <label key={name} className="employee-choice" style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: '8px', minWidth: 0, cursor: 'pointer', lineHeight: 1.4 }}>
                          <input
                            type="checkbox"
                            style={{ width: '16px', height: '16px', minWidth: '16px', margin: 0, flex: '0 0 16px' }}
                            checked={selectedDestinations.includes(name)}
                            onChange={(e) => setSelectedDestinations((cur) => (e.target.checked ? [...cur, name] : cur.filter((i) => i !== name)))}
                          />
                          <span style={{ display: 'block', textAlign: 'left', flex: 1 }}>{name}</span>
                        </label>
                      ))}
                    </div>
                    <small>{selectedDestinations.length} pegawai dipilih</small>
                  </Field>
                  <Field label="Catatan"><textarea rows={2} value={selected.note || ''} onChange={(e) => setSelected({ ...selected, note: e.target.value })} /></Field>
                </div>
                <div className="modalfoot">
                  <button className="secondary" onClick={() => window.print()}><Printer size={17} /> Cetak Lembar</button>
                  <button className="primary" onClick={updateDisposition}>Simpan Disposisi</button>
                </div>
                <DispositionPrint letter={selected} />
              </div>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
