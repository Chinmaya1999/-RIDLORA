'use client';

import { COLOUR_CODES, type ColourCode, type ProductDetail, type SizeCode } from '@platform/types';
import { useEffect, useState } from 'react';
import { api } from '../lib/client';
import { Editor, type EditorStart } from './editor';

interface Saved { id: string; name: string; brand: string; slug: string; colour: ColourCode; size: SizeCode; assets: { id: string; url: string }[]; document: { surfaces: { placement: string; layers: unknown[] }[] } }

export function Studio({ products, query }: { products: ProductDetail[]; query: { product?: string; colour?: string; template?: string; edit?: string } }) {
  const initial: EditorStart = { product: query.product, template: query.template, colour: COLOUR_CODES.find((c) => c === query.colour) };
  const [start, setStart] = useState<EditorStart | null>(query.edit ? null : initial);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    if (!query.edit) return;
    api<Saved[]>('/account/designs').then((designs) => {
      const d = designs.find((x) => x.id === query.edit);
      if (!d) return setProblem('Sign in to the account that saved this design.');
      setStart({
        product: `${d.brand}/${d.slug}`, colour: d.colour, size: d.size, name: d.name, assets: d.assets,
        surfaces: Object.fromEntries(d.document.surfaces.map((s) => [s.placement, s.layers])) as EditorStart['surfaces'],
      });
    }).catch((e: Error) => setProblem(e.message));
  }, [query.edit]);

  if (problem) return <p className="py-24 text-center">{problem}</p>;
  if (!start) return <p className="py-24 text-center text-muted">Opening your design…</p>;
  return <Editor products={products} start={start} />;
}
