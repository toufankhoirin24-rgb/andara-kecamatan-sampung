'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase, hasSupabase } from '@/lib/supabase';
import { MANAGERS_FALLBACK, listAllOutgoing, listManagers, seqLabel, type Manager, type OutgoingLetter } from '@/lib/outgoing';
import { CalendarDays, ChevronDown, Copy, Mail, Plus, Send, ShieldCheck } from 'lucide-react';
import AppShell from './components/AppShell';
import { type Letter, MONTHS, copyLetterNumber, errMsg, fmt, localISO } from './components/types';

export default function DashboardPage() {
  const [notice, setNotice] = useState('');
  const [letters, setLetters] = useState<Letter[]>([]);
  const [outgoing, setOutgoing] = useState<OutgoingLetter[]>([]);
  const [managers, setManagers] = useState<Manager[]>(MANAGERS_FALLBACK);
  const [period, setPeriod] = useState<'all' | 'today' | 'month' | 'year' | 'range'>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [chartYear, setChartYear] = useState<number>(new Date().getFullYear());
  const [chartMgr, setChartMgr] = useState('');
  const [copiedId, setCopiedId] = useState('');

  useEffect(() => {
    (async () => {
      if (supabase) {
        try {
          const [lRes, mList, oList] = await Promise.all([
            supabase.from('incoming_letters').select('*').order('received_date', { ascending: false }),
            listManagers(),
            listAllOutgoing(),
          ]);
          if (lRes.data) setLetters(lRes.data as Letter[]);
          if (mList.length) setManagers(mList);
          setOutgoing(oList);
        } catch (e) {
          setNotice('Gagal memuat data dashboard: ' + errMsg(e));
        }
      } else {
        try {
          const rawL = localStorage.getItem('andara-letters');
          const rawO = localStorage.getItem('andara-outgoing');
          if (rawL) setLetters(JSON.parse(rawL));
          if (rawO) setOutgoing(JSON.parse(rawO));
        } catch {}
      }
    })();
  }, []);

  const managerName = (id: number) => managers.find((m) => m.id === id)?.name || '-';

  const periodLetters = useMemo(() => {
    const now = new Date();
    const today = localISO(now);
    const month = today.slice(0, 7);
    const year = today.slice(0, 4);
    return letters
      .filter((l) => {
        const d = (l.received_date || '').slice(0, 10);
        if (period === 'today') return d === today;
        if (period === 'month') return d.slice(0, 7) === month;
        if (period === 'year') return d.slice(0, 4) === year;
        if (period === 'range') return (!dateFrom || d >= dateFrom) && (!dateTo || d <= dateTo);
        return true;
      })
      .sort((a, b) => (b.received_date || '').localeCompare(a.received_date || ''));
  }, [letters, period, dateFrom, dateTo]);

  const periodOutgoing = useMemo(() => {
    const now = new Date();
    const today = localISO(now);
    const month = today.slice(0, 7);
    const year = today.slice(0, 4);
    return outgoing.filter((l) => {
      if (l.status !== 'Terbit') return false;
      const d = (l.letter_date || '').slice(0, 10);
      if (period === 'today') return d === today;
      if (period === 'month') return d.slice(0, 7) === month;
      if (period === 'year') return d.slice(0, 4) === year;
      if (period === 'range') return (!dateFrom || d >= dateFrom) && (!dateTo || d <= dateTo);
      return true;
    });
  }, [outgoing, period, dateFrom, dateTo]);

  const periodLabel = (() => {
    const now = new Date();
    if (period === 'today') return 'Hari ini, ' + fmt(localISO(now));
    if (period === 'month') return now.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
    if (period === 'year') return 'Tahun ' + now.getFullYear();
    if (period === 'range') {
      if (dateFrom && dateTo) return fmt(dateFrom) + ' – ' + fmt(dateTo);
      if (dateFrom) return 'Sejak ' + fmt(dateFrom);
      if (dateTo) return 'Sampai ' + fmt(dateTo);
      return 'Rentang tanggal (belum dipilih)';
    }
    return 'Seluruh periode';
  })();

  const pending = periodLetters.filter((x) => x.status === 'Belum didisposisi').length;
  const done = periodLetters.length - pending;

  const years = useMemo(() => {
    const s = new Set<number>([new Date().getFullYear()]);
    outgoing.forEach((l) => s.add(l.letter_year));
    letters.forEach((l) => {
      const y = Number((l.received_date || '').slice(0, 4));
      if (y) s.add(y);
    });
    return Array.from(s).sort((a, b) => b - a);
  }, [outgoing, letters]);

  const issued = outgoing.filter((l) => l.status === 'Terbit' && l.letter_year === chartYear);
  const shown = issued.filter((l) => !chartMgr || String(l.manager_id) === chartMgr);
  const inc: number[] = Array(12).fill(0);
  const out: number[] = Array(12).fill(0);
  letters.forEach((l) => {
    const d = l.received_date || '';
    if (Number(d.slice(0, 4)) === chartYear) {
      const m = Number(d.slice(5, 7));
      if (m >= 1 && m <= 12) inc[m - 1]++;
    }
  });
  shown.forEach((l) => {
    const m = Number(l.letter_date.slice(5, 7));
    if (m >= 1 && m <= 12) out[m - 1]++;
  });
  const max = Math.max(1, ...inc, ...out);
  const per = managers.map((m) => ({ m, n: issued.filter((l) => l.manager_id === m.id).length }));
  const pmax = Math.max(1, ...per.map((x) => x.n));
  const latestOut = [...shown]
    .sort((a, b) => b.letter_date.localeCompare(a.letter_date) || b.seq_no - a.seq_no || (b.sub_no ?? 0) - (a.sub_no ?? 0))
    .slice(0, 5);

  return (
    <AppShell
      pageKey="dashboard"
      title="Dashboard"
      crumb="Dashboard"
      notice={notice}
      onClearNotice={() => setNotice('')}
    >
      {() => (
        <>
          <div className="welcome">
            <div>
              <div className="eyebrow">PUSAT ADMINISTRASI SURAT</div>
              <h2>Selamat datang di ANDARA</h2>
              <p>Kelola pencatatan surat masuk dan persiapkan lembar disposisi Camat dalam satu tempat.</p>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <Link href="/surat-keluar" className="secondary" style={{ textDecoration: 'none' }}>
                <Send size={17} /> Catat Surat Keluar
              </Link>
              <Link href="/surat-masuk" className="primary" style={{ textDecoration: 'none' }}>
                <Plus size={17} /> Catat Surat Masuk
              </Link>
            </div>
          </div>

          <div className="periodbar">
            <span className="periodlabel">
              <CalendarDays size={14} /> Periode
            </span>
            <div className="periodtabs" role="tablist">
              {([['all', 'Semua'], ['today', 'Hari ini'], ['month', 'Bulan ini'], ['year', 'Tahun ini'], ['range', 'Rentang tanggal']] as const).map(([k, t]) => (
                <button
                  key={k}
                  className={period === k ? 'periodbtn active' : 'periodbtn'}
                  onClick={() => setPeriod(k)}
                  role="tab"
                  aria-selected={period === k}
                >
                  {t}
                </button>
              ))}
            </div>
            {period === 'range' && (
              <span className="rangefields">
                <input type="date" value={dateFrom} max={dateTo || undefined} onChange={(e) => setDateFrom(e.target.value)} aria-label="Dari tanggal" />
                <span>s/d</span>
                <input type="date" value={dateTo} min={dateFrom || undefined} onChange={(e) => setDateTo(e.target.value)} aria-label="Sampai tanggal" />
              </span>
            )}
          </div>

          <div className="stats">
            <div className="stat">
              <div className="stat-icon blue"><Mail size={20} /></div>
              <div><small>Total Surat Masuk</small><strong>{periodLetters.length}</strong><span>{periodLabel}</span></div>
            </div>
            <div className="stat">
              <div className="stat-icon violet"><Send size={20} /></div>
              <div><small>Total Surat Keluar</small><strong>{periodOutgoing.length}</strong><span>{periodLabel}</span></div>
            </div>
            <div className="stat">
              <div className="stat-icon amber"><CalendarDays size={20} /></div>
              <div><small>Belum Didisposisi</small><strong>{pending}</strong><span>Menunggu arahan Camat</span></div>
            </div>
            <div className="stat">
              <div className="stat-icon green"><ShieldCheck size={20} /></div>
              <div><small>Sudah Didisposisi</small><strong>{done}</strong><span>Sudah memiliki arahan</span></div>
            </div>
          </div>

          <div style={{ marginBottom: '22px' }}>
            <div className="periodbar">
              <span className="periodlabel"><CalendarDays size={14} /> Statistik Surat Keluar</span>
              <div className="selectwrap" style={{ background: '#fff' }}>
                <select value={chartYear} onChange={(e) => setChartYear(Number(e.target.value))}>
                  {years.map((y) => <option key={y} value={y}>Tahun {y}</option>)}
                </select>
                <ChevronDown size={15} />
              </div>
              <div className="selectwrap" style={{ background: '#fff' }}>
                <select value={chartMgr} onChange={(e) => setChartMgr(e.target.value)}>
                  <option value="">Semua pengelola</option>
                  {managers.map((m) => <option key={m.id} value={String(m.id)}>{m.name}</option>)}
                </select>
                <ChevronDown size={15} />
              </div>
            </div>

            <div className="two">
              <div className="panel">
                <div className="panel-head">
                  <div>
                    <h3>Surat Masuk dan Keluar per Bulan</h3>
                    <p>Tahun {chartYear} · {inc.reduce((a, b) => a + b, 0)} masuk, {out.reduce((a, b) => a + b, 0)} keluar{chartMgr ? ' (' + managerName(Number(chartMgr)) + ')' : ''}</p>
                  </div>
                </div>
                <svg viewBox="0 0 560 190" width="100%" role="img" aria-label="Grafik surat masuk dan keluar per bulan">
                  {MONTHS.map((mo, i) => {
                    const x = 24 + i * 44;
                    const h1 = (inc[i] / max) * 135;
                    const h2 = (out[i] / max) * 135;
                    return (
                      <g key={mo}>
                        <rect x={x} y={155 - h1} width={16} height={h1} rx={2} fill="#1769aa" />
                        <rect x={x + 18} y={155 - h2} width={16} height={h2} rx={2} fill="#16835d" />
                        <text x={x + 17} y={174} fontSize={10} textAnchor="middle" fill="#718096">{mo}</text>
                      </g>
                    );
                  })}
                </svg>
                <div className="chartlegend">
                  <span style={{ ['--c' as string]: '#1769aa' }}>Surat masuk</span>
                  <span style={{ ['--c' as string]: '#16835d' }}>Surat keluar</span>
                </div>
              </div>

              <div className="panel">
                <div className="panel-head">
                  <div><h3>Rekap Surat Keluar per Pengelola</h3><p>Tahun {chartYear}</p></div>
                </div>
                {per.map((x) => (
                  <div className="rb" key={x.m.id}>
                    <em>{x.m.name}</em>
                    <i><u style={{ width: (x.n / pmax) * 100 + '%' }} /></i>
                    <b>{x.n}</b>
                  </div>
                ))}
              </div>
            </div>

            <div className="panel" style={{ marginTop: '17px' }}>
              <div className="panel-head">
                <div><h3>Surat Keluar Terbaru</h3><p>Tahun {chartYear}</p></div>
                <Link href="/surat-keluar" className="textbtn" style={{ textDecoration: 'none' }}>Lihat semua <span>→</span></Link>
              </div>
              <div className="tablewrap">
                <table>
                  <thead>
                    <tr><th>Nomor Naskah</th><th>Tanggal Surat</th><th>Perihal</th><th>Tujuan</th><th>Pengelola</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {latestOut.length === 0 ? (
                      <tr><td colSpan={6} className="empty">Belum ada data surat keluar.</td></tr>
                    ) : latestOut.map((l) => (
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
                        <td><span className={'status ' + (l.status === 'Terbit' ? 'done' : 'cancelled')}>{l.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <div><h3>Surat Masuk Terbaru</h3><p>Periode: {periodLabel}</p></div>
              <Link href="/surat-masuk" className="textbtn" style={{ textDecoration: 'none' }}>Lihat semua <span>→</span></Link>
            </div>
            <div className="tablewrap">
              <table>
                <thead>
                  <tr><th>No. Agenda</th><th>Tanggal Terima</th><th>Asal Surat</th><th>Perihal</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {periodLetters.slice(0, 5).length === 0 ? (
                    <tr><td colSpan={5} className="empty">Belum ada data surat yang sesuai.</td></tr>
                  ) : periodLetters.slice(0, 5).map((l) => (
                    <tr key={l.id}>
                      <td><b>{l.agenda_no}</b><small className="subline">{l.letter_no}</small></td>
                      <td>{fmt(l.received_date)}</td>
                      <td className="sender">{l.sender}</td>
                      <td className="subject">{l.subject}</td>
                      <td><span className={'status ' + (l.status === 'Sudah didisposisi' ? 'done' : 'pending')}>{l.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </AppShell>
  );
}
