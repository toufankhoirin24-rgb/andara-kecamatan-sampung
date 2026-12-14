'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase, hasSupabase } from '@/lib/supabase';
import { Archive, ArrowDownToLine, CalendarDays, ChevronDown, FilePlus2, FileText, LayoutDashboard, ListFilter, Mail, PanelLeftClose, PanelLeftOpen, Pencil, Plus, Printer, Search, Settings2, ShieldCheck, Trash2, X } from 'lucide-react';

type Letter = { id: string; agenda_no: string; received_date: string; letter_no: string; letter_date: string; sender: string; subject: string; attachment: string; status: 'Belum didisposisi'|'Sudah didisposisi'; instruction?: string; destination?: string; note?: string; };

const ORIGIN_LIST = [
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
  'RSUD Bantarangin'
];

const EMPLOYEE_LIST = [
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
  'DWIANA RIA AVANTI, S.Sos'
];

function getDestinations(value?: string): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.filter((x): x is string => typeof x === 'string');
  } catch { /* Data lama berupa teks biasa. */ }
  return [value];
}
const sample: Letter[] = [
 {id:'demo-1',agenda_no:'001/SM/XII/2026',received_date:'2026-12-02',letter_no:'005/123/405. XX/2026',letter_date:'2026-11-30',sender:'Dinas Komunikasi dan Informatika Kabupaten Ponorogo',subject:'Undangan Sosialisasi Layanan Digital Pemerintah Daerah',attachment:'1 berkas',status:'Sudah didisposisi',instruction:'Pelajari dan koordinasikan dengan pejabat terkait.',destination:'Sekretaris Kecamatan',note:'Mohon ditindaklanjuti sesuai ketentuan.'},
 {id:'demo-2',agenda_no:'002/SM/XII/2026',received_date:'2026-12-05',letter_no:'400.10/88/405. XX/2026',letter_date:'2026-12-04',sender:'Bagian Pemerintahan Setda Kabupaten Ponorogo',subject:'Permohonan Data dan Informasi Kecamatan',attachment:'1 berkas',status:'Belum didisposisi'},
 {id:'demo-3',agenda_no:'003/SM/XII/2026',received_date:'2026-12-09',letter_no:'B/45/XII/2026',letter_date:'2026-12-08',sender:'Kepala Desa Sampung',subject:'Laporan Kegiatan Pemerintahan Desa',attachment:'2 berkas',status:'Belum didisposisi'}
];
const empty = {agenda_no:'',received_date:new Date().toISOString().slice(0,10),letter_no:'',letter_date:'',sender:'',subject:'',attachment:'1 berkas'};
export default function Home(){
 const [letters,setLetters]=useState<Letter[]>([]); const [ready,setReady]=useState(false); const [query,setQuery]=useState(''); const [filter,setFilter]=useState('Semua status'); const [modal,setModal]=useState(false); const [form,setForm]=useState(empty); const [selected,setSelected]=useState<Letter|null>(null); const [page,setPage]=useState('dashboard'); const [notice,setNotice]=useState(''); const [authReady,setAuthReady]=useState(!hasSupabase); const [userEmail,setUserEmail]=useState(''); const [selectedDestinations,setSelectedDestinations]=useState<string[]>([]);
 useEffect(()=>{if(!supabase)return; supabase.auth.getSession().then(({data})=>{setUserEmail(data.session?.user.email||'');setAuthReady(true);}); const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{setUserEmail(session?.user.email||'');setAuthReady(true);});return()=>subscription.unsubscribe();},[]);
 useEffect(()=>{if(!authReady||(hasSupabase&&!userEmail))return;(async()=>{ if(supabase){const {data,error}=await supabase.from('incoming_letters').select('*').order('received_date',{ascending:false}); if(!error&&data)setLetters(data as Letter[]); else setNotice('Tidak dapat memuat data: '+error?.message);} else {try{const raw=localStorage.getItem('andara-letters');setLetters(raw?JSON.parse(raw):sample);}catch{setLetters(sample);}} setReady(true);})();},[authReady,userEmail]);
  async function logout(){if(supabase)await supabase.auth.signOut();}
 useEffect(()=>{if(ready&&!hasSupabase)localStorage.setItem('andara-letters',JSON.stringify(letters));},[letters,ready]);
 const filtered=useMemo(()=>letters.filter(l=>(filter==='Semua status'||l.status===filter)&&[l.agenda_no,l.letter_no,l.sender,l.subject].join(' ').toLowerCase().includes(query.toLowerCase())),[letters,filter,query]);
 
 const archiveReportRows=letters.filter(l=>l.status==='Sudah didisposisi'&&[l.agenda_no,l.letter_no,l.sender,l.subject,...getDestinations(l.destination)].join(' ').toLowerCase().includes(query.toLowerCase()));
 const [period,setPeriod]=useState<'all'|'today'|'month'|'year'|'range'>('all'); const [dateFrom,setDateFrom]=useState(''); const [dateTo,setDateTo]=useState('');
 const periodLetters=useMemo(()=>{
  const now=new Date(); const today=localISO(now); const month=today.slice(0,7); const year=today.slice(0,4);
  return letters.filter(l=>{const d=(l.received_date||'').slice(0,10);
   if(period==='today')return d===today;
   if(period==='month')return d.slice(0,7)===month;
   if(period==='year')return d.slice(0,4)===year;
   if(period==='range')return (!dateFrom||d>=dateFrom)&&(!dateTo||d<=dateTo);
   return true;}).sort((a,b)=>(b.received_date||'').localeCompare(a.received_date||''));
 },[letters,period,dateFrom,dateTo]);
 const periodLabel=(()=>{const now=new Date();
  if(period==='today')return 'Hari ini, '+fmt(localISO(now));
  if(period==='month')return now.toLocaleDateString('id-ID',{month:'long',year:'numeric'});
  if(period==='year')return 'Tahun '+now.getFullYear();
  if(period==='range'){if(dateFrom&&dateTo)return fmt(dateFrom)+' – '+fmt(dateTo);if(dateFrom)return 'Sejak '+fmt(dateFrom);if(dateTo)return 'Sampai '+fmt(dateTo);return 'Rentang tanggal (belum dipilih)';}
  return 'Seluruh periode';})();
 const pending=periodLetters.filter(x=>x.status==='Belum didisposisi').length; const done=periodLetters.length-pending;
 const router=useRouter();
 useEffect(()=>{if(hasSupabase&&authReady&&!userEmail)router.replace('/login');},[authReady,userEmail,router]);
 const [editingId,setEditingId]=useState<string|null>(null);
 function openEdit(l:Letter){setForm({agenda_no:l.agenda_no,received_date:l.received_date,letter_no:l.letter_no,letter_date:l.letter_date||'',sender:l.sender,subject:l.subject,attachment:l.attachment||''});setEditingId(l.id);setModal(true);}
 function closeModal(){setModal(false);if(editingId){setEditingId(null);setForm({...empty,agenda_no:''});}}
 const [collapsed,setCollapsed]=useState(false);
 useEffect(()=>{try{setCollapsed(localStorage.getItem('andara-sidebar')==='1');}catch{}},[]);
 function toggleSidebar(){setCollapsed(v=>{const n=!v;try{localStorage.setItem('andara-sidebar',n?'1':'0');}catch{}return n;});}
 function printArchiveReport(){window.print();}
 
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
      attachment: form.attachment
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
    const agendaChanged = agendaNo !== form.agenda_no;
    setLetters(v => v.map(x => x.id === editingId ? { ...x, ...patch, agenda_no: agendaNo } : x));
    setModal(false);
    setEditingId(null);
    setForm({ ...empty, agenda_no: '' });
    setNotice(agendaChanged ? 'Data surat diperbarui. Tahun terima berubah, nomor agenda baru: ' + agendaNo + '.' : 'Data surat berhasil diperbarui.');
    return;
  }

  const item: Letter = {
    ...form,
    agenda_no: nextAgendaNo(form.received_date, letters),
    id: crypto.randomUUID(),
    status: 'Belum didisposisi'
  };

  let saved: Letter = item;
  if (supabase) {
    // Nomor agenda sebenarnya diberikan oleh database (trigger); nilai di sini hanya cadangan bila skrip SQL belum dijalankan.
    const { data, error } = await supabase
      .from('incoming_letters')
      .insert(item)
      .select()
      .single();

    if (error) {
      setNotice('Gagal menyimpan ke Supabase: ' + error.message);
      return;
    }

    saved = data as Letter;
    setLetters(v => [saved, ...v]);
  } else {
    setLetters(v => [item, ...v]);
  }

  setModal(false);
  setForm({ ...empty, agenda_no: '' });
  setNotice('Surat masuk berhasil ditambahkan dengan nomor agenda ' + saved.agenda_no + '.');
}

 async function remove(id:string){if(!confirm('Hapus data surat ini?'))return;if(supabase){const {error}=await supabase.from('incoming_letters').delete().eq('id',id);if(error){setNotice(error.message);return;}}setLetters(v=>v.filter(x=>x.id!==id));}
 async function updateDisposition(){if(!selected)return;const destination=JSON.stringify(selectedDestinations);const updated={...selected,destination,status:'Sudah didisposisi' as const};if(supabase){const {error}=await supabase.from('incoming_letters').update({status:updated.status,instruction:selected.instruction,destination,note:selected.note}).eq('id',selected.id);if(error){setNotice(error.message);return;}}setLetters(v=>v.map(x=>x.id===selected.id?updated:x));setSelected(null);setNotice('Data disposisi diperbarui.');}
 function printSheet(){window.print();}
 if(hasSupabase&&(!authReady||!userEmail))return <main className="loginpage splash"><div className="brandmark loginmark">A</div><p>Memuat ANDARA...</p></main>;
 return <main className="shell">
  <aside className={'sidebar'+(collapsed?' collapsed':'')}><button className="sidebar-toggle" onClick={toggleSidebar} title={collapsed?'Perluas menu':'Minimize menu'} aria-label="Toggle sidebar">{collapsed?<PanelLeftOpen size={17}/>:<PanelLeftClose size={17}/>}</button><div className="brand"><div className="brandmark"><div className="flex items-center gap-3">
  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white p-1">
    <img
      src="/logo-ponorogo.png"
      alt="Logo Kabupaten Ponorogo"
      className="h-full w-full object-contain"
    />
  </div>
  <div>
    <h1 className="text-lg font-bold">ANDARA</h1>
    <p className="text-xs">Kecamatan Sampung</p>
  </div>
