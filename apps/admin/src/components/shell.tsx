'use client';

import { Button } from '@platform/ui';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import { api } from '../lib/client';

interface User { email: string; role: string; permissions: string[] }

const NAV = [['/', 'Overview', 'reports:read'], ['/orders', 'Orders', 'orders:read'], ['/products', 'Products & stock', 'products:read'], ['/marketing', 'Marketing', 'marketing:write'], ['/customers', 'Customers', 'customers:read']] as const;

export function Shell({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>();
  const [error, setError] = useState('');
  const path = usePathname();

  const load = () => api<{ user: User | null }>('/auth/me').then((r) => setUser(r.user)).catch(() => setUser(null));
  useEffect(() => { void load(); }, []);

  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    try {
      await api('/auth/login', { body: Object.fromEntries(new FormData(e.currentTarget)) });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (user === undefined) return <p className="p-10 text-muted">Loading…</p>;
  if (!user?.permissions.length) {
    return (
      <main className="mx-auto max-w-sm px-6 py-24">
        <h1 className="text-2xl font-semibold">Staff sign in</h1>
        {user && <p className="mt-3 text-sm text-red-700">{user.email} is not a staff account.</p>}
        <form onSubmit={login} className="mt-6 space-y-3">
          <input name="email" type="email" required placeholder="Email" aria-label="Email" className="input w-full" />
          <input name="password" type="password" required placeholder="Password" aria-label="Password" className="input w-full" />
          <p role="alert" className="min-h-5 text-sm text-red-700">{error}</p>
          <Button type="submit" className="w-full">Sign in</Button>
        </form>
        <p className="mt-6 text-xs text-muted">Create a staff account in the terminal: npm run admin:create -- you@example.com</p>
      </main>
    );
  }
  return (
    <div className="min-h-svh md:grid md:grid-cols-[220px_1fr]">
      <aside className="border-b border-line bg-[#111] p-4 text-white print:hidden md:border-b-0">
        <p className="mb-6 text-sm font-semibold tracking-widest">RIDLORA · MORVIKA</p>
        <nav className="flex flex-wrap gap-1 md:flex-col">
          {NAV.filter(([, , need]) => user.permissions.includes(need)).map(([href, label]) => (
            <Link key={href} href={href} className={`rounded px-3 py-2 text-sm ${path === href || (href !== '/' && path.startsWith(href)) ? 'bg-white text-black' : 'hover:bg-white/10'}`}>{label}</Link>
          ))}
        </nav>
        <p className="mt-6 text-xs break-all opacity-60">{user.email}<br />{user.role.replaceAll('_', ' ')}</p>
        <button type="button" className="mt-2 text-xs underline" onClick={async () => { await api('/auth/logout', { method: 'POST' }); setUser(null); }}>Sign out</button>
      </aside>
      <main className="min-w-0 p-5 md:p-8">{children}</main>
    </div>
  );
}

export function Table({ head, rows, empty = 'Nothing yet.' }: { head: string[]; rows: ReactNode[][]; empty?: string }) {
  if (!rows.length) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <div className="overflow-x-auto border border-line bg-raised">
      <table className="w-full text-left text-sm">
        <thead><tr className="border-b border-line">{head.map((h) => <th key={h} className="px-3 py-2 font-medium whitespace-nowrap">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-b border-line last:border-0">{r.map((c, j) => <td key={j} className="px-3 py-2 align-top">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
