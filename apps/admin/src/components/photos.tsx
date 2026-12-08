'use client';

import { GARMENT_COLOURS } from '@platform/shared';
import { COLOUR_CODES, type ColourCode } from '@platform/types';
import { useState } from 'react';

export interface Draft { id: string; file: File; url: string; colour: ColourCode | '' }

/** Shrinks a picture and re-saves it as JPEG, which also drops camera location data. */
async function prepare(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error(`${file.name} could not be read. Use a JPG, PNG or WebP picture.`);
  });
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not prepare the picture'))), 'image/jpeg', 0.88));
}

/** Uploads the chosen pictures one by one and returns what the product needs. */
export async function uploadPhotos(drafts: Draft[]) {
  const photos: { key: string; colour: ColourCode | null }[] = [];
  for (const draft of drafts) {
    const response = await fetch('/api/v1/admin/images', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: await prepare(draft.file) });
    const data = (await response.json().catch(() => ({}))) as { key?: string; message?: string };
    if (!response.ok || !data.key) throw new Error(`${draft.file.name}: ${data.message ?? 'upload failed'}`);
    photos.push({ key: data.key, colour: draft.colour || null });
  }
  return photos;
}

export function PhotoPicker({ drafts, onChange }: { drafts: Draft[]; onChange: (drafts: Draft[]) => void }) {
  const [over, setOver] = useState(false);
  const add = (files: FileList | null) => {
    const chosen = [...(files ?? [])].filter((f) => f.type.startsWith('image/'));
    onChange([...drafts, ...chosen.map((file) => ({ id: `${file.name}-${file.size}-${Math.random()}`, file, url: URL.createObjectURL(file), colour: '' as const }))].slice(0, 20));
  };
  return (
    <div>
      <label
        className={`block cursor-pointer border-2 border-dashed p-5 text-center text-sm ${over ? 'border-ink bg-surface' : 'border-line'}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
      >
        Choose photos or drag them here
        <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
      </label>
      {drafts.length > 0 && (
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {drafts.map((d, i) => (
            <li key={d.id} className="border border-line p-2 text-xs">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={d.url} alt={d.file.name} className="aspect-[4/5] w-full object-cover" />
              {i === 0 && <p className="mt-1 font-medium">Main photo</p>}
              <select value={d.colour} aria-label={`Colour in photo ${i + 1}`} className="input mt-1 w-full" onChange={(e) => onChange(drafts.map((x) => (x.id === d.id ? { ...x, colour: e.target.value as ColourCode | '' } : x)))}>
                <option value="">Any colour</option>
                {COLOUR_CODES.map((c) => <option key={c} value={c}>{GARMENT_COLOURS[c].name}</option>)}
              </select>
              <div className="mt-1 flex justify-between">
                <button type="button" className="underline" disabled={i === 0} onClick={() => onChange([d, ...drafts.filter((x) => x.id !== d.id)])}>Make main</button>
                <button type="button" className="text-red-700 underline" onClick={() => { URL.revokeObjectURL(d.url); onChange(drafts.filter((x) => x.id !== d.id)); }}>Remove</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
