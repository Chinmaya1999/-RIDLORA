import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { brandForSection } from '../../lib/sections';

export default async function BrandLayout({ children, params }: { children: ReactNode; params: Promise<{ section: string }> }) {
  const brand = brandForSection((await params).section);
  if (!brand) notFound();
  return <div data-brand={brand} className="min-h-svh">{children}</div>;
}