</div>
    <div className="navlabel">MENU UTAMA</div><button title="Dashboard" className={page==='dashboard'?'nav active':'nav'} onClick={()=>setPage('dashboard')}><LayoutDashboard size={18}/> Dashboard</button><button title="Surat Masuk" className={page==='letters'?'nav active':'nav'} onClick={()=>setPage('letters')}><Mail size={18}/> Surat Masuk <span className="navcount">{letters.length}</span></button><button title="Arsip Disposisi" className={page==='archive'?'nav active':'nav'} onClick={()=>{setPage('archive');setFilter('Sudah didisposisi')}}><Archive size={18}/> Arsip Disposisi</button><div className="sidebar-bottom"><div className="secure"><ShieldCheck size={17}/><span><b>Administrasi Surat</b><small>Lingkungan Kecamatan</small></span></div><small className="version">ANDARA v1.0 · 2026</small></div></aside>
  <section className="main"><header className="topbar"><div><div className="crumb">Kecamatan Sampung <span>/</span> {page==='dashboard'?'Dashboard':page==='archive'?'Arsip Disposisi':'Surat Masuk'}</div><h1>{page==='dashboard'?'Dashboard':page==='archive'?'Arsip Disposisi':'Daftar Surat Masuk'}</h1></div><div className="topright"><span className={'connection '+(hasSupabase?'connected':'local')}>{hasSupabase?'● Supabase terhubung':'● Mode demo lokal'}</span><div className="avatar" title={hasSupabase?'Keluar'+(userEmail?' ('+userEmail+')':''):'Lihat halaman login (demo)'} onClick={hasSupabase?logout:()=>router.push('/login')} style={{cursor:'pointer'}}>↪</div></div></header>
  {notice&&<div className="notice" onClick={()=>setNotice('')}>{notice}<X size={15}/></div>}
  {page==='dashboard'?<><div className="welcome"><div><div className="eyebrow">PUSAT ADMINISTRASI SURAT</div><h2>Selamat datang di ANDARA</h2><p>Kelola pencatatan surat masuk dan persiapkan lembar disposisi Camat dalam satu tempat.</p></div><button className="primary" onClick={()=>setModal(true)}><Plus size={17}/> Catat Surat Masuk</button></div>{<div className="periodbar"><span className="periodlabel"><CalendarDays size={14}/> Periode</span><div className="periodtabs" role="tablist">{([['all','Semua'],['today','Hari ini'],['month','Bulan ini'],['year','Tahun ini'],['range','Rentang tanggal']] as const).map(([k,t])=><button key={k} className={period===k?'periodbtn active':'periodbtn'} onClick={()=>setPeriod(k)} role="tab" aria-selected={period===k}>{t}</button>)}</div>{period==='range'&&<span className="rangefields"><input type="date" value={dateFrom} max={dateTo||undefined} onChange={e=>setDateFrom(e.target.value)} aria-label="Dari tanggal"/><span>s/d</span><input type="date" value={dateTo} min={dateFrom||undefined} onChange={e=>setDateTo(e.target.value)} aria-label="Sampai tanggal"/></span>}</div>}<div className="stats"><div className="stat"><div className="stat-icon blue"><Mail size={20}/></div><div><small>Total Surat Masuk</small><strong>{periodLetters.length}</strong><span>{periodLabel}</span></div></div><div className="stat"><div className="stat-icon amber"><CalendarDays size={20}/></div><div><small>Belum Didisposisi</small><strong>{pending}</strong><span>Menunggu arahan Camat</span></div></div><div className="stat"><div className="stat-icon green"><ShieldCheck size={20}/></div><div><small>Sudah Didisposisi</small><strong>{done}</strong><span>Sudah memiliki arahan</span></div></div></div><div className="panel"><div className="panel-head"><div><h3>Surat Masuk Terbaru</h3><p>Periode: {periodLabel}</p></div><button className="textbtn" onClick={()=>setPage('letters')}>Lihat semua <span>→</span></button></div><LetterTable rows={periodLetters.slice(0,5)} onSelect={(letter)=>{setSelected(letter);setSelectedDestinations(getDestinations(letter.destination));}} onDelete={remove} onEdit={openEdit}/></div></>:<div className="panel listing"><div className="panel-head"><div><h3>{page==='archive'?'Surat yang Telah Didisposisi':'Seluruh Surat Masuk'}</h3><p>{filtered.length} data ditemukan</p></div><div className="row-actions" style={{display:"flex",gap:"8px",alignItems:"center",flexWrap:"wrap"}}>{page==='archive'&&<button className="secondary" onClick={printArchiveReport}><Printer size={17}/> Cetak Laporan PDF</button>}<button className="primary" onClick={()=>setModal(true)}><Plus size={17}/> Catat Surat</button></div></div><div className="toolbar"><div className="search"><Search size={17}/><input placeholder="Cari nomor, asal surat, atau perihal..." value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="selectwrap"><ListFilter size={16}/><select value={filter} onChange={e=>setFilter(e.target.value)}><option>Semua status</option><option>Belum didisposisi</option><option>Sudah didisposisi</option></select><ChevronDown size={15}/></div></div><LetterTable rows={filtered} showDestination={page==='archive'} onSelect={(letter)=>{setSelected(letter);setSelectedDestinations(getDestinations(letter.destination));}} onDelete={remove} onEdit={openEdit}/></div>}
  <footer>© 2026 Kecamatan Sampung · ANDARA <span>Data administrasi surat masuk</span></footer>
  {page==='archive'&&!selected&&<ArchiveReportPrint rows={archiveReportRows}/>}
  </section>
  {modal&&<div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)closeModal();}}><div className="modal"><div className="modalhead"><div><h3>{editingId?'Edit Surat Masuk':'Catat Surat Masuk'}</h3><p>{editingId?'Perbarui informasi surat. Data disposisi tidak berubah.':'Masukkan informasi surat sesuai dokumen yang diterima.'}</p></div><button className="iconbtn" onClick={closeModal}><X/></button></div><div className="formgrid"><Field label={editingId?'Nomor Agenda':'Nomor Agenda (Otomatis)'}>   <input     value={editingId?form.agenda_no:(hasSupabase?'':nextAgendaNo(form.received_date, letters))}     readOnly     placeholder="Diberikan otomatis saat disimpan"   /> </Field><Field label="Tanggal Diterima"><input type="date" value={form.received_date} onChange={e=>setForm({...form,received_date:e.target.value})}/></Field><Field label="Nomor Surat *"><input value={form.letter_no} onChange={e=>setForm({...form,letter_no:e.target.value})}/></Field><Field label="Tanggal Surat"><input type="date" value={form.letter_date} onChange={e=>setForm({...form,letter_date:e.target.value})}/></Field><Field label="Asal Surat / Pengirim *" wide>
  <select
    value={ORIGIN_LIST.includes(form.sender) ? form.sender : '__manual__'}
    onChange={e=>setForm({...form,sender:e.target.value === '__manual__' ? '' : e.target.value})}
    style={{width:'100%'}}
  >
    <option value="" disabled>Pilih asal surat / instansi</option>
    {ORIGIN_LIST.map(origin=><option key={origin} value={origin}>{origin}</option>)}
    <option value="__manual__">Lainnya (input manual)</option>
  </select>
  {!ORIGIN_LIST.includes(form.sender) && (
    <input
      value={form.sender}
      onChange={e=>setForm({...form,sender:e.target.value})}
      placeholder="Ketik nama asal surat / instansi"
      style={{width:'100%',marginTop:'8px'}}
    />
  )}
