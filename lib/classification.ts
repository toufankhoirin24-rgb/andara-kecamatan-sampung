export type ClassItem = { code: string; title: string; level: number; issue: boolean; path: string; hay: string };

let cache: Promise<ClassItem[]> | null = null;
// Daftar dimuat sekali dari /kode-klasifikasi.json (Permendagri 83/2022, lembar Daerah).
export function loadClassification(): Promise<ClassItem[]> {
  if (!cache) {
    cache = fetch('/kode-klasifikasi.json')
      .then(r => { if (!r.ok) throw new Error('Daftar kode klasifikasi tidak dapat dimuat.'); return r.json(); })
      .then((rows: [string, string, number, number][]) => build(rows))
      .catch(e => { cache = null; throw e; });
  }
  return cache;
}

function short(s: string, n: number) { return s.length > n ? s.slice(0, n - 1) + '…' : s; }

function build(rows: [string, string, number, number][]): ClassItem[] {
  const stack: string[] = [];
  return rows.map(([code, title, level, flag]) => {
    stack.length = level - 1;
    const path = stack.filter(Boolean).map(t => short(t, 48)).join(' › ');
    stack[level - 1] = title;
    return { code, title, level, issue: flag === 1, path, hay: (code + ' ' + title).toLowerCase() };
  });
}

// Tanpa kata kunci: tampilkan bidang (tingkat 1-2). Dengan kata kunci: cocokkan kode atau uraian, kode yang paling cocok di atas.
export function searchClassification(items: ClassItem[], q: string, limit: number): { list: ClassItem[]; total: number } {
  const s = q.trim().toLowerCase();
  if (!s) { const list = items.filter(i => i.level <= 2); return { list, total: list.length }; }
  const terms = s.split(/\s+/);
  const hits: { i: ClassItem; r: number }[] = [];
  for (const it of items) {
    if (!terms.every(t => it.hay.includes(t))) continue;
    hits.push({ i: it, r: it.code === s ? 0 : it.code.startsWith(s) ? 1 : it.code.includes(s) ? 2 : 3 });
  }
  hits.sort((a, b) => a.r - b.r);
  return { list: hits.slice(0, limit).map(h => h.i), total: hits.length };
}
export const shortTitle = short;
