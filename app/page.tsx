'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase, hasSupabase } from '@/lib/supabase';
import ClassificationPicker from './ClassificationPicker';
import { fetchRole, canOpen, homePage, type AppRole } from '@/lib/roles';
import { loadClassification, type ClassItem } from '@/lib/classification';
import { DOC_TYPES, MANAGERS_FALLBACK, buildLetterNo, cancelOutgoing, nextSubNo, seqLabel, createOutgoing, listAllOutgoing, listManagers, nextOutgoingSeq, openOutgoingFile, uploadOutgoingFile, type DocType, type Manager, type OutgoingInput, type OutgoingLetter } from '@/lib/outgoing';
import { Archive, ArrowDownToLine, Ban, Send, CalendarDays, ChevronDown, FilePlus2, FileText, LayoutDashboard, ListFilter, Mail, PanelLeftClose, PanelLeftOpen, Pencil, Plus, Printer, Search, Settings2, ShieldCheck, Trash2, X } from 'lucide-react';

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
 const [letters,setLetters]=useState<Letter[]>([]); const [ready,setReady]=useState(false); const [query,setQuery]=useState(''); const [filter,setFilter]=useState('Semua status'); const [modal,setModal]=useState(false); const [form,setForm]=useState(empty); const [selected,setSelected]=useState<Letter|null>(null); const [page,setPage]=useState('dashboard'); const [notice,setNotice]=useState(''); const [authReady,setAuthReady]=useState(!hasSupabase); const [userEmail,setUserEmail]=useState(''); const [role,setRole]=useState<AppRole|null>(hasSupabase?null:'admin'); const [roleError,setRoleError]=useState(''); const [selectedDestinations,setSelectedDestinations]=useState<string[]>([]);
 useEffect(()=>{if(!supabase)return; supabase.auth.getSession().then(({data})=>{setUserEmail(data.session?.user.email||'');setAuthReady(true);}); const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{setUserEmail(session?.user.email||'');setAuthReady(true);});return()=>subscription.unsubscribe();},[]);
 useEffect(()=>{if(!authReady||(hasSupabase&&!userEmail)||role===null)return;if(role!=='admin'){setReady(true);return;}(async()=>{ if(supabase){const {data,error}=await supabase.from('incoming_letters').select('*').order('received_date',{ascending:false}); if(!error&&data)setLetters(data as Letter[]); else setNotice('Tidak dapat memuat data: '+error?.message);} else {try{const raw=localStorage.getItem('andara-letters');setLetters(raw?JSON.parse(raw):sample);}catch{setLetters(sample);}} setReady(true);})();},[authReady,userEmail,role]);
  async function logout(){if(supabase)await supabase.auth.signOut();}
 useEffect(()=>{if(!hasSupabase||!authReady||!userEmail)return;let live=true;setRole(null);fetchRole().then(r=>{if(!live)return;setRoleError(r.error||'');setRole(r.role);setPage(p=>canOpen(r.role,p)?p:homePage(r.role));});return()=>{live=false;};},[authReady,userEmail]);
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
 const [outgoing,setOutgoing]=useState<OutgoingLetter[]>([]); const [managers,setManagers]=useState<Manager[]>(MANAGERS_FALLBACK); const [outReady,setOutReady]=useState(false);
 const [oqYear,setOqYear]=useState<number>(new Date().getFullYear()); const [oqManager,setOqManager]=useState(''); const [oqStatus,setOqStatus]=useState('Semua status'); const [oQuery,setOQuery]=useState('');
 const [oModal,setOModal]=useState(false); const [oForm,setOForm]=useState<OutgoingForm>(emptyOutgoing()); const [oFile,setOFile]=useState<File|null>(null); const [oSaving,setOSaving]=useState(false);
 const [classItems,setClassItems]=useState<ClassItem[]|null>(null); const [classError,setClassError]=useState(false);
 useEffect(()=>{loadClassification().then(setClassItems).catch(()=>setClassError(true));},[]);
 useEffect(()=>{if(!authReady||(hasSupabase&&!userEmail)||role===null||role==='none')return;(async()=>{
  if(supabase){try{const [m,o]=await Promise.all([listManagers(),listAllOutgoing()]);setManagers(m.length?m:MANAGERS_FALLBACK);setOutgoing(o);}catch(e){setNotice('Tidak dapat memuat surat keluar: '+errMsg(e)+'. Pastikan supabase/outgoing_letters.sql sudah dijalankan.');}}
  else{try{const raw=localStorage.getItem('andara-outgoing');setOutgoing(raw?JSON.parse(raw):sampleOutgoing);}catch{setOutgoing(sampleOutgoing);}}
  setOutReady(true);})();},[authReady,userEmail,role]);
 useEffect(()=>{if(outReady&&!hasSupabase)localStorage.setItem('andara-outgoing',JSON.stringify(outgoing));},[outgoing,outReady]);
 const managerName=(id:number)=>managers.find(m=>m.id===id)?.name||'-';
 const outFiltered=useMemo(()=>outgoing.filter(l=>l.letter_year===oqYear&&(!oqManager||String(l.manager_id)===oqManager)&&(oqStatus==='Semua status'||l.status===oqStatus)&&[l.letter_no,l.subject,l.destination].join(' ').toLowerCase().includes(oQuery.toLowerCase())).sort((a,b)=>b.seq_no-a.seq_no||(b.sub_no??0)-(a.sub_no??0)),[outgoing,oqYear,oqManager,oqStatus,oQuery]);
 const outYears=useMemo(()=>{const s=new Set<number>([new Date().getFullYear()]);outgoing.forEach(l=>s.add(l.letter_year));letters.forEach(l=>{const y=Number((l.received_date||'').slice(0,4));if(y)s.add(y);});return Array.from(s).sort((a,b)=>b-a);},[outgoing,letters]);
 const periodOutgoing=useMemo(()=>{const now=new Date();const today=localISO(now);const month=today.slice(0,7);const year=today.slice(0,4);
  return outgoing.filter(l=>{if(l.status!=='Terbit')return false;const d=(l.letter_date||'').slice(0,10);
   if(period==='today')return d===today;
   if(period==='month')return d.slice(0,7)===month;
   if(period==='year')return d.slice(0,4)===year;
   if(period==='range')return (!dateFrom||d>=dateFrom)&&(!dateTo||d<=dateTo);
   return true;});
 },[outgoing,period,dateFrom,dateTo]);
 const oDate=oForm.letter_date||localISO(new Date()); const oSeq=nextOutgoingSeq(oDate,outgoing);
 const oYear=Number(oDate.slice(0,4)); const oParent=Number(oForm.parent_no);
 const oParentOk=oForm.insertion&&Number.isInteger(oParent)&&oParent>=1&&outgoing.some(l=>l.letter_year===oYear&&l.seq_no===oParent&&!l.sub_no);
 const oSub=oParentOk?nextSubNo(oDate,oParent,outgoing):0;
 function openOutgoingForm(){setOForm(emptyOutgoing());setOFile(null);setOModal(true);}
 async function saveOutgoing(){
  const f=oForm;
  if(!f.letter_date||!f.classification_code.trim()||!f.manager_id||!f.subject.trim()||!f.destination.trim()){setNotice('Lengkapi tanggal surat, kode klasifikasi, pengelola, perihal, dan tujuan surat.');return;}
  if(!classItems||!classItems.some(i=>i.code===f.classification_code.trim())){setNotice(classItems?'Pilih kode klasifikasi dari daftar yang tersedia.':'Daftar kode klasifikasi belum termuat. Muat ulang halaman lalu coba lagi.');return;}
  if(oFile&&(oFile.type!=='application/pdf'||oFile.size>5*1024*1024)){setNotice('File harus berformat PDF dan berukuran maksimal 5 MB.');return;}
  if(f.insertion){const par=Number(f.parent_no),yr=Number(f.letter_date.slice(0,4));if(!Number.isInteger(par)||par<1||!outgoing.some(l=>l.letter_year===yr&&l.seq_no===par&&!l.sub_no)){setNotice('Nomor induk '+(f.parent_no||'(kosong)')+' belum terbit di tahun '+yr+'. Surat sisipan hanya bisa disisipkan pada nomor yang sudah ada.');return;}}
  setOSaving(true);
  try{
   const input:OutgoingInput={classification_code:f.classification_code.trim(),doc_type:f.doc_type,letter_date:f.letter_date,manager_id:Number(f.manager_id),subject:f.subject.trim(),destination:f.destination.trim(),...(f.insertion?{is_insertion:true,seq_no:Number(f.parent_no)}:{})};
   let saved:OutgoingLetter; let warn='';
   if(supabase){const r=await createOutgoing(input,oFile);saved=r.letter;if(r.uploadError)warn=' Namun file PDF gagal diunggah ('+r.uploadError+'). Surat tetap tercatat; unggah ulang dari tabel.';}
   else{const yr=Number(input.letter_date.slice(0,4));const seq=f.insertion?Number(f.parent_no):nextOutgoingSeq(input.letter_date,outgoing);const sub=f.insertion?nextSubNo(input.letter_date,seq,outgoing):null;saved={id:crypto.randomUUID(),letter_year:yr,seq_no:seq,sub_no:sub,is_insertion:f.insertion,letter_no:buildLetterNo(input.classification_code,input.doc_type,seq,yr,sub),classification_code:input.classification_code,doc_type:input.doc_type,letter_date:input.letter_date,manager_id:input.manager_id,subject:input.subject,destination:input.destination,file_path:oFile?oFile.name:null,status:'Terbit',cancel_reason:null,cancelled_at:null,created_at:new Date().toISOString()};}
   setOutgoing(v=>[saved,...v]);setOqYear(saved.letter_year);setOqManager('');setOQuery('');setOqStatus('Semua status');setOModal(false);setPage('outgoing');
   setNotice('Surat keluar berhasil dicatat dengan nomor naskah '+saved.letter_no+'.'+warn);
  }catch(e){const m=errMsg(e);setNotice(m.includes('outgoing_letters_classification_fkey')?'Kode klasifikasi tidak ada di database. Jalankan supabase/classification_codes.sql di Supabase.':'Gagal menyimpan surat keluar: '+m);}
  finally{setOSaving(false);}
 }
 async function cancelOutgoingLetter(l:OutgoingLetter){
  if(!confirm('Batalkan surat '+l.letter_no+'?\nNomor ini tetap terpakai dan tidak akan diterbitkan ulang.'))return;
  const reason=prompt('Alasan pembatalan (boleh dikosongkan):'); if(reason===null)return;
  try{
   const upd:OutgoingLetter=supabase?await cancelOutgoing(l.id,reason.trim()):{...l,status:'Dibatalkan',cancel_reason:reason.trim()||null,cancelled_at:new Date().toISOString()};
   setOutgoing(v=>v.map(x=>x.id===l.id?upd:x));setNotice('Surat dibatalkan. Nomor urut '+seqLabel(l)+' tetap terpakai.');
  }catch(e){setNotice('Gagal membatalkan surat: '+errMsg(e));}
 }
 async function attachOutgoingFile(l:OutgoingLetter,file:File){
  if(!supabase){setNotice('Mode demo: file PDF tidak disimpan.');return;}
  const r=await uploadOutgoingFile(l,file); if(r.error||!r.letter){setNotice('Gagal mengunggah PDF: '+(r.error||'tidak diketahui'));return;}
  const up=r.letter; setOutgoing(v=>v.map(x=>x.id===l.id?up:x)); setNotice('File PDF berhasil diunggah.');
 }
 async function openOutgoingPdf(l:OutgoingLetter){
  if(!l.file_path)return; if(!supabase){setNotice('Mode demo: file PDF tidak disimpan.');return;}
  try{const url=await openOutgoingFile(l.file_path);window.open(url,'_blank','noopener');}catch(e){setNotice('Gagal membuka file: '+errMsg(e));}
 }
 function exportOutgoingExcel(){
  const x=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const head=['No. Urut','Nomor Naskah','Tanggal Surat','Perihal','Tujuan','Pengelola','Status'];
  const body=outFiltered.map(l=>[seqLabel(l),l.letter_no,l.letter_date,l.subject,l.destination,managerName(l.manager_id),l.status]);
  const html='<html><head><meta charset="utf-8"></head><body><table border="1"><tr>'+head.map(h=>'<th>'+h+'</th>').join('')+'</tr>'+body.map(r=>'<tr>'+r.map(c=>'<td style="mso-number-format:\\@">'+x(c)+'</td>').join('')+'</tr>').join('')+'</table></body></html>';
  const url=URL.createObjectURL(new Blob(['\ufeff'+html],{type:'application/vnd.ms-excel;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='surat-keluar-'+oqYear+'.xls';document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
 }
 if(hasSupabase&&(!authReady||!userEmail||role===null))return <main className="loginpage splash"><div className="brandmark loginmark">A</div><p>Memuat ANDARA...</p></main>;
 if(role==='none')return <main className="loginpage splash"><div className="brandmark loginmark">A</div><h2>Akun belum diberi akses</h2><p>{roleError||'Akun ini belum memiliki hak akses ke ANDARA. Hubungi administrator.'}</p><p><small>{userEmail}</small></p><button className="primary" onClick={logout}>Keluar</button></main>;
 return <main className="shell">
  <aside className={'sidebar'+(collapsed?' collapsed':'')}><button className="sidebar-toggle" onClick={toggleSidebar} title={collapsed?'Perluas menu':'Minimize menu'} aria-label="Toggle sidebar">{collapsed?<PanelLeftOpen size={17}/>:<PanelLeftClose size={17}/>}</button><div className="brand"><div className="brandmark">A</div><div><b>ANDARA</b><small>Kecamatan Sampung</small></div></div><div className="navlabel">MENU UTAMA</div>{role==='admin'&&<button title="Dashboard" className={page==='dashboard'?'nav active':'nav'} onClick={()=>setPage('dashboard')}><LayoutDashboard size={18}/> Dashboard</button>}{role==='admin'&&<button title="Surat Masuk" className={page==='letters'?'nav active':'nav'} onClick={()=>setPage('letters')}><Mail size={18}/> Surat Masuk <span className="navcount">{letters.length}</span></button>}<button title="Surat Keluar" className={page==='outgoing'?'nav active':'nav'} onClick={()=>setPage('outgoing')}><Send size={18}/> Surat Keluar <span className="navcount">{outgoing.length}</span></button>{role==='admin'&&<button title="Arsip Disposisi" className={page==='archive'?'nav active':'nav'} onClick={()=>{setPage('archive');setFilter('Sudah didisposisi')}}><Archive size={18}/> Arsip Disposisi</button>}<div className="sidebar-bottom"><div className="secure"><ShieldCheck size={17}/><span><b>Administrasi Surat</b><small>Lingkungan Kecamatan</small></span></div><small className="version">ANDARA v1.0 · 2026</small></div></aside>
  <section className="main"><header className="topbar"><div><div className="crumb">Kecamatan Sampung <span>/</span> {page==='dashboard'?'Dashboard':page==='archive'?'Arsip Disposisi':page==='outgoing'?'Surat Keluar':'Surat Masuk'}</div><h1>{page==='dashboard'?'Dashboard':page==='archive'?'Arsip Disposisi':page==='outgoing'?'Daftar Surat Keluar':'Daftar Surat Masuk'}</h1></div><div className="topright"><span className={'connection '+(hasSupabase?'connected':'local')}>{hasSupabase?'● Supabase terhubung':'● Mode demo lokal'}</span>{role==='outgoing_only'&&<span className="connection local">Akses: Surat Keluar</span>}<div className="avatar" title={hasSupabase?'Keluar'+(userEmail?' ('+userEmail+')':''):'Lihat halaman login (demo)'} onClick={hasSupabase?logout:()=>router.push('/login')} style={{cursor:'pointer'}}>↪</div></div></header>
  {notice&&<div className="notice" onClick={()=>setNotice('')}>{notice}<X size={15}/></div>}
  {page==='dashboard'?<><div className="welcome"><div><div className="eyebrow">PUSAT ADMINISTRASI SURAT</div><h2>Selamat datang di ANDARA</h2><p>Kelola pencatatan surat masuk dan persiapkan lembar disposisi Camat dalam satu tempat.</p></div><div style={{display:'flex',gap:'8px',flexWrap:'wrap'}}><button className="secondary" onClick={openOutgoingForm}><Send size={17}/> Catat Surat Keluar</button><button className="primary" onClick={()=>setModal(true)}><Plus size={17}/> Catat Surat Masuk</button></div></div>{<div className="periodbar"><span className="periodlabel"><CalendarDays size={14}/> Periode</span><div className="periodtabs" role="tablist">{([['all','Semua'],['today','Hari ini'],['month','Bulan ini'],['year','Tahun ini'],['range','Rentang tanggal']] as const).map(([k,t])=><button key={k} className={period===k?'periodbtn active':'periodbtn'} onClick={()=>setPeriod(k)} role="tab" aria-selected={period===k}>{t}</button>)}</div>{period==='range'&&<span className="rangefields"><input type="date" value={dateFrom} max={dateTo||undefined} onChange={e=>setDateFrom(e.target.value)} aria-label="Dari tanggal"/><span>s/d</span><input type="date" value={dateTo} min={dateFrom||undefined} onChange={e=>setDateTo(e.target.value)} aria-label="Sampai tanggal"/></span>}</div>}<div className="stats"><div className="stat"><div className="stat-icon blue"><Mail size={20}/></div><div><small>Total Surat Masuk</small><strong>{periodLetters.length}</strong><span>{periodLabel}</span></div></div><div className="stat"><div className="stat-icon violet"><Send size={20}/></div><div><small>Total Surat Keluar</small><strong>{periodOutgoing.length}</strong><span>{periodLabel}</span></div></div><div className="stat"><div className="stat-icon amber"><CalendarDays size={20}/></div><div><small>Belum Didisposisi</small><strong>{pending}</strong><span>Menunggu arahan Camat</span></div></div><div className="stat"><div className="stat-icon green"><ShieldCheck size={20}/></div><div><small>Sudah Didisposisi</small><strong>{done}</strong><span>Sudah memiliki arahan</span></div></div></div><OutgoingDashboard letters={letters} outgoing={outgoing} managers={managers} years={outYears} onSeeAll={()=>setPage('outgoing')} managerName={managerName}/><div className="panel"><div className="panel-head"><div><h3>Surat Masuk Terbaru</h3><p>Periode: {periodLabel}</p></div><button className="textbtn" onClick={()=>setPage('letters')}>Lihat semua <span>→</span></button></div><LetterTable rows={periodLetters.slice(0,5)} onSelect={(letter)=>{setSelected(letter);setSelectedDestinations(getDestinations(letter.destination));}} onDelete={remove} onEdit={openEdit}/></div></>:page==='outgoing'?<OutgoingRegister rows={outFiltered} years={outYears} year={oqYear} setYear={setOqYear} managers={managers} manager={oqManager} setManager={setOqManager} status={oqStatus} setStatus={setOqStatus} query={oQuery} setQuery={setOQuery} managerName={managerName} onAdd={openOutgoingForm} onPrint={()=>window.print()} onExport={exportOutgoingExcel} onCancel={cancelOutgoingLetter} onOpenFile={openOutgoingPdf} onAttach={attachOutgoingFile}/>:<div className="panel listing"><div className="panel-head"><div><h3>{page==='archive'?'Surat yang Telah Didisposisi':'Seluruh Surat Masuk'}</h3><p>{filtered.length} data ditemukan</p></div><div className="row-actions" style={{display:"flex",gap:"8px",alignItems:"center",flexWrap:"wrap"}}>{page==='archive'&&<button className="secondary" onClick={printArchiveReport}><Printer size={17}/> Cetak Laporan PDF</button>}<button className="primary" onClick={()=>setModal(true)}><Plus size={17}/> Catat Surat</button></div></div><div className="toolbar"><div className="search"><Search size={17}/><input placeholder="Cari nomor, asal surat, atau perihal..." value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="selectwrap"><ListFilter size={16}/><select value={filter} onChange={e=>setFilter(e.target.value)}><option>Semua status</option><option>Belum didisposisi</option><option>Sudah didisposisi</option></select><ChevronDown size={15}/></div></div><LetterTable rows={filtered} showDestination={page==='archive'} onSelect={(letter)=>{setSelected(letter);setSelectedDestinations(getDestinations(letter.destination));}} onDelete={remove} onEdit={openEdit}/></div>}
  <footer>© 2026 Kecamatan Sampung · ANDARA <span>Data administrasi surat masuk</span></footer>
  {page==='archive'&&!selected&&<ArchiveReportPrint rows={archiveReportRows}/>}
  {page==='outgoing'&&!oModal&&<OutgoingReportPrint rows={outFiltered} year={oqYear} managerLabel={oqManager?managerName(Number(oqManager)):'Semua pengelola'} managerName={managerName}/>}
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
  {oModal&&<div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget&&!oSaving)setOModal(false);}}><div className="modal"><div className="modalhead"><div><h3>Catat Surat Keluar</h3><p>Nomor naskah diberikan otomatis saat disimpan.</p></div><button className="iconbtn" onClick={()=>setOModal(false)}><X/></button></div><div className="formgrid">
   <label className="field wide autono"><span>Nomor Naskah (Otomatis)</span><input readOnly value={oForm.insertion?buildLetterNo(oForm.classification_code.trim()||'…',oForm.doc_type,oParentOk?oParent:'…',oYear,oParentOk?oSub:null):buildLetterNo(oForm.classification_code.trim()||'…',oForm.doc_type,oSeq,oYear)}/><small>{oForm.insertion?(oParentOk?'Surat sisipan '+oParent+'.'+oSub+' untuk tahun '+oYear+'. Nomor reguler berikutnya tidak berubah.':'Isi nomor induk yang sudah terbit di tahun '+oYear+'.'):'Nomor urut '+oSeq+' untuk tahun '+oYear+(oSeq===1?' (nomor kembali ke 1 di awal tahun)':'')}. Nomor final dipastikan database saat disimpan.</small></label>
   <label className="field wide check"><input type="checkbox" checked={oForm.insertion} onChange={e=>setOForm({...oForm,insertion:e.target.checked,parent_no:''})}/><span>Surat sisipan (menyisipkan nomor yang sudah lalu, contoh 100.1)</span></label>
   {oForm.insertion&&<Field label="Sisipkan setelah nomor urut *" wide><input type="number" min={1} value={oForm.parent_no} placeholder="contoh: 100" onChange={e=>setOForm({...oForm,parent_no:e.target.value})}/><small>Akhiran .1, .2, dan seterusnya diberikan otomatis. Nomor induk harus sudah terbit di tahun {oYear}.</small></Field>}
   <div className="field wide"><span>Kode Klasifikasi *</span><ClassificationPicker value={oForm.classification_code} items={classItems} loadError={classError} onChange={code=>setOForm(f=>({...f,classification_code:code}))}/></div>
   <Field label="Tanggal Surat *"><input type="date" value={oForm.letter_date} onChange={e=>setOForm({...oForm,letter_date:e.target.value})}/></Field>
   <Field label="Jenis Naskah *"><select value={oForm.doc_type} onChange={e=>setOForm({...oForm,doc_type:e.target.value as DocType})}>{DOC_TYPES.map(d=><option key={d.code} value={d.code}>{d.code} – {d.label}</option>)}</select></Field>
   <Field label="Pengelola / Seksi *" wide><select value={oForm.manager_id} onChange={e=>setOForm({...oForm,manager_id:e.target.value})}><option value="" disabled>Pilih pengelola / seksi</option>{managers.map(m=><option key={m.id} value={String(m.id)}>{m.name}</option>)}</select></Field>
   <Field label="Perihal *" wide><textarea rows={3} value={oForm.subject} onChange={e=>setOForm({...oForm,subject:e.target.value})}/></Field>
   <Field label="Tujuan Surat *" wide><input value={oForm.destination} onChange={e=>setOForm({...oForm,destination:e.target.value})}/></Field>
   <Field label="Unggah File Surat (Opsional)" wide><input type="file" accept="application/pdf" onChange={e=>setOFile(e.target.files?.[0]||null)}/><small>PDF hasil scan surat, maksimal 5 MB.</small></Field>
  </div><div className="modalfoot"><button className="secondary" disabled={oSaving} onClick={()=>setOModal(false)}>Batal</button><button className="primary" disabled={oSaving} onClick={saveOutgoing}><FilePlus2 size={17}/> {oSaving?'Menyimpan...':'Simpan Surat'}</button></div></div></div>}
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

