import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Escola Virtual — Plataforma EAD Multi-tenant',
  description: 'Plataforma EAD/LMS multi-tenant para escolas virtuais',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