</Field><Field label="Perihal Surat *" wide><textarea rows={3} value={form.subject} onChange={e=>setForm({...form,subject:e.target.value})}/></Field><Field label="Keterangan Lampiran" wide><input value={form.attachment} onChange={e=>setForm({...form,attachment:e.target.value})}/></Field></div><div className="modalfoot"><button className="secondary" onClick={closeModal}>Batal</button><button className="primary" onClick={save}><FilePlus2 size={17}/> {editingId?'Simpan Perubahan':'Simpan Surat'}</button></div></div></div>}
  {selected&&<div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null);}}><div className="modal detailmodal"><div className="modalhead"><div><div className="eyebrow">DETAIL SURAT MASUK</div><h3>{selected.agenda_no}</h3><p>{selected.subject}</p></div><button className="iconbtn" onClick={()=>setSelected(null)}><X/></button></div><div className="detailgrid"><div><small>Nomor Surat</small><b>{selected.letter_no}</b></div><div><small>Tanggal Surat</small><b>{fmt(selected.letter_date)}</b></div><div><small>Tanggal Diterima</small><b>{fmt(selected.received_date)}</b></div><div><small>Asal Surat</small><b>{selected.sender}</b></div></div><div className="dispositionform"><h4>Data Disposisi Camat</h4><Field label="Instruksi / Petunjuk"><textarea rows={3} value={selected.instruction||''} onChange={e=>setSelected({...selected,instruction:e.target.value})}/></Field><Field label="Diteruskan Kepada (Pilih satu atau lebih pegawai)" wide>
  <div className="employee-picker" style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:'10px 18px',marginTop:'8px'}}>
    {EMPLOYEE_LIST.map(name => (
      <label key={name} className="employee-choice" style={{display:'flex',alignItems:'center',justifyContent:'flex-start',gap:'8px',minWidth:0,cursor:'pointer',lineHeight:1.4}}>
        <input
          type="checkbox"
          style={{width:'16px',height:'16px',minWidth:'16px',margin:0,flex:'0 0 16px'}}
          checked={selectedDestinations.includes(name)}
          onChange={e => setSelectedDestinations(current => e.target.checked ? [...current, name] : current.filter(item => item !== name))}
        />
        <span style={{display:'block',textAlign:'left',flex:1}}>{name}</span>
      </label>
    ))}
  </div>
  <small>{selectedDestinations.length} pegawai dipilih</small>
