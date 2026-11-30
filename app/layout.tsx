import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AppShell } from '@/ui/AppShell';

export const metadata: Metadata = {
  title: 'K-Agency Story',
  description: 'Game web pixel art simulasi manajemen agensi K-pop.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#1b1429',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
