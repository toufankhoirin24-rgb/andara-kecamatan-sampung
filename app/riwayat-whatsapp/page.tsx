'use client';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { ChevronDown, ListFilter, MessageCircle, RefreshCw, Search } from 'lucide-react';
import AppShell from '../components/AppShell';
import { type AgendaRecord, type WhatsAppLog, errMsg, fmt, localISO } from '../components/types';

export default function RiwayatWhatsappPage() {
  const [logs, setLogs] = useState<WhatsAppLog[]>([]);
  const [upcoming, setUpcoming] = useState<(AgendaRecord & { recipients?: string[] })[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua status');
  const [query, setQuery] = useState('');

  async function loadData() {
    if (!supabase) {
      setLogs([]);
      setUpcoming([]);
      setError('Riwayat WhatsApp memerlukan koneksi Supabase.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const today = localISO(new Date());
      const [
        { data: logRows, error: logErr },
        { data: agendas, error: agendaErr },
        { data: receivers, error: recvErr },
      ] = await Promise.all([
        supabase
          .from('whatsapp_log')
          .select('id,agenda_id,nama_pegawai,nomor_whatsapp,status,pesan,response_api,waktu_kirim,created_at')
          .order('created_at', { ascending: false }),
        supabase.from('agenda_undangan').select('*').order('tanggal_kegiatan', { ascending: true }),
        supabase.from('agenda_penerima').select('agenda_id,nama_pegawai'),
      ]);

      if (logErr) throw logErr;
      if (agendaErr) throw agendaErr;
      if (recvErr) throw recvErr;

      const agendaMap = new Map(
        (agendas || []).map((a: any) => [
          a.id,
          { nama_kegiatan: a.nama_kegiatan, tanggal_kegiatan: a.tanggal_kegiatan },
        ])
      );
      const logList = (logRows || []).map((row: any) => ({
        ...row,
        ...(agendaMap.get(row.agenda_id) || {}),
      })) as WhatsAppLog[];
      setLogs(logList);

      const sentAgendaIds = new Set(logList.filter((x) => x.status === 'Terkirim').map((x) => x.agenda_id));
      const recvMap = new Map<string, string[]>();
      (receivers || []).forEach((r: any) => {
        const arr = recvMap.get(r.agenda_id) || [];
        arr.push(r.nama_pegawai);
        recvMap.set(r.agenda_id, arr);
      });
      const upcomingList = ((agendas || []) as AgendaRecord[])
        .filter((a) => a.status === 'Aktif' && a.pengingat_aktif && a.tanggal_kegiatan >= today && !sentAgendaIds.has(a.id))
        .map((a) => ({ ...a, recipients: recvMap.get(a.id) || [] }));
      setUpcoming(upcomingList);
    } catch (e) {
      setError('Gagal memuat riwayat WhatsApp: ' + errMsg(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const filteredLogs = useMemo(
    () =>
      logs.filter(
        (x) =>
          (statusFilter === 'Semua status' || x.status === statusFilter) &&
          [x.nama_pegawai, x.nomor_whatsapp, x.nama_kegiatan || '', x.pesan || '']
            .join(' ')
            .toLowerCase()
            .includes(query.toLowerCase())
      ),
    [logs, statusFilter, query]
  );

  return (
    <AppShell
      pageKey="whatsapp"
      title="Riwayat Pengiriman WhatsApp"
      crumb="Riwayat Pengiriman WhatsApp"
    >
      {() => (
        <div className="panel listing">
          <div className="panel-head">
            <div>
              <h3>Riwayat Pengiriman WhatsApp</h3>
              <p>{filteredLogs.length} catatan pengiriman ditemukan</p>
            </div>
            <button className="secondary" onClick={loadData} disabled={loading}>
              <RefreshCw size={16} /> {loading ? 'Memuat...' : 'Muat Ulang'}
            </button>
          </div>

          <div className="stats" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))' }}>
            <div className="stat">
              <div className="stat-icon green"><MessageCircle size={20} /></div>
              <div><small>Terkirim</small><strong>{logs.filter((x) => x.status === 'Terkirim').length}</strong></div>
            </div>
            <div className="stat">
              <div className="stat-icon amber"><MessageCircle size={20} /></div>
              <div><small>Menunggu</small><strong>{logs.filter((x) => x.status === 'Menunggu').length}</strong></div>
            </div>
            <div className="stat">
              <div className="stat-icon violet"><MessageCircle size={20} /></div>
              <div><small>Gagal</small><strong>{logs.filter((x) => x.status === 'Gagal').length}</strong></div>
            </div>
          </div>

          {error && <div className="notice">{error}</div>}

          <div style={{ marginBottom: '20px' }}>
            <h4 style={{ margin: '0 0 6px' }}>Agenda Akan Datang (Menunggu Pengiriman)</h4>
            <p style={{ margin: '0 0 10px', fontSize: '12px', color: '#64748b' }}>
              {upcoming.length} agenda aktif yang pengingat WhatsApp-nya belum terkirim
            </p>
            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>Nama Kegiatan</th>
                    <th>Tanggal &amp; Waktu</th>
                    <th>Tempat</th>
                    <th>Penerima</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {upcoming.length === 0 ? (
                    <tr><td colSpan={5} className="empty">Tidak ada agenda mendatang yang menunggu pengiriman.</td></tr>
                  ) : upcoming.map((a) => (
                    <tr key={a.id}>
                      <td className="subject">
                        <b>{a.nama_kegiatan}</b>
                        {a.keterangan && <small className="subline">{a.keterangan}</small>}
                      </td>
                      <td>
                        {fmt(a.tanggal_kegiatan)}
                        <small className="subline">{(a.waktu_kegiatan || '').slice(0, 5)} WIB</small>
                      </td>
                      <td>{a.tempat_kegiatan}</td>
                      <td>{a.recipients && a.recipients.length ? a.recipients.join(', ') : '-'}</td>
                      <td><span className="status pending">Belum dikirim</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="toolbar">
            <div className="search">
              <Search size={17} />
              <input
                placeholder="Cari nama pegawai, nomor, atau kegiatan..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="selectwrap">
              <ListFilter size={16} />
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option>Semua status</option>
                <option>Terkirim</option>
                <option>Menunggu</option>
                <option>Gagal</option>
              </select>
              <ChevronDown size={15} />
            </div>
          </div>

          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Penerima</th>
                  <th>Agenda</th>
                  <th>Tanggal Kegiatan</th>
                  <th>Status</th>
                  <th>Waktu Kirim</th>
                  <th>Pesan</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.length === 0 ? (
                  <tr><td colSpan={6} className="empty">{loading ? 'Memuat riwayat...' : 'Belum ada riwayat pengiriman.'}</td></tr>
                ) : filteredLogs.map((log) => (
                  <tr key={log.id}>
                    <td>
                      <b>{log.nama_pegawai || '-'}</b>
                      <small className="subline">{log.nomor_whatsapp || '-'}</small>
                    </td>
                    <td className="subject">{log.nama_kegiatan || 'Agenda tidak ditemukan'}</td>
                    <td>{log.tanggal_kegiatan ? fmt(log.tanggal_kegiatan) : '-'}</td>
                    <td>
                      <span className={'status ' + (log.status === 'Terkirim' ? 'done' : log.status === 'Gagal' ? 'cancelled' : 'pending')}>
                        {log.status}
                      </span>
                    </td>
                    <td>
                      {log.waktu_kirim
                        ? new Date(log.waktu_kirim).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
                        : '-'}
                    </td>
                    <td>
                      {log.pesan ? (
                        <details>
                          <summary style={{ cursor: 'pointer', color: '#1769aa' }}>Lihat pesan</summary>
                          <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: '12px', maxWidth: '320px' }}>
                            {log.pesan}
                          </pre>
                        </details>
                      ) : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AppShell>
  );
}