type OutgoingForm={letter_date:string;classification_code:string;doc_type:DocType;manager_id:string;subject:string;destination:string;insertion:boolean;parent_no:string};
function emptyOutgoing():OutgoingForm{return {letter_date:localISO(new Date()),classification_code:'',doc_type:'KH',manager_id:'',subject:'',destination:'',insertion:false,parent_no:''};}
function errMsg(e:unknown):string{return e&&typeof e==='object'&&'message' in e?String((e as {message:unknown}).message):String(e);}
const sampleOutgoing:OutgoingLetter[]=[
 {id:'out-1',letter_year:2026,seq_no:3,letter_no:buildLetterNo('400.10.2','ARH',3,2026),classification_code:'400.10.2',doc_type:'ARH',letter_date:'2026-12-09',manager_id:3,subject:'Arahan penyampaian data kependudukan desa',destination:'Seluruh Kepala Desa',sub_no:null,is_insertion:false,file_path:null,status:'Terbit',cancel_reason:null,cancelled_at:null,created_at:'2026-12-09T03:00:00Z'},
 {id:'out-2',letter_year:2026,seq_no:2,letter_no:buildLetterNo('400.10.1','KRP',2,2026),classification_code:'400.10.1',doc_type:'KRP',letter_date:'2026-12-05',manager_id:2,subject:'Permohonan narasumber kegiatan pemberdayaan',destination:'Dinas Pemberdayaan Masyarakat dan Desa',sub_no:null,is_insertion:false,file_path:null,status:'Terbit',cancel_reason:null,cancelled_at:null,created_at:'2026-12-05T03:00:00Z'},
 {id:'out-3',letter_year:2026,seq_no:1,letter_no:buildLetterNo('000.1.5','KH',1,2026),classification_code:'000.1.5',doc_type:'KH',letter_date:'2026-12-02',manager_id:1,subject:'Undangan rapat koordinasi bulanan',destination:'Kepala Desa Sampung',sub_no:null,is_insertion:false,file_path:null,status:'Terbit',cancel_reason:null,cancelled_at:null,created_at:'2026-12-02T03:00:00Z'}
];
const MONTHS=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];

