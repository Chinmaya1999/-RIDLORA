import 'server-only';
import type { ProductCard, ProductDetail } from '@platform/types';
import { connection } from 'next/server';

const API_URL = process.env.API_URL ?? 'http://localhost:4000/api/v1';

async function get(path: string): Promise<Response> {
  await connection(); // always render with live catalogue data
  return fetch(`${API_URL}${path}`, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
}

/** `null` means the catalogue could not be reached, which is different from being empty. */
export async function listProducts(params: Record<string, string | undefined>): Promise<ProductCard[] | null> {
  const query = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => !!e[1]));
  await connection();
  try {
    const response = await get(`/products?${query}`);
    return response.ok ? ((await response.json()) as ProductCard[]) : null;
  } catch {
    return null;
  }
}

export async function getProduct(section: string, slug: string): Promise<ProductDetail | undefined> {
  const response = await get(`/products/${encodeURIComponent(section)}/${encodeURIComponent(slug)}`);
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error(`Catalogue request failed: ${response.status}`);
  return (await response.json()) as ProductDetail;
}

export async function subscribeToNewsletter(email: string): Promise<boolean> {
  try {
    const response = await fetch(`${API_URL}/newsletter`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email }),
      signal: AbortSignal.timeout(8000),
    });
    return response.ok;
  } catch {
    return false;
  }
}
