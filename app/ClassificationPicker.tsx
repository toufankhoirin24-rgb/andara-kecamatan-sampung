'use client';
import { useEffect, useMemo, useState } from 'react';
import { searchClassification, shortTitle, type ClassItem } from '@/lib/classification';

export default function ClassificationPicker({ value, items, loadError, onChange }: { value: string; items: ClassItem[] | null; loadError?: boolean; onChange: (code: string) => void }) {
  const [text, setText] = useState(''); const [open, setOpen] = useState(false); const [active, setActive] = useState(0); const [picked, setPicked] = useState<ClassItem | null>(null);
  useEffect(() => { if (!value) { setPicked(null); setText(''); } }, [value]);
  const res = useMemo(() => items ? searchClassification(items, picked ? '' : text, 40) : { list: [] as ClassItem[], total: 0 }, [items, text, picked]);
  function choose(it: ClassItem) { setPicked(it); setText(it.code + ' — ' + shortTitle(it.title, 70)); onChange(it.code); setOpen(false); }
  function onKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive(a => Math.min(a + 1, res.list.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter' && open && res.list[active]) { e.preventDefault(); choose(res.list[active]); }
    else if (e.key === 'Escape') setOpen(false);
  }
  return <div className="cpick">
    <input aria-label="Kode Klasifikasi" role="combobox" aria-expanded={open} autoComplete="off" disabled={!items}
      placeholder={items ? 'Ketik kode atau uraian, contoh: 000.1.2 atau perjalanan dinas' : loadError ? 'Daftar gagal dimuat' : 'Memuat daftar...'}
      value={text}
      onFocus={e => { setOpen(true); if (picked) e.target.select(); }}
      onBlur={() => setOpen(false)}
      onKeyDown={onKey}
      onChange={e => { setText(e.target.value); setOpen(true); setActive(0); if (picked) { setPicked(null); onChange(''); } }}/>
    {open && items && !picked && <ul className="cpick-list" role="listbox">
      {res.list.length === 0 && <li className="cpick-more">Tidak ada kode yang cocok.</li>}
      {res.list.map((it, i) => <li key={it.code + '-' + i} role="option" aria-selected={i === active} className={'cpick-item'+(i === active ? ' on' : '')} onMouseDown={e => { e.preventDefault(); choose(it); }} onMouseEnter={() => setActive(i)}>
        <b>{it.code}{it.issue && <em className="cpick-warn"> ⚠ perlu verifikasi</em>}</b><span>{shortTitle(it.title, 140)}</span>{it.path && <small>{it.path}</small>}</li>)}
      {res.total > res.list.length && <li className="cpick-more">Menampilkan {res.list.length} dari {res.total} hasil. Ketik lebih spesifik untuk mempersempit.</li>}
    </ul>}
    {picked && <small className="cpick-hint">{picked.path ? picked.path + ' › ' : ''}{shortTitle(picked.title, 200)}{picked.issue && <em className="cpick-warn"> — ⚠ Kode ini bermasalah di berkas sumber (ganda/salah posisi). Verifikasi dengan Permendagri 83/2022 sebelum dipakai.</em>}</small>}
    {loadError && <small className="cpick-warn">Daftar kode klasifikasi gagal dimuat. Muat ulang halaman.</small>}
  </div>;
}
