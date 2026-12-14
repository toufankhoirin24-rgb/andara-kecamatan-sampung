'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Archive, Eye, EyeOff, FileText, Lock, Mail } from 'lucide-react';
import { supabase, hasSupabase } from '@/lib/supabase';
import { authMessage } from '@/lib/auth';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(hasSupabase);

  // Jika sudah punya sesi Supabase, langsung ke dashboard.
  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      if (data.session) router.replace('/');
      else setChecking(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) router.replace('/');
    });
    return () => { alive = false; subscription.unsubscribe(); };
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    // Mode demo lokal: Supabase belum dikonfigurasi, langsung buka dashboard demo.
    if (!supabase) { router.push('/'); return; }
    if (!email.trim() || !password) { setError('Isi email dan kata sandi terlebih dahulu.'); return; }
    setBusy(true); setError('');
    try {
      const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (err) setError(authMessage(err.message));
      else router.replace('/');
    } catch {
      setError('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
    }
    setBusy(false);
  }

  if (checking) return <main className="loginpage splash"><div className="brandmark loginmark">A</div><p>Memuat ANDARA...</p></main>;

  return (
    <main className="loginpage">
      <div className="loginshell">
        <aside className="loginside">
          <div className="loginside-top">
            <img src="/logo-ponorogo.png" alt="Logo Kabupaten Ponorogo" className="loginlogo" />
            <div><b>ANDARA</b><small>Kecamatan Sampung</small></div>
          </div>
          <div className="loginside-body">
            <h2>Administrasi Naskah dan Disposisi Terpadu.</h2>
            <p>Catat surat masuk, lembar disposisi Camat, dan arsipkan semuanya dalam satu aplikasi.</p>
            <ul>
              <li><Mail size={16} /> Pencatatan Surat Masuk</li>
              <li><FileText size={16} /> Lembar Disposisi</li>
              <li><Archive size={16} /> Arsip dan Laporan</li>
            </ul>
          </div>
          <small className="loginside-foot">© 2026 Kecamatan Sampung · Pemerintah Kabupaten Ponorogo</small>
        </aside>

        <form className="loginform" onSubmit={submit} noValidate>
          <div className="eyebrow">SELAMAT DATANG</div>
          <h1>Masuk ke ANDARA</h1>
          <p>Gunakan akun petugas yang didaftarkan oleh administrator.</p>

          {!hasSupabase && (
            <div className="demobanner" role="note">
              <b>Mode demo lokal</b>
              <span>Supabase belum dikonfigurasi, jadi halaman ini hanya pratinjau. Tombol Masuk membuka dashboard demo tanpa verifikasi. Isi <code>.env.local</code> agar login terhubung ke database.</span>
            </div>
          )}

          <label className="field"><span>Email</span>
            <div className="inputicon"><Mail size={16} />
              <input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} placeholder="nama@instansi.go.id" />
            </div>
          </label>
          <label className="field"><span>Kata sandi</span>
            <div className="inputicon"><Lock size={16} />
              <input type={showPwd ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Masukkan kata sandi" style={{ paddingRight: '40px' }} />
              <button type="button" className="eye" onClick={() => setShowPwd(v => !v)} aria-label={showPwd ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} title={showPwd ? 'Sembunyikan' : 'Tampilkan'}>
                {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>

          {error && <div className="autherror" role="alert">{error}</div>}
          <button className="primary loginbutton" type="submit" disabled={busy}>{busy ? 'Memproses...' : hasSupabase ? 'Masuk' : 'Masuk (Demo)'}</button>
          <small className="loginhelp">Lupa kata sandi? Hubungi administrator ANDARA.</small>
          <div className="loginconn"><span className={'connection ' + (hasSupabase ? 'connected' : 'local')}>{hasSupabase ? '● Supabase terhubung' : '● Mode demo lokal'}</span></div>
          {!hasSupabase && <Link href="/" className="loginback">Lewati, langsung ke dashboard demo →</Link>}
        </form>
      </div>
    </main>
  );
}