</Field><Field label="Catatan"><textarea rows={2} value={selected.note||''} onChange={e=>setSelected({...selected,note:e.target.value})}/></Field></div><div className="modalfoot"><button className="secondary" onClick={printSheet}><Printer size={17}/> Cetak Lembar</button><button className="primary" onClick={updateDisposition}>Simpan Disposisi</button></div><DispositionPrint letter={selected}/></div></div>}
 </main>
}
function Field({label,children,wide=false}:{label:string;children:React.ReactNode;wide?:boolean}){return <label className={'field'+(wide?' wide':'')}><span>{label}</span>{children}</label>}

function nextAgendaNo(receivedDate: string, rows: Letter[]) {
  const year = (receivedDate || new Date().toISOString().slice(0, 10)).slice(0, 4);

  const maxNumber = rows
    .filter(l => l.received_date?.slice(0, 4) === year)
    .reduce((max, l) => {
      const match = l.agenda_no.match(/^\s*(\d+)/);
      return Math.max(max, match ? Number(match[1]) : 0);
    }, 0);

  return String(maxNumber + 1).padStart(3, '0');
}

function localISO(d:Date){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function fmt(s:string){if(!s)return '-';return new Date(s+'T00:00:00').toLocaleDateString('id-ID',{day:'2-digit',month:'long',year:'numeric'});}
function LetterTable({rows,onSelect,onDelete,onEdit,showDestination=false}:{rows:Letter[];onSelect:(l:Letter)=>void;onDelete:(id:string)=>void;onEdit:(l:Letter)=>void;showDestination?:boolean}){return <div className="tablewrap"><table><thead><tr><th>No. Agenda</th><th>Tanggal Terima</th><th>Asal Surat</th><th>Perihal</th>{showDestination&&<th>Diteruskan Kepada</th>}<th>Status</th><th>Aksi</th></tr></thead><tbody>{rows.length===0?<tr><td colSpan={showDestination?7:6} className="empty">Belum ada data surat yang sesuai.</td></tr>:rows.map(l=><tr key={l.id}><td><b>{l.agenda_no}</b><small className="subline">{l.letter_no}</small></td><td>{fmt(l.received_date)}</td><td className="sender">{l.sender}</td><td className="subject">{l.subject}</td>{showDestination&&<td className="destination-cell">{getDestinations(l.destination).length?getDestinations(l.destination).map((name,i)=><div key={i}>{name}</div>):'-'}</td>}<td><span className={'status '+(l.status==='Sudah didisposisi'?'done':'pending')}>{l.status}</span></td><td><div className="actions"><button title="Detail / disposisi" onClick={()=>onSelect(l)}><FileText size={16}/></button><button title="Edit surat" onClick={()=>onEdit(l)}><Pencil size={16}/></button><button title="Hapus" onClick={()=>onDelete(l.id)}><Trash2 size={16}/></button></div></td></tr>)}</tbody></table></div>}
function ArchiveReportPrint({rows}:{rows:Letter[]}){
 return <div className="printarea archive-report-print">
  <div className="printhead">
   <img className="print-logo" src="/logo-ponorogo.png" alt="Logo Kabupaten Ponorogo"/>
   <div className="printhead-text">
    <b>PEMERINTAH KABUPATEN PONOROGO</b>
    <strong>KECAMATAN SAMPUNG</strong>
    <div>Jalan Sampung Raya Nomor 51, Sampung, Ponorogo, Jawa Timur 63454</div>
    <div>Telepon (0352) 7129052; Faksimile (0352) 7129052</div>
    <div>Laman sampung.ponorogo.go.id; Pos-el sampung@ponorogo.go.id</div>
   </div>
  </div>
  <h2 style={{textAlign:'center',margin:'18px 0 4px'}}>LAPORAN ARSIP DISPOSISI SURAT MASUK</h2>
  <p style={{textAlign:'center',margin:'0 0 16px'}}>Kecamatan Sampung Kabupaten Ponorogo</p>
  <table style={{width:'100%',borderCollapse:'collapse',fontSize:'10pt'}}>
   <thead><tr>{['No.','No. Agenda / No. Surat','Tanggal Terima','Asal Surat','Perihal','Diteruskan Kepada'].map(h=><th key={h} style={{border:'1px solid #333',padding:'6px',textAlign:'center'}}>{h}</th>)}</tr></thead>
   <tbody>
    {rows.length===0?<tr><td colSpan={6} style={{border:'1px solid #333',padding:'8px',textAlign:'center'}}>Belum ada arsip disposisi.</td></tr>:rows.map((l,i)=><tr key={l.id}>
     <td style={{border:'1px solid #333',padding:'6px',textAlign:'center'}}>{i+1}</td>
     <td style={{border:'1px solid #333',padding:'6px'}}><b>{l.agenda_no}</b><br/>{l.letter_no}</td>
     <td style={{border:'1px solid #333',padding:'6px'}}>{fmt(l.received_date)}</td>
     <td style={{border:'1px solid #333',padding:'6px'}}>{l.sender}</td>
     <td style={{border:'1px solid #333',padding:'6px'}}>{l.subject}</td>
     <td style={{border:'1px solid #333',padding:'6px'}}>{getDestinations(l.destination).join(', ')||'-'}</td>
    </tr>)}
   </tbody>
  </table>
  <p style={{textAlign:'right',marginTop:'18px'}}>Sampung, {new Date().toLocaleDateString('id-ID',{day:'2-digit',month:'long',year:'numeric'})}</p>
 </div>;
}

function DispositionPrint({letter:l}:{letter:Letter}){
 const blankRows=['','',''];
 return <div className="printarea">

<div className="printhead">
  <img
    className="print-logo"
    src="/logo-ponorogo.png"
    alt="Logo Kabupaten Ponorogo"
  />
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
    <div className="disp-cell"><span>Surat dari</span><b>{l.sender}</b></div><div className="disp-cell"><span>Diterima Tgl</span><b>{fmt(l.received_date)}</b></div>
    <div className="disp-cell"><span>No. Surat</span><b>{l.letter_no}</b></div><div className="disp-cell"><span>No. Agenda</span><b>{l.agenda_no}</b></div>
    <div className="disp-cell"><span>Tgl. Surat</span><b>{fmt(l.letter_date)}</b></div><div className="disp-cell"><span>Sifat</span><b></b></div>
    <div className="disp-cell subject-cell"><span>Perihal</span><b>{l.subject}</b></div>
    <div className="disp-cell priority-cell"><div><i></i><span>Penting</span></div><div><i></i><span>Segera</span></div><div><i></i><span>Sangat Segera</span></div></div>
   </div>
   <div className="disp-options">
    <div className="disp-option-col"><div className="option-heading">Diteruskan Kepada Sdr:</div>{(getDestinations(l.destination).length ? getDestinations(l.destination) : blankRows).map((name,i)=><div className="forward-row" key={i}><i></i><span>{name}</span></div>)}</div>
    <div className="disp-option-col"><div className="option-heading">Dengan hormat harap:</div>{['Untuk Menjadi Pertimbangan','Tindak Lanjut','Cukupi','Wakili'].map(x=><div className="action-row" key={x}><i></i><span>{x}</span></div>)}</div>
   </div>
   <div className="disp-notes"><span>Catatan</span><b>:</b><div></div></div>
  </div>
 </div>
}
