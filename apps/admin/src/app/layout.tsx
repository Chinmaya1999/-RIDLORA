import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Shell } from '../components/shell';
import './globals.css';

export const metadata: Metadata = { title: 'Admin', robots: { index: false, follow: false } };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN" style={{ ['--font-sans-base' as string]: 'system-ui, sans-serif' }}>
      <body><Shell>{children}</Shell></body>
    </html>
  );
}