function OutgoingTable({rows,managerName,actions,onCancel,onOpenFile,onAttach}:{rows:OutgoingLetter[];managerName:(id:number)=>string;actions:boolean;onCancel?:(l:OutgoingLetter)=>void;onOpenFile?:(l:OutgoingLetter)=>void;onAttach?:(l:OutgoingLetter,f:File)=>void}){
 return <div className="tablewrap"><table><thead><tr><th>Nomor Naskah</th><th>Tanggal Surat</th><th>Perihal</th><th>Tujuan</th><th>Pengelola</th><th>Status</th>{actions&&<th>Aksi</th>}</tr></thead><tbody>{rows.length===0?<tr><td colSpan={actions?7:6} className="empty">Belum ada data surat keluar yang sesuai.</td></tr>:rows.map(l=><tr key={l.id}><td><b>{l.letter_no}</b><small className="subline">No. urut {seqLabel(l)}{l.is_insertion?' · sisipan':''}</small></td><td>{fmt(l.letter_date)}</td><td className="subject">{l.subject}</td><td className="sender">{l.destination}</td><td className="sender">{managerName(l.manager_id)}</td><td><span className={'status '+(l.status==='Terbit'?'done':'cancelled')}>{l.status}</span>{l.cancel_reason&&<small className="subline">{l.cancel_reason}</small>}</td>{actions&&<td><div className="actions">{l.file_path&&<button title="Buka file PDF" onClick={()=>onOpenFile?.(l)}><FileText size={16}/></button>}{!l.file_path&&l.status==='Terbit'&&<label title="Unggah file PDF" className="iconbtn filelabel"><Plus size={16}/><input type="file" accept="application/pdf" hidden onChange={e=>{const f=e.target.files?.[0];if(f)onAttach?.(l,f);e.target.value='';}}/></label>}{l.status==='Terbit'&&<button className="danger" title="Batalkan surat" onClick={()=>onCancel?.(l)}><Ban size={16}/></button>}</div></td>}</tr>)}</tbody></table></div>;
}

