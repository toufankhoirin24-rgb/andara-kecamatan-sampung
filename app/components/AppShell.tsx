'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { supabase, hasSupabase } from '@/lib/supabase';
import { fetchRole, canOpen, homePage, type AppRole } from '@/lib/roles';
import {
  Archive,
  LayoutDashboard,
  Mail,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';

type PageKey = 'dashboard' | 'letters' | 'outgoing' | 'archive' | 'whatsapp';

export default function AppShell({
  pageKey,
  title,
  crumb,
  notice,
  onClearNotice,
  children,
}: {
  pageKey: PageKey;
  title: string;
  crumb: string;
  notice?: string;
  onClearNotice?: () => void;
  children: (ctx: { role: AppRole; userEmail: string }) => React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [authReady, setAuthReady] = useState(!hasSupabase);
  const [userEmail, setUserEmail] = useState('');
  const [role, setRole] = useState<AppRole | null>(hasSupabase ? null : 'admin');
  const [roleError, setRoleError] = useState('');
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem('andara-sidebar') === '1');
    } catch {}
  }, []);

  function toggleSidebar() {
    setCollapsed((v) => {
      const n = !v;
      try {
        localStorage.setItem('andara-sidebar', n ? '1' : '0');
      } catch {}
      return n;
    });
  }

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setUserEmail(data.session?.user.email || '');
      setAuthReady(true);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user.email || '');
      setAuthReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (hasSupabase && authReady && !userEmail) router.replace('/login');
  }, [authReady, userEmail, router]);

  useEffect(() => {
    if (!hasSupabase || !authReady || !userEmail) return;
    let live = true;
    setRole(null);
    fetchRole().then((r) => {
      if (!live) return;
      setRoleError(r.error || '');
      setRole(r.role);
      if (r.role !== 'none' && !canOpen(r.role, pageKey)) {
        const home = homePage(r.role);
        router.replace(home === 'outgoing' ? '/surat-keluar' : '/');
      }
    });
    return () => {
      live = false;
    };
  }, [authReady, userEmail, pageKey, router]);

  async function logout() {
    if (supabase) await supabase.auth.signOut();
  }

  if (hasSupabase && (!authReady || !userEmail || role === null)) {
    return (
      <main className="loginpage splash">
        <div className="brandmark loginmark">A</div>
        <p>Memuat ANDARA...</p>
      </main>
    );
  }

  if (role === 'none') {
    return (
      <main className="loginpage splash">
        <div className="brandmark loginmark">A</div>
        <h2>Akun belum diberi akses</h2>
        <p>{roleError || 'Akun ini belum memiliki hak akses ke ANDARA. Hubungi administrator.'}</p>
        <p>
          <small>{userEmail}</small>
        </p>
        <button className="primary" onClick={logout}>
          Keluar
        </button>
      </main>
    );
  }

  return (
    <main className="shell">
      <aside className={'sidebar' + (collapsed ? ' collapsed' : '')}>
        <button
          className="sidebar-toggle"
          onClick={toggleSidebar}
          title={collapsed ? 'Perluas menu' : 'Minimize menu'}
          aria-label="Toggle sidebar"
        >
          {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
        </button>

        <div className="brand">
          <div className="brandmark">
            <img
              src="/logo-ponorogo.png"
              alt="Logo Kabupaten Ponorogo"
              style={{ width: '26px', height: '26px', maxWidth: '26px', maxHeight: '26px', objectFit: 'contain' }}
            />
          </div>
          <div className="leading-none">
            <div>
              <b>ANDARA</b>
              <small>Kecamatan Sampung</small>
            </div>
          </div>
        </div>

        <div className="navlabel">MENU UTAMA</div>

        {role === 'admin' && (
          <Link href="/" title="Dashboard" className={pathname === '/' ? 'nav active' : 'nav'}>
            <LayoutDashboard size={18} /> Dashboard
          </Link>
        )}
        {role === 'admin' && (
          <Link
            href="/surat-masuk"
            title="Surat Masuk"
            className={pathname === '/surat-masuk' ? 'nav active' : 'nav'}
          >
            <Mail size={18} /> Surat Masuk
          </Link>
        )}
        <Link
          href="/surat-keluar"
          title="Surat Keluar"
          className={pathname === '/surat-keluar' ? 'nav active' : 'nav'}
        >
          <Send size={18} /> Surat Keluar
        </Link>
        {role === 'admin' && (
          <Link
            href="/arsip-disposisi"
            title="Arsip Disposisi"
            className={pathname === '/arsip-disposisi' ? 'nav active' : 'nav'}
          >
            <Archive size={18} /> Arsip Disposisi
          </Link>
        )}
        {role === 'admin' && (
          <Link
            href="/riwayat-whatsapp"
            title="Riwayat Pengiriman WhatsApp"
            className={pathname === '/riwayat-whatsapp' ? 'nav active' : 'nav'}
          >
            <MessageCircle size={18} /> Riwayat WhatsApp
          </Link>
        )}

        <div className="sidebar-bottom">
          <div className="secure">
            <ShieldCheck size={17} />
            <span>
              <b>Administrasi Surat</b>
              <small>Lingkungan Kecamatan</small>
            </span>
          </div>
          <small className="version">ANDARA v1.0 · 2026</small>
        </div>
      </aside>

      <section className="main">
        <header className="topbar">
          <div>
            <div className="crumb">
              Kecamatan Sampung <span>/</span> {crumb}
            </div>
            <h1>{title}</h1>
          </div>
          <div className="topright">
            <span className={'connection ' + (hasSupabase ? 'connected' : 'local')}>
              {hasSupabase ? '● Supabase terhubung' : '● Mode demo lokal'}
            </span>
            {role === 'outgoing_only' && <span className="connection local">Akses: Surat Keluar</span>}
            <div
              className="avatar"
              title={hasSupabase ? 'Keluar' + (userEmail ? ' (' + userEmail + ')' : '') : 'Lihat halaman login (demo)'}
              onClick={hasSupabase ? logout : () => router.push('/login')}
              style={{ cursor: 'pointer' }}
            >
              ↪
            </div>
          </div>
        </header>

        {notice && (
          <div className="notice" onClick={onClearNotice}>
            {notice}
            <X size={15} />
          </div>
        )}

        {children({ role: role || 'admin', userEmail })}

        <footer>
          © 2026 Kecamatan Sampung · ANDARA <span>Data Administrasi Naskah Terpadu</span>
        </footer>
      </section>
    </main>
  );
}