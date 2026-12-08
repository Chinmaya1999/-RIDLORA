'use client';

import { BRANDS, GARMENTS, GARMENT_COLOURS, formatINR } from '@platform/shared';
import { BRAND_CODES, GARMENT_TYPES, SIZE_CODES, type ColourCode } from '@platform/types';
import { Button } from '@platform/ui';
import { type FormEvent, Fragment, useState } from 'react';
import { type Draft, PhotoPicker, uploadPhotos } from '../../components/photos';
import { api, run, useData } from '../../lib/client';

interface Product {
  id: string; name: string; brand: string; category: string; price: number; salePrice: number | null; status: string; featured: boolean; isSample: boolean;
  photos: { id: string; url: string; colour: ColourCode | null; concept: boolean }[];
  stock: { inventoryId: string; sku: string; colour: ColourCode; size: string; onHand: number; reserved: number }[];
}

const toPaise = (rupees: string) => Math.round(Number(rupees) * 100);

export default function Products() {
  const { data, error, reload } = useData<Product[]>('/admin/products');
  const [open, setOpen] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [extra, setExtra] = useState<Draft[]>([]);
  const [gallery, setGallery] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function addPhotos(id: string) {
    setBusy(true);
    await run(async () => api(`/admin/products/${id}/photos`, { body: { photos: await uploadPhotos(extra) } }), async () => { setExtra([]); await reload(); });
    setBusy(false);
  }
  const patch = (id: string, body: object) => run(() => api(`/admin/products/${id}`, { method: 'PATCH', body }), reload);

  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    if (drafts.length < 2) return alert('Add at least 2 photos of the product.');
    setBusy(true);
    await run(async () => api('/admin/products', {
      body: {
        photos: await uploadPhotos(drafts),
        brand: f.get('brand'), category: f.get('category'), name: f.get('name'), description: f.get('description'),
        fabricDetails: f.get('fabric') || undefined, careDetails: f.get('care') || undefined,
        price: toPaise(String(f.get('price'))), sizes: f.getAll('sizes'),
      },
    }), async () => { form.reset(); setDrafts([]); setCreating(false); await reload(); });
    setBusy(false);
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Products and stock</h1>
        <Button onClick={() => setCreating(!creating)}>{creating ? 'Close' : 'New product'}</Button>
      </div>
      {creating && (
        <form onSubmit={create} className="grid gap-3 border border-line bg-raised p-4 sm:grid-cols-2">
          <select name="brand" className="input" aria-label="Brand">{BRAND_CODES.map((b) => <option key={b} value={BRANDS[b].slug}>{BRANDS[b].name}</option>)}</select>
          <select name="category" className="input" aria-label="Category">{GARMENT_TYPES.map((g) => <option key={g} value={GARMENTS[g].slug}>{GARMENTS[g].name}</option>)}</select>
          <input name="name" required minLength={3} placeholder="Product name" aria-label="Name" className="input" />
          <input name="price" required type="number" min={1} step="0.01" placeholder="Price ₹ (incl. GST)" aria-label="Price" className="input" />
          <textarea name="description" required minLength={10} placeholder="Description" aria-label="Description" className="input !h-24 py-2 sm:col-span-2" />
          <input name="fabric" placeholder="Fabric" aria-label="Fabric" className="input" />
          <input name="care" placeholder="Care" aria-label="Care" className="input" />
          <fieldset className="flex flex-wrap gap-3 text-sm sm:col-span-2"><legend>Sizes</legend>{SIZE_CODES.map((s) => <label key={s}><input type="checkbox" name="sizes" value={s} defaultChecked /> {s}</label>)}</fieldset>
          <fieldset className="sm:col-span-2">
            <legend className="mb-2 text-sm">Photos: at least 2, up to 20. The first is the main photo.</legend>
            <PhotoPicker drafts={drafts} onChange={setDrafts} />
          </fieldset>
          <p className="text-xs text-muted sm:col-span-2">Created in all five colours, as a draft with zero stock. Add stock, then publish.</p>
          <Button type="submit" disabled={busy || drafts.length < 2}>{busy ? 'Uploading…' : drafts.length < 2 ? `Add ${2 - drafts.length} more photo${drafts.length ? '' : 's'}` : 'Create product'}</Button>
        </form>
      )}
      {error && <p className="text-red-700">{error}</p>}
      <div className="overflow-x-auto border border-line bg-raised">
        <table className="w-full text-left text-sm">
          <thead><tr className="border-b border-line">{['Product', 'Photos', 'Price', 'Sale', 'Status', 'Featured', 'Available', ''].map((h) => <th key={h} className="px-3 py-2">{h}</th>)}</tr></thead>
          <tbody>
            {data?.map((p) => (
              <Fragment key={p.id}>
                <tr className="border-b border-line">
                  <td className="px-3 py-2">{p.name}<br /><span className="text-xs text-muted">{p.brand} · {p.category}</span>
                    {p.isSample && <><br /><button type="button" className="text-xs text-amber-700 underline" onClick={() => confirm('Mark as a real product? Check name, price and stock first.') && patch(p.id, { isSample: false })}>Sample: mark as real</button></>}
                  </td>
                  <td className="px-3 py-2">
                    <button type="button" className="flex items-center gap-2 underline" onClick={() => { setGallery(gallery === p.id ? null : p.id); setExtra([]); }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {p.photos[0] && <img src={p.photos[0].url} alt="" className="h-12 w-10 object-cover" />}
                      <span className={p.photos.length < 2 ? 'text-red-700' : ''}>{p.photos.length}</span>
                    </button>
                  </td>
                  <td className="px-3 py-2"><button type="button" className="underline" onClick={() => { const v = prompt('Price in rupees', String(p.price / 100)); if (v) void patch(p.id, { basePrice: toPaise(v) }); }}>{formatINR(p.price)}</button></td>
                  <td className="px-3 py-2"><button type="button" className="underline" onClick={() => { const v = prompt('Sale price in rupees (blank to remove)', p.salePrice ? String(p.salePrice / 100) : ''); if (v !== null) void patch(p.id, { salePrice: v ? toPaise(v) : null }); }}>{p.salePrice ? formatINR(p.salePrice) : 'Set'}</button></td>
                  <td className="px-3 py-2"><select className="input" value={p.status} aria-label="Status" onChange={(e) => patch(p.id, { status: e.target.value })}>{['DRAFT', 'ACTIVE', 'ARCHIVED'].map((s) => <option key={s}>{s}</option>)}</select></td>
                  <td className="px-3 py-2"><input type="checkbox" checked={p.featured} aria-label="Featured" onChange={(e) => patch(p.id, { featured: e.target.checked })} /></td>
                  <td className="px-3 py-2">{p.stock.reduce((n, s) => n + s.onHand - s.reserved, 0)}</td>
                  <td className="px-3 py-2"><button type="button" className="underline" onClick={() => setOpen(open === p.id ? null : p.id)}>{open === p.id ? 'Hide stock' : 'Edit stock'}</button></td>
                </tr>
                {gallery === p.id && (
                  <tr className="border-b border-line"><td colSpan={8} className="space-y-3 p-3">
                    {p.photos.length === 0 && <p className="text-sm text-muted">No photos yet. Add at least 2 before publishing.</p>}
                    <ul className="flex flex-wrap gap-3">
                      {p.photos.map((photo, i) => (
                        <li key={photo.id} className="w-28 text-xs">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={photo.url} alt={`Photo ${i + 1}`} className="aspect-[4/5] w-full object-cover" />
                          <p className="mt-1">{photo.colour ? GARMENT_COLOURS[photo.colour].name : 'Any colour'}{photo.concept && ' · concept'}</p>
                          <div className="flex justify-between">
                            <button type="button" className="underline disabled:opacity-40" disabled={i === 0} onClick={() => run(() => api(`/admin/photos/${photo.id}/first`, { method: 'POST' }), reload)}>Main</button>
                            <button type="button" className="text-red-700 underline" onClick={() => confirm('Remove this photo?') && run(() => api(`/admin/photos/${photo.id}`, { method: 'DELETE' }), reload)}>Remove</button>
                          </div>
                        </li>
                      ))}
                    </ul>
                    <PhotoPicker drafts={extra} onChange={setExtra} />
                    {extra.length > 0 && <Button disabled={busy} onClick={() => addPhotos(p.id)}>{busy ? 'Uploading…' : `Upload ${extra.length}`}</Button>}
                  </td></tr>
                )}
                {open === p.id && (
                  <tr className="border-b border-line"><td colSpan={8} className="p-3">
                    <div className="grid gap-2 sm:grid-cols-3 xl:grid-cols-5">
                      {p.stock.map((s) => (
                        <label key={s.inventoryId} className="text-xs">{GARMENT_COLOURS[s.colour].name} · {s.size}{s.reserved > 0 && ` (${s.reserved} reserved)`}
                          <input type="number" min={0} className="input mt-1 w-full" defaultValue={s.onHand} key={s.onHand}
                            onBlur={(e) => { const v = Number(e.target.value); if (v !== s.onHand) void run(() => api(`/admin/inventory/${s.inventoryId}`, { method: 'PATCH', body: { onHand: v } }), reload); }} />
                        </label>
                      ))}
                    </div>
                  </td></tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