function OutgoingRegister(p:{rows:OutgoingLetter[];years:number[];year:number;setYear:(y:number)=>void;managers:Manager[];manager:string;setManager:(v:string)=>void;status:string;setStatus:(v:string)=>void;query:string;setQuery:(v:string)=>void;managerName:(id:number)=>string;onAdd:()=>void;onPrint:()=>void;onExport:()=>void;onCancel:(l:OutgoingLetter)=>void;onOpenFile:(l:OutgoingLetter)=>void;onAttach:(l:OutgoingLetter,f:File)=>void}){
 return <div className="panel listing"><div className="panel-head"><div><h3>Seluruh Surat Keluar</h3><p>{p.rows.length} data ditemukan</p></div><div style={{display:'flex',gap:'8px',alignItems:'center',flexWrap:'wrap'}}><button className="secondary" onClick={p.onPrint}><Printer size={17}/> Cetak Laporan PDF</button><button className="secondary" onClick={p.onExport}><ArrowDownToLine size={17}/> Ekspor Excel</button><button className="primary" onClick={p.onAdd}><Plus size={17}/> Catat Surat Keluar</button></div></div>
 <div className="toolbar"><div className="search"><Search size={17}/><input placeholder="Cari nomor naskah, perihal, atau tujuan..." value={p.query} onChange={e=>p.setQuery(e.target.value)}/></div>
  <div className="selectwrap"><CalendarDays size={16}/><select value={p.year} onChange={e=>p.setYear(Number(e.target.value))}>{p.years.map(y=><option key={y} value={y}>{y}</option>)}</select><ChevronDown size={15}/></div>
  <div className="selectwrap"><ListFilter size={16}/><select value={p.manager} onChange={e=>p.setManager(e.target.value)}><option value="">Semua pengelola</option>{p.managers.map(m=><option key={m.id} value={String(m.id)}>{m.name}</option>)}</select><ChevronDown size={15}/></div>
  <div className="selectwrap"><select value={p.status} onChange={e=>p.setStatus(e.target.value)}><option>Semua status</option><option>Terbit</option><option>Dibatalkan</option></select><ChevronDown size={15}/></div></div>
 <OutgoingTable rows={p.rows} managerName={p.managerName} actions onCancel={p.onCancel} onOpenFile={p.onOpenFile} onAttach={p.onAttach}/>
 <p style={{fontSize:'11px',color:'#8997a8',margin:'14px 0 0'}}>Surat salah input tidak dihapus, melainkan dibatalkan. Nomornya tetap terpakai dan tidak diterbitkan ulang.</p></div>;
}

