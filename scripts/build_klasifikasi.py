#!/usr/bin/env python3
"""Bangun public/kode-klasifikasi.json DAN supabase/classification_codes.sql dari berkas Excel Buku Pintar Kode Klasifikasi (lembar 'Daerah').
Pemakaian: python3 scripts/build_klasifikasi.py "Buku_Pintar_Elektronik_Kode_Klasifikasi.xlsx"
Perlu: pip install openpyxl. Setiap entri: [kode, uraian, tingkat(1-4), penanda(0/1)].
Koreksi manual tercatat di CORRECTIONS. Penanda 1 = kode ganda / posisi tidak sesuai tingkat / induk tidak ada di berkas sumber (perlu verifikasi)."""
import sys, re, json, collections, openpyxl
src = sys.argv[1]; dst = 'public/kode-klasifikasi.json'
ws = openpyxl.load_workbook(src, data_only=True)['Daerah']
code = re.compile(r'^\d{3}(\.\d+)*$'); rows = []
for i, row in enumerate(ws.iter_rows(values_only=True), 1):
    cells = [(j, str(c).strip()) for j, c in enumerate(row) if c is not None and str(c).strip() != '']
    if cells and code.match(cells[0][1]):
        rows.append(dict(row=i, code=cells[0][1], title=' '.join(cells[1][1].split()) if len(cells) > 1 else '', lvl=cells[0][0] + 1))
# Koreksi atas salah ketik di berkas sumber: nomor baris Excel -> (kode lama, kode baru).
# Koreksi hanya diterapkan bila kode lama di baris itu cocok, agar tidak salah sasaran jika berkas sumber diperbarui.
CORRECTIONS = {
    46: ('000.2.2.2', '000.2.1.2'),
    274: ('100.2.1', '100.2.2.1'), 275: ('100.2.2', '100.2.2.2'), 276: ('100.2.3', '100.2.2.3'),
    277: ('100.2.4', '100.2.2.4'), 278: ('100.2.5', '100.2.2.5'),
    392: ('270.04.05', '200.2.4.5'),
    613: ('400.3.11', '400.3.11.1'), 614: ('400.3.12', '400.3.11.2'), 615: ('400.3.13', '400.3.11.3'),
}
for r in rows:
    if r['row'] in CORRECTIONS:
        old_c, new_c = CORRECTIONS[r['row']]
        if r['code'] == old_c: r['code'] = new_c
        else: print('  LEWATI koreksi baris', r['row'], ': kode di berkas', r['code'], 'bukan', old_c)
cnt = collections.Counter(r['code'] for r in rows); known = set(cnt)
for r in rows:
    r['issue'] = cnt[r['code']] > 1 or r['code'].count('.') + 1 != r['lvl'] or ('.' in r['code'] and r['code'].rsplit('.', 1)[0] not in known)
json.dump([[r['code'], r['title'], r['lvl'], int(r['issue'])] for r in rows], open(dst, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(rows), 'entri;', sum(r['issue'] for r in rows), 'bertanda perlu verifikasi ->', dst)
for r in rows:
    if r['issue']: print('  baris', r['row'], r['code'], r['title'][:60])

# ---- Skrip SQL untuk Supabase (sumber kebenaran untuk validasi di database) ----
def q(t): return "'" + t.replace("'", "''") + "'"
head = """-- ANDARA: Daftar kode klasifikasi arsip (Permendagri 83/2022, lembar Daerah)
-- DIHASILKAN OTOMATIS oleh scripts/build_klasifikasi.py. Jangan diedit manual.
-- Jalankan SETELAH schema.sql dan SEBELUM outgoing_letters.sql. Aman dijalankan ulang.
-- Berkas ini besar (sekitar %d KB). Bila editor SQL menolak, jalankan dengan: psql "$DATABASE_URL" -f supabase/classification_codes.sql

create table if not exists public.classification_codes (
  code text primary key check (code ~ '^[0-9]{3}(\\.[0-9]+)*$'),
  title text not null,
  level smallint not null check (level between 1 and 4),
  parent_code text references public.classification_codes(code),
  sort_order integer not null
);
create index if not exists classification_codes_parent_idx on public.classification_codes (parent_code);
"""
body = []
for n in range(0, len(rows), 250):
    vals = []
    for k, r in enumerate(rows[n:n+250], n + 1):
        parent = r['code'].rsplit('.', 1)[0] if '.' in r['code'] else None
        vals.append("(%s,%s,%d,%s,%d)" % (q(r['code']), q(r['title']), r['code'].count('.') + 1, q(parent) if parent else 'null', k))
    body.append("insert into public.classification_codes (code, title, level, parent_code, sort_order) values\n" + ",\n".join(vals) +
                "\non conflict (code) do update set title = excluded.title, level = excluded.level, parent_code = excluded.parent_code, sort_order = excluded.sort_order;")
tail = """
alter table public.classification_codes enable row level security;
drop policy if exists "authenticated read classification" on public.classification_codes;
create policy "authenticated read classification" on public.classification_codes for select to authenticated using (true);
revoke all on public.classification_codes from anon;
revoke insert, update, delete on public.classification_codes from authenticated;
grant usage on schema public to authenticated;
grant select on public.classification_codes to authenticated;
-- Pemeriksaan: seharusnya %d baris.
-- select count(*) from public.classification_codes;
""" % len(rows)
sql = (head % 0) + "\n" + "\n\n".join(body) + "\n" + tail
sql = sql.replace("sekitar 0 KB", "sekitar %d KB" % (len(sql.encode('utf-8')) // 1024))
open('supabase/classification_codes.sql', 'w', encoding='utf-8').write(sql)
print('SQL ->', 'supabase/classification_codes.sql', len(sql.encode('utf-8')) // 1024, 'KB')
