import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'ANDARA | Kecamatan Sampung', description: 'Administrasi Naskah dan Disposisi Terpadu untuk pencatatan surat masuk dan lembar disposisi Camat Kecamatan Sampung.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="id"><body>{children}</body></html>; }