function OutgoingDashboard({letters,outgoing,managers,years,onSeeAll,managerName}:{letters:Letter[];outgoing:OutgoingLetter[];managers:Manager[];years:number[];onSeeAll:()=>void;managerName:(id:number)=>string}){
 const [year,setYear]=useState<number>(new Date().getFullYear()); const [mgr,setMgr]=useState('');
 const issued=outgoing.filter(l=>l.status==='Terbit'&&l.letter_year===year);
 const shown=issued.filter(l=>!mgr||String(l.manager_id)===mgr);
 const inc:number[]=Array(12).fill(0); const out:number[]=Array(12).fill(0);
 letters.forEach(l=>{const d=l.received_date||'';if(Number(d.slice(0,4))===year){const m=Number(d.slice(5,7));if(m>=1&&m<=12)inc[m-1]++;}});
 shown.forEach(l=>{const m=Number(l.letter_date.slice(5,7));if(m>=1&&m<=12)out[m-1]++;});
 const max=Math.max(1,...inc,...out);
 const per=managers.map(m=>({m,n:issued.filter(l=>l.manager_id===m.id).length})); const pmax=Math.max(1,...per.map(x=>x.n));
 const latest=[...shown].sort((a,b)=>b.letter_date.localeCompare(a.letter_date)||b.seq_no-a.seq_no||(b.sub_no??0)-(a.sub_no??0)).slice(0,5);
 return <div style={{marginBottom:'22px'}}>
  <div className="periodbar"><span className="periodlabel"><CalendarDays size={14}/> Statistik Surat Keluar</span>
   <div className="selectwrap" style={{background:'#fff'}}><select value={year} onChange={e=>setYear(Number(e.target.value))}>{years.map(y=><option key={y} value={y}>Tahun {y}</option>)}</select><ChevronDown size={15}/></div>
   <div className="selectwrap" style={{background:'#fff'}}><select value={mgr} onChange={e=>setMgr(e.target.value)}><option value="">Semua pengelola</option>{managers.map(m=><option key={m.id} value={String(m.id)}>{m.name}</option>)}</select><ChevronDown size={15}/></div></div>
  <div className="two">
   <div className="panel"><div className="panel-head"><div><h3>Surat Masuk dan Keluar per Bulan</h3><p>Tahun {year} · {inc.reduce((a,b)=>a+b,0)} masuk, {out.reduce((a,b)=>a+b,0)} keluar{mgr?' ('+managerName(Number(mgr))+')':''}</p></div></div>
    <svg viewBox="0 0 560 190" width="100%" role="img" aria-label="Grafik surat masuk dan keluar per bulan">{MONTHS.map((mo,i)=>{const x=24+i*44;const h1=inc[i]/max*135;const h2=out[i]/max*135;return <g key={mo}><rect x={x} y={155-h1} width={16} height={h1} rx={2} fill="#1769aa"/><rect x={x+18} y={155-h2} width={16} height={h2} rx={2} fill="#16835d"/><text x={x+17} y={174} fontSize={10} textAnchor="middle" fill="#718096">{mo}</text></g>;})}</svg>
    <div className="chartlegend"><span style={{['--c' as string]:'#1769aa'}}>Surat masuk</span><span style={{['--c' as string]:'#16835d'}}>Surat keluar</span></div></div>
   <div className="panel"><div className="panel-head"><div><h3>Rekap Surat Keluar per Pengelola</h3><p>Tahun {year}</p></div></div>{per.map(x=><div className="rb" key={x.m.id}><em>{x.m.name}</em><i><u style={{width:(x.n/pmax*100)+'%'}}/></i><b>{x.n}</b></div>)}</div>
  </div>
  <div className="panel" style={{marginTop:'17px'}}><div className="panel-head"><div><h3>Surat Keluar Terbaru</h3><p>Tahun {year}</p></div><button className="textbtn" onClick={onSeeAll}>Lihat semua <span>→</span></button></div><OutgoingTable rows={latest} managerName={managerName} actions={false}/></div>
 </div>;
}

