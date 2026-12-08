import type { Metadata } from 'next';
import { Archivo, Cormorant_Garamond, Inter, Jost } from 'next/font/google';
import type { ReactNode } from 'react';
import { CartDrawer, Footer, Header } from '../components/chrome';
import { Motion } from '../components/motion';
import './storefront.css';

const sans = Inter({ subsets: ['latin'], variable: '--font-sans-base' });
const ridlora = Archivo({ subsets: ['latin'], variable: '--font-ridlora-display' });
const morvikaDisplay = Cormorant_Garamond({ subsets: ['latin'], weight: ['400', '600'], variable: '--font-morvika-display' });
const morvikaText = Jost({ subsets: ['latin'], variable: '--font-morvika-text' });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? 'http://localhost:3000'),
  title: 'RIDLORA & MORVIKAFASHION',
  description: 'Premium casualwear from two independent labels, with a studio to design your own.',
  // Search engines stay out until real products are live and ALLOW_INDEXING=true.
  robots: process.env.ALLOW_INDEXING === 'true' ? undefined : { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const fonts = [sans, ridlora, morvikaDisplay, morvikaText].map((f) => f.variable).join(' ');
  return (
    <html lang="en-IN" className={fonts}>
      <body>
        <Motion>
          <Header />
          <main>{children}</main>
          <Footer />
          <CartDrawer />
        </Motion>
      </body>
    </html>
  );
}
