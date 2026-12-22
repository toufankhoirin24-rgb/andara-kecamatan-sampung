'use client';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { CalendarDays, FileText, Printer, Search, Trash2, X } from 'lucide-react';
import AppShell from '../components/AppShell';
import { type AgendaForm, type AgendaRecord, EMPLOYEE_LIST, type Letter, emptyAgenda, errMsg, fmt, getDestinations } from '../components/types';

function Field({ label, children, wide = false }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <label className={'field' + (wide ? ' wide' : '')}>
      <span>{label}</span>
      {children}
    </label>
  );
}

export default function ArsipDisposisiPage() {
  const [letters, setLetters] = useState<Letter[]>([]);
  const [agendaByLetter, setAgendaByLetter] = useState<Record<string, AgendaRecord>>({});
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Letter | null>(null);
  const [selectedDestinations, setSelectedDestinations] = useState<string[]>([]);
  const [agendaModal, setAgendaModal] = useState(false);
  const [agendaLetter, setAgendaLetter] = useState<Letter | null>(null);
  const [agendaForm, setAgendaForm] = useState<AgendaForm>(emptyAgenda);
  const [agendaSaving, setAgendaSaving] = useState(false);

  useEffect(() => {
    (async () => {
      if (supabase) {
        const [{ data: lData, error: lErr }, { data: aData, error: aErr }] = await Promise.all([
          supabase.from('incoming_letters').select('*').eq('status', 'Sudah didisposisi').order('received_date', { ascending: false }),
          supabase.from('agenda_undangan').select('*'),
        ]);
        if (lErr) setNotice('Tidak dapat memuat data: ' + lErr.message);
        else if (lData) setLetters(lData as Letter[]);
        if (!aErr && aData) {
          const mapped: Record<string, AgendaRecord> = {};
          aData.forEach((item: any) => { mapped[item.letter_id] = item as AgendaRecord; });
          setAgendaByLetter(mapped);
        }
      }
    })();
  }, []);

  const rows = useMemo(
    () =>
      letters.filter((l) =>
        [l.agenda_no, l.letter_no, l.sender, l.subject, ...getDestinations(l.destination)]
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase())
      ),
    [letters, query]
  );

  function openAgenda(letter: Letter) {
    const existing = agendaByLetter[letter.id];
    setAgendaLetter(letter);
    setAgendaForm(
      existing
        ? {
            nama_kegiatan: existing.nama_kegiatan,
            tanggal_kegiatan: existing.tanggal_kegiatan,
            waktu_kegiatan: (existing.waktu_kegiatan || '08:00').slice(0, 5),
            tempat_kegiatan: existing.tempat_kegiatan,
            keterangan: existing.keterangan || '',
            pengingat_aktif: existing.pengingat_aktif,
            status: existing.status,
          }
        : { ...emptyAgenda, tanggal_kegiatan: letter.letter_date || letter.received_date || '' }
    );
    setAgendaModal(true);
  }

  async function saveAgenda() {
    if (!agendaLetter || !supabase) return;
    if (!agendaForm.nama_kegiatan.trim() || !agendaForm.tanggal_kegiatan || !agendaForm.waktu_kegiatan || !agendaForm.tempat_kegiatan.trim()) {
      setNotice('Lengkapi nama, tanggal, waktu, dan tempat kegiatan.');
      return;
    }
    const recipients = getDestinations(agendaLetter.destination);
    if (!recipients.length) {
      setNotice('Surat ini belum memiliki penerima disposisi.');
      return;
    }
    setAgendaSaving(true);
    try {
      const payload = {
        letter_id: agendaLetter.id,
        nama_kegiatan: agendaForm.nama_kegiatan.trim(),
        tanggal_kegiatan: agendaForm.tanggal_kegiatan,
        waktu_kegiatan: agendaForm.waktu_kegiatan,
        tempat_kegiatan: agendaForm.tempat_kegiatan.trim(),
        keterangan: agendaForm.keterangan.trim() || null,
        pengingat_aktif: agendaForm.pengingat_aktif,
        status: agendaForm.status,
        updated_at: new Date().toISOString(),
      };
      const { data: agenda, error: agendaError } = await supabase.from('agenda_undangan').upsert(payload, { onConflict: 'letter_id' }).select('*').single();
      if (agendaError) throw agendaError;
      const { data: phoneRows, error: phoneError } = await supabase.from('pegawai_whatsapp').select('nama_pegawai,nomor_whatsapp,aktif').in('nama_pegawai', recipients);
      if (phoneError) throw phoneError;
      const phoneMap = new Map<string, string | null>((phoneRows || []).map((r: any) => [r.nama_pegawai, r.aktif ? r.nomor_whatsapp : null]));
      await supabase.from('agenda_penerima').delete().eq('agenda_id', agenda.id);
      await supabase.from('agenda_penerima').insert(recipients.map((nama) => ({ agenda_id: agenda.id, nama_pegawai: nama, nomor_whatsapp: phoneMap.get(nama) || null })));
      setAgendaByLetter((v) => ({ ...v, [agendaLetter.id]: agenda as AgendaRecord }));
      const missing = recipients.filter((nama) => !phoneMap.get(nama));
      setAgendaModal(false);
      setNotice(missing.length ? `Agenda tersimpan. ${missing.length} penerima belum memiliki nomor WhatsApp aktif: ${missing.join(', ')}.` : 'Agenda berhasil disimpan.');
    } catch (e) {
      setNotice('Gagal menyimpan agenda: ' + errMsg(e));
    } finally {
      setAgendaSaving(false);
    }
  }

  async function updateDisposition() {
    if (!selected || !supabase) return;
    const destination = JSON.stringify(selectedDestinations);
    const { error } = await supabase
      .from('incoming_letters')
      .update({ instruction: selected.instruction, destination, note: selected.note })
      .eq('id', selected.id);
    if (error) {
      setNotice(error.message);
      return;
    }
    setLetters((v) => v.map((x) => (x.id === selected.id ? { ...x, instruction: selected.instruction, destination, note: selected.note } : x)));
    setSelected(null);
    setNotice('Data disposisi diperbarui.');
  }

  async function remove(id: string) {
    if (!confirm('Hapus data surat ini?') || !supabase) return;
    const { error } = await supabase.from('incoming_letters').delete().eq('id', id);
    if (error) {
      setNotice(error.message);
      return;
    }
    setLetters((v) => v.filter((x) => x.id !== id));
  }

  return (
    <AppShell
      pageKey="archive"
      title="Arsip Disposisi"
      crumb="Arsip Disposisi"
      notice={notice}
      onClearNotice={() => setNotice('')}
    >
      {() => (
        <>
          <div className="panel listing">
            <div className="panel-head">
              <div>
                <h3>Surat yang Telah Didisposisi</h3>
                <p>{rows.length} data ditemukan</p>
              </div>
              <button className="secondary" onClick={() => window.print()}>
                <Printer size={17} /> Cetak Laporan PDF
              </button>
            </div>

            <div className="toolbar">
              <div className="search">
                <Search size={17} />
                <input placeholder="Cari nomor, asal surat, perihal, atau tujuan..." value={query} onChange={(e) => setQuery(e.target.value)} />
              </div>
            </div>

            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>No. Agenda</th>
                    <th>Tanggal Terima</th>
                    <th>Asal Surat</th>
                    <th>Perihal</th>
                    <th>Diteruskan Kepada</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr><td colSpan={6} className="empty">Belum ada arsip disposisi.</td></tr>
                  ) : rows.map((l) => (
                    <tr key={l.id}>
                      <td><b>{l.agenda_no}</b><small className="subline">{l.letter_no}</small></td>
                      <td>{fmt(l.received_date)}</td>
                      <td className="sender">{l.sender}</td>
                      <td className="subject">{l.subject}</td>
                      <td className="destination-cell">
                        {getDestinations(l.destination).length ? getDestinations(l.destination).map((name, i) => <div key={i}>{name}</div>) : '-'}
                      </td>
                      <td>
                        <div className="actions">
                          <button title="Detail / disposisi" onClick={() => { setSelected(l); setSelectedDestinations(getDestinations(l.destination)); }}>
                            <FileText size={16} />
                          </button>
                          <button title={agendaByLetter[l.id] ? 'Lihat / Edit Agenda' : 'Tambah Agenda'} onClick={() => openAgenda(l)}>
                            <CalendarDays size={16} />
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
            <h2 style={{ textAlign: 'center', margin: '18px 0 4px' }}>LAPORAN ARSIP DISPOSISI SURAT MASUK</h2>
            <p style={{ textAlign: 'center', margin: '0 0 16px' }}>Kecamatan Sampung Kabupaten Ponorogo</p>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10pt' }}>
              <thead>
                <tr>
                  {['No.', 'No. Agenda / No. Surat', 'Tanggal Terima', 'Asal Surat', 'Perihal', 'Diteruskan Kepada'].map((h) => (
                    <th key={h} style={{ border: '1px solid #333', padding: '6px', textAlign: 'center' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((l, i) => (
                  <tr key={l.id}>
                    <td style={{ border: '1px solid #333', padding: '6px', textAlign: 'center' }}>{i + 1}</td>
                    <td style={{ border: '1px solid #333', padding: '6px' }}><b>{l.agenda_no}</b><br />{l.letter_no}</td>
                    <td style={{ border: '1px solid #333', padding: '6px' }}>{fmt(l.received_date)}</td>
                    <td style={{ border: '1px solid #333', padding: '6px' }}>{l.sender}</td>
                    <td style={{ border: '1px solid #333', padding: '6px' }}>{l.subject}</td>
                    <td style={{ border: '1px solid #333', padding: '6px' }}>{getDestinations(l.destination).join(', ') || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p style={{ textAlign: 'right', marginTop: '18px' }}>
              Sampung, {new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })}
            </p>
          </div>

          {agendaModal && agendaLetter && (
            <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget && !agendaSaving) setAgendaModal(false); }}>
              <div className="modal">
                <div className="modalhead">
                  <div>
                    <div className="eyebrow">AGENDA KEGIATAN</div>
                    <h3>{agendaByLetter[agendaLetter.id] ? 'Lihat / Edit Agenda' : 'Tambah Agenda'}</h3>
                    <p>{agendaLetter.agenda_no} · {agendaLetter.subject}</p>
                  </div>
                  <button className="iconbtn" onClick={() => !agendaSaving && setAgendaModal(false)}><X /></button>
                </div>
                <div className="formgrid">
                  <Field label="Nama Kegiatan *" wide><input value={agendaForm.nama_kegiatan} onChange={(e) => setAgendaForm({ ...agendaForm, nama_kegiatan: e.target.value })} /></Field>
                  <Field label="Tanggal Kegiatan *"><input type="date" value={agendaForm.tanggal_kegiatan} onChange={(e) => setAgendaForm({ ...agendaForm, tanggal_kegiatan: e.target.value })} /></Field>
                  <Field label="Waktu Kegiatan *"><input type="time" value={agendaForm.waktu_kegiatan} onChange={(e) => setAgendaForm({ ...agendaForm, waktu_kegiatan: e.target.value })} /></Field>
                  <Field label="Tempat Kegiatan *" wide><input value={agendaForm.tempat_kegiatan} onChange={(e) => setAgendaForm({ ...agendaForm, tempat_kegiatan: e.target.value })} /></Field>
                  <Field label="Keterangan" wide><textarea rows={3} value={agendaForm.keterangan} onChange={(e) => setAgendaForm({ ...agendaForm, keterangan: e.target.value })} /></Field>
                  <Field label="Status Agenda">
                    <select value={agendaForm.status} onChange={(e) => setAgendaForm({ ...agendaForm, status: e.target.value as 'Aktif' | 'Dibatalkan' })}>
                      <option value="Aktif">Aktif</option>
                      <option value="Dibatalkan">Dibatalkan</option>
                    </select>
                  </Field>
                  <label className="field check">
                    <input type="checkbox" checked={agendaForm.pengingat_aktif} onChange={(e) => setAgendaForm({ ...agendaForm, pengingat_aktif: e.target.checked })} />
                    <span>Aktifkan pengingat WhatsApp pukul 06.00 WIB pada hari kegiatan</span>
                  </label>
                </div>
                <div className="modalfoot">
                  <button className="secondary" disabled={agendaSaving} onClick={() => setAgendaModal(false)}>Batal</button>
                  <button className="primary" disabled={agendaSaving} onClick={saveAgenda}>
                    <CalendarDays size={17} /> {agendaSaving ? 'Menyimpan...' : 'Simpan Agenda'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {selected && (
            <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null); }}>
              <div className="modal detailmodal">
                <div className="modalhead">
                  <div>
                    <div className="eyebrow">DETAIL DISPOSISI</div>
                    <h3>{selected.agenda_no}</h3>
                    <p>{selected.subject}</p>
                  </div>
                  <button className="iconbtn" onClick={() => setSelected(null)}><X /></button>
                </div>
                <div className="dispositionform">
                  <Field label="Instruksi / Petunjuk"><textarea rows={3} value={selected.instruction || ''} onChange={(e) => setSelected({ ...selected, instruction: e.target.value })} /></Field>
                  <Field label="Diteruskan Kepada" wide>
                    <div className="employee-picker" style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: '10px 18px', marginTop: '8px' }}>
                      {EMPLOYEE_LIST.map((name) => (
                        <label key={name} className="employee-choice" style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            style={{ width: '16px', height: '16px', margin: 0 }}
                            checked={selectedDestinations.includes(name)}
                            onChange={(e) => setSelectedDestinations((cur) => (e.target.checked ? [...cur, name] : cur.filter((i) => i !== name)))}
                          />
                          <span>{name}</span>
                        </label>
                      ))}
                    </div>
                  </Field>
                  <Field label="Catatan"><textarea rows={2} value={selected.note || ''} onChange={(e) => setSelected({ ...selected, note: e.target.value })} /></Field>
                </div>
                <div className="modalfoot">
                  <button className="secondary" onClick={() => setSelected(null)}>Tutup</button>
                  <button className="primary" onClick={updateDisposition}>Simpan Perubahan</button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}