function OutgoingReportPrint({rows,year,managerLabel,managerName}:{rows:OutgoingLetter[];year:number;managerLabel:string;managerName:(id:number)=>string}){
 const cell={border:'1px solid #333',padding:'6px'} as const;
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
  <h2 style={{textAlign:'center',margin:'18px 0 4px'}}>LAPORAN REGISTER SURAT KELUAR</h2>
  <p style={{textAlign:'center',margin:'0 0 16px'}}>Tahun {year} · {managerLabel}</p>
  <table style={{width:'100%',borderCollapse:'collapse',fontSize:'10pt'}}>
   <thead><tr>{['No.','Nomor Naskah','Tanggal Surat','Perihal','Tujuan','Pengelola','Status'].map(h=><th key={h} style={{...cell,textAlign:'center'}}>{h}</th>)}</tr></thead>
   <tbody>{rows.length===0?<tr><td colSpan={7} style={{...cell,textAlign:'center'}}>Belum ada data surat keluar.</td></tr>:rows.map(l=><tr key={l.id}>
    <td style={{...cell,textAlign:'center'}}>{seqLabel(l)}</td><td style={cell}><b>{l.letter_no}</b></td><td style={cell}>{fmt(l.letter_date)}</td><td style={cell}>{l.subject}</td><td style={cell}>{l.destination}</td><td style={cell}>{managerName(l.manager_id)}</td><td style={cell}>{l.status}</td></tr>)}</tbody>
  </table>
  <p style={{textAlign:'right',marginTop:'18px'}}>Sampung, {new Date().toLocaleDateString('id-ID',{day:'2-digit',month:'long',year:'numeric'})}</p>
 </div>;
}
