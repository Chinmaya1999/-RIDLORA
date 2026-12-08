'use client';

import { type Layer, effectiveDpi, printQuality } from '@platform/design-engine';
import { BRANDS, CUSTOM_PRINT_SURCHARGE, GARMENTS, GARMENT_COLOURS, READY_DESIGNS, embroideryThreadFor, formatINR, printZones, type PrintZone } from '@platform/shared';
import { COLOUR_CODES, type ColourCode, type Placement, type ProductDetail, type SizeCode } from '@platform/types';
import { Button } from '@platform/ui';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type Area, FONTS, clamp, drawLayers, loadImage, measureText, prepareUpload, printFile, toBlob, uid } from '../lib/artwork';
import { api } from '../lib/client';
import { mockup } from '../lib/media';
import { useShop } from '../lib/store';

type Surfaces = Partial<Record<Placement, Layer[]>>;
interface Asset { id: string; url: string }

export interface EditorStart {
  product?: string;
  colour?: ColourCode;
  size?: SizeCode;
  template?: string;
  surfaces?: Surfaces;
  assets?: Asset[];
  name?: string;
}

const sectionOf = (p: ProductDetail) => BRANDS[p.brand].slug;
const keyOf = (p: ProductDetail) => `${sectionOf(p)}/${p.slug}`;

function templateSurfaces(id: string, zones: PrintZone[], colour: ColourCode): Surfaces {
  const design = READY_DESIGNS.find((d) => d.id === id);
  const zone = zones.find((z) => z.placement === design?.placement) ?? zones[0];
  if (!design || !zone) return {};
  const layers = design.lines.map((line) => {
    const base: Layer = {
      id: uid(), type: 'text', text: line.text, fontFamily: line.font, fontSizeMm: line.sizeMm, fill: embroideryThreadFor(colour), align: 'center',
      xMm: zone.widthMm / 2, yMm: zone.heightMm / 2 + line.offsetMm, widthMm: 0.001, heightMm: 0.001, rotationDeg: 0, opacity: 1,
    };
    return clamp(measureText(base as Extract<Layer, { type: 'text' }>), zone);
  });
  return { [zone.placement]: layers };
}

/** One print area: a canvas for the artwork, plus handles when active. */
function Zone({ zone, layers, images, version, active, preview, selected, onSelect, onActivate, onChange, onBegin }: {
  zone: PrintZone; layers: Layer[]; images: Map<string, HTMLImageElement>; version: number; active: boolean; preview: boolean; selected: string | null;
  onSelect: (id: string | null) => void; onActivate: () => void; onChange: (layer: Layer) => void; onBegin: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ mode: 'move' | 'resize' | 'rotate' | 'pinch'; start: Layer; x: number; y: number; distance: number; angle: number } | null>(null);
  const scale = width / zone.widthMm;

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = canvas.current;
    if (!element || !width) return;
    const ratio = Math.min(3, devicePixelRatio * 1.5);
    element.width = width * ratio;
    element.height = (width * ratio * zone.heightMm) / zone.widthMm;
    drawLayers(element.getContext('2d')!, layers, element.width / zone.widthMm, images);
  }, [layers, width, zone, images, version]);

  const centreOf = (layer: Layer) => {
    const rect = box.current!.getBoundingClientRect();
    const k = rect.width / zone.widthMm;
    return { x: rect.left + (layer.xMm + layer.widthMm / 2) * k, y: rect.top + (layer.yMm + layer.heightMm / 2) * k, k };
  };

  function begin(e: React.PointerEvent, layer: Layer, mode: 'move' | 'resize' | 'rotate') {
    e.stopPropagation();
    e.preventDefault();
    box.current!.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    onSelect(layer.id);
    onBegin();
    const c = centreOf(layer);
    gesture.current = { mode, start: layer, x: e.clientX, y: e.clientY, distance: Math.hypot(e.clientX - c.x, e.clientY - c.y) || 1, angle: Math.atan2(e.clientY - c.y, e.clientX - c.x) };
  }

  function scaled(layer: Layer, factor: number): Layer {
    const k = Math.min(20, Math.max(0.05, factor));
    const widthMm = layer.widthMm * k;
    const heightMm = layer.heightMm * k;
    const next = { ...layer, widthMm, heightMm, xMm: layer.xMm + (layer.widthMm - widthMm) / 2, yMm: layer.yMm + (layer.heightMm - heightMm) / 2 };
    return next.type === 'text' ? { ...next, fontSizeMm: (layer as { fontSizeMm: number }).fontSizeMm * k } : next;
  }

  function move(e: React.PointerEvent) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g) return;
    const points = [...pointers.current.values()];
    if (points.length === 2) {
      const [a, b] = points as [{ x: number; y: number }, { x: number; y: number }];
      const distance = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      if (g.mode !== 'pinch') {
        gesture.current = { ...g, mode: 'pinch', start: layers.find((l) => l.id === g.start.id) ?? g.start, distance, angle };
        return;
      }
      const turned = g.start.rotationDeg + ((angle - g.angle) * 180) / Math.PI;
      return onChange(clamp({ ...scaled(g.start, distance / g.distance), rotationDeg: ((turned + 540) % 360) - 180 }, zone));
    }
    const c = centreOf(g.start);
    if (g.mode === 'move') onChange(clamp({ ...g.start, xMm: g.start.xMm + (e.clientX - g.x) / c.k, yMm: g.start.yMm + (e.clientY - g.y) / c.k }, zone));
    if (g.mode === 'resize') onChange(clamp(scaled(g.start, Math.hypot(e.clientX - c.x, e.clientY - c.y) / g.distance), zone));
    if (g.mode === 'rotate') {
      let degrees = g.start.rotationDeg + ((Math.atan2(e.clientY - c.y, e.clientX - c.x) - g.angle) * 180) / Math.PI;
      degrees = ((degrees + 540) % 360) - 180;
      if (Math.abs(degrees) < 4) degrees = 0;
      onChange(clamp({ ...g.start, rotationDeg: degrees }, zone));
    }
  }

  function end(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId);
    if (!pointers.current.size) gesture.current = null;
  }

  return (
    <div
      ref={box}
      onPointerDown={(e) => {
        // A second finger on the area turns a drag into a pinch.
        if (gesture.current) {
          box.current!.setPointerCapture(e.pointerId);
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        } else {
          onActivate();
          onSelect(null);
        }
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      className={`absolute ${active && !preview ? 'z-10 outline-1 outline-dashed outline-sky-500' : preview ? '' : 'outline-1 outline-dashed outline-sky-500/30'}`}
      style={{ left: `${zone.x * 100}%`, top: `${zone.y * 100}%`, width: `${zone.w * 100}%`, aspectRatio: `${zone.widthMm} / ${zone.heightMm}`, touchAction: 'none' }}
    >
      <canvas ref={canvas} className="pointer-events-none h-full w-full" />
      {!preview && layers.map((layer) => (
        <div
          key={layer.id}
          onPointerDown={(e) => { if (!gesture.current) { onActivate(); begin(e, layer, 'move'); } }}
          className={`absolute cursor-move ${layer.id === selected ? 'outline-2 outline-sky-500' : 'hover:outline-1 hover:outline-sky-400'}`}
          style={{ left: layer.xMm * scale, top: layer.yMm * scale, width: layer.widthMm * scale, height: layer.heightMm * scale, transform: `rotate(${layer.rotationDeg}deg)` }}
        >
          {layer.id === selected && (
            <>
              <button type="button" aria-label="Resize" onPointerDown={(e) => begin(e, layer, 'resize')} className="absolute -right-3 -bottom-3 size-6 cursor-nwse-resize rounded-full border-2 border-sky-500 bg-white" />
              <button type="button" aria-label="Rotate" onPointerDown={(e) => begin(e, layer, 'rotate')} className="absolute -top-8 left-1/2 size-6 -translate-x-1/2 cursor-grab rounded-full border-2 border-sky-500 bg-white text-[11px] text-sky-600">↻</button>
            </>
          )}
        </div>
      ))}
      {active && !preview && <span className="pointer-events-none absolute -bottom-5 left-0 text-[10px] whitespace-nowrap text-sky-600">{zone.label} · {zone.widthMm / 10} × {zone.heightMm / 10} cm</span>}
    </div>
  );
}

export function Editor({ products, start }: { products: ProductDetail[]; start: EditorStart }) {
  const first = products.find((p) => keyOf(p) === start.product) ?? products[0]!;
  const [productKey, setProductKey] = useState(keyOf(first));
  const product = products.find((p) => keyOf(p) === productKey) ?? first;
  const [colour, setColour] = useState<ColourCode>(start.colour ?? 'JET_BLACK');
  const [size, setSize] = useState<SizeCode>(start.size ?? 'M');
  const zones = useMemo(() => printZones(product.garmentType), [product.garmentType]);
  const [surfaces, setSurfaces] = useState<Surfaces>(start.surfaces ?? {});
  const [placement, setPlacement] = useState<Placement>(zones[0]!.placement);
  const zone = zones.find((z) => z.placement === placement) ?? zones[0]!;
  const [side, setSide] = useState<'front' | 'back'>(zone.view);
  const [selected, setSelected] = useState<string | null>(null);
  const [past, setPast] = useState<Surfaces[]>([]);
  const [future, setFuture] = useState<Surfaces[]>([]);
  const [zoom, setZoom] = useState(1);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [version, setVersion] = useState(0);
  const [designName, setDesignName] = useState(start.name ?? 'My design');
  // A stable cache; `version` triggers a redraw when something is added to it.
  const [images] = useState(() => new Map<string, HTMLImageElement>());
  const [assets, setAssets] = useState<Asset[]>(start.assets ?? []);
  const file = useRef<HTMLInputElement>(null);
  const add = useShop((s) => s.add);

  const layers = surfaces[zone.placement] ?? [];
  const layer = layers.find((l) => l.id === selected);
  const used = zones.filter((z) => surfaces[z.placement]?.length);
  const sizes = product.variants.filter((v) => v.colour === colour);

  const remember = useCallback(() => {
    setPast((p) => [...p.slice(-60), surfaces]);
    setFuture([]);
  }, [surfaces]);

  // Load stored artwork and ready-made templates once.
  useEffect(() => {
    for (const a of start.assets ?? []) loadImage(a.url).then((img) => { images.set(a.id, img); setVersion((v) => v + 1); }).catch(() => setMessage('An image in this design could not be loaded.'));
    if (start.template && !start.surfaces) {
      const made = templateSurfaces(start.template, zones, colour);
      const target = Object.keys(made)[0] as Placement | undefined;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- needs the browser to measure text
      setSurfaces(made);
      if (target) {
        setPlacement(target);
        setSide(zones.find((z) => z.placement === target)!.view);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initial values only
  }, []);

  const write = (next: Layer[], target: Placement = zone.placement) => setSurfaces((s) => ({ ...s, [target]: next }));
  const change = (next: Layer, target: Placement = zone.placement) => setSurfaces((s) => ({ ...s, [target]: (s[target] ?? []).map((l) => (l.id === next.id ? next : l)) }));

  function edit(patch: Partial<Record<string, unknown>>) {
    if (!layer) return;
    remember();
    let next = { ...layer, ...patch } as Layer;
    if (next.type === 'text' && ('text' in patch || 'fontFamily' in patch || 'fontSizeMm' in patch)) next = measureText(next);
    change(clamp(next, zone));
  }

  function place(next: Layer) {
    remember();
    write([...layers, clamp(next, zone)]);
    setSelected(next.id);
    setPreview(false);
  }

  function addText(text: string, sizeMm: number, font = 'Arial') {
    const base = {
      id: uid(), type: 'text' as const, text, fontFamily: font, fontSizeMm: Math.min(sizeMm, zone.heightMm / 1.4), fill: embroideryThreadFor(colour), align: 'center' as const,
      xMm: zone.widthMm / 2, yMm: zone.heightMm / 2, widthMm: 0.001, heightMm: 0.001, rotationDeg: 0, opacity: 1,
    };
    place(measureText(base));
  }

  async function addImage(chosen: File) {
    setBusy('Uploading…');
    setMessage('');
    try {
      const uploaded = await api<{ id: string; url: string; width: number; height: number }>('/uploads', { raw: await prepareUpload(chosen) });
      images.set(uploaded.id, await loadImage(uploaded.url));
      setAssets((a) => [...a, { id: uploaded.id, url: uploaded.url }]);
      const widthMm = Math.min(zone.widthMm * 0.8, (zone.heightMm * 0.8 * uploaded.width) / uploaded.height);
      const heightMm = (widthMm * uploaded.height) / uploaded.width;
      place({ id: uid(), type: 'image', assetId: uploaded.id, pixelWidth: uploaded.width, pixelHeight: uploaded.height, widthMm, heightMm, xMm: (zone.widthMm - widthMm) / 2, yMm: (zone.heightMm - heightMm) / 2, rotationDeg: 0, opacity: 1 });
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy('');
    }
  }

  const undo = () => {
    const previous = past.at(-1);
    if (!previous) return;
    setPast(past.slice(0, -1));
    setFuture([surfaces, ...future]);
    setSurfaces(previous);
  };
  const redo = () => {
    const next = future[0];
    if (!next) return;
    setFuture(future.slice(1));
    setPast([...past, surfaces]);
    setSurfaces(next);
  };

  function reorder(delta: 1 | -1) {
    const i = layers.findIndex((l) => l.id === selected);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= layers.length) return;
    remember();
    const next = [...layers];
    [next[i], next[j]] = [next[j]!, next[i]!];
    write(next);
  }

  function changeProduct(key: string) {
    const next = products.find((p) => keyOf(p) === key)!;
    const nextZones = printZones(next.garmentType);
    remember();
    // Carry artwork across, refitting it to the new garment's areas.
    setSurfaces((s) => Object.fromEntries(nextZones.flatMap((z) => (s[z.placement]?.length ? [[z.placement, s[z.placement]!.map((l) => clamp(l, z as Area))]] : []))));
    setProductKey(key);
    setPlacement(nextZones[0]!.placement);
    setSide(nextZones[0]!.view);
    setSelected(null);
  }

  async function save(addToBag: boolean) {
    setMessage('');
    if (!used.length) return setMessage('Add text or an image first.');
    if (addToBag && !sizes.find((s) => s.size === size)?.inStock) return setMessage('That size is out of stock in this colour.');
    setBusy('Preparing your print files…');
    try {
      const printIds: string[] = [];
      for (const z of used) printIds.push((await api<{ id: string }>('/uploads', { raw: await printFile(surfaces[z.placement]!, z, images) })).id);

      const view = used[0]!.view;
      const canvas = document.createElement('canvas');
      canvas.width = 1000;
      canvas.height = 1250;
      const context = canvas.getContext('2d')!;
      context.drawImage(await loadImage(mockup(product.brand, product.garmentType, colour, view)), 0, 0, 1000, 1250);
      for (const z of used.filter((u) => u.view === view)) {
        context.save();
        context.translate(z.x * 1000, z.y * 1250);
        drawLayers(context, surfaces[z.placement]!, (z.w * 1000) / z.widthMm, images);
        context.restore();
      }
      const previewFile = await api<{ id: string }>('/uploads', { raw: await toBlob(canvas, 'image/jpeg', 0.9) });

      const originalIds = [...new Set(used.flatMap((z) => surfaces[z.placement]!.flatMap((l) => (l.type === 'image' ? [l.assetId] : []))))];
      const saved = await api<{ id: string; preview: string }>('/designs', {
        body: {
          brand: sectionOf(product), slug: product.slug, colour, size, name: designName.trim() || 'My design',
          document: { version: 1, surfaces: used.map((z) => ({ placement: z.placement, layers: surfaces[z.placement] })) },
          previewId: previewFile.id, printIds, originalIds,
        },
      });
      if (addToBag) {
        add({ brand: product.brand, section: sectionOf(product), slug: product.slug, name: product.name, garment: product.garmentType, colour, size, quantity: 1, price: product.price + used.length * CUSTOM_PRINT_SURCHARGE, designId: saved.id, preview: saved.preview });
      }
      setMessage(addToBag ? 'Added to your bag.' : 'Design saved. Signed-in customers can reopen it from My designs.');
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy('');
    }
  }

  const dpi = layer?.type === 'image' ? effectiveDpi({ width: layer.pixelWidth, height: layer.pixelHeight }, layer) : null;
  const panel = 'border-line bg-raised p-4 text-sm';
  const label = 'mb-2 block text-[10px] uppercase tracking-[0.22em] text-muted';
  const tool = 'w-full border border-line px-3 py-2.5 text-left text-sm hover:border-ink';

  return (
    <div data-brand={product.brand}>
      <div className="grid lg:grid-cols-[270px_1fr_270px]">
        <aside className={`${panel} order-2 space-y-5 lg:order-1 lg:border-r`}>
          <div>
            <label className={label} htmlFor="product">1 · Garment</label>
            <select id="product" value={productKey} onChange={(e) => changeProduct(e.target.value)} className="field">
              {products.map((p) => <option key={keyOf(p)} value={keyOf(p)}>{BRANDS[p.brand].name} · {GARMENTS[p.garmentType].name}</option>)}
            </select>
          </div>
          <div>
            <span className={label}>2 · Colour: {GARMENT_COLOURS[colour].name}</span>
            <div className="flex gap-2">
              {COLOUR_CODES.map((c) => <button key={c} type="button" onClick={() => setColour(c)} aria-label={GARMENT_COLOURS[c].name} aria-pressed={c === colour} className="spool size-9 rounded-full ring-1 ring-black/25 aria-pressed:ring-2 aria-pressed:ring-ink aria-pressed:ring-offset-2" style={{ backgroundColor: GARMENT_COLOURS[c].hex }} />)}
            </div>
          </div>
          <div>
            <span className={label}>3 · Size</span>
            <div className="grid grid-cols-6 gap-1">
              {sizes.map((v) => <button key={v.size} type="button" disabled={!v.inStock} aria-pressed={v.size === size} onClick={() => setSize(v.size)} className="border border-line py-2 text-xs aria-pressed:bg-ink aria-pressed:text-surface disabled:line-through disabled:opacity-40">{v.size}</button>)}
            </div>
          </div>
          <div>
            <span className={label}>4 · Print position</span>
            <div className="grid grid-cols-2 gap-1">
              {zones.map((z) => <button key={z.placement} type="button" aria-pressed={z.placement === zone.placement} onClick={() => { setPlacement(z.placement); setSide(z.view); setSelected(null); }} className="border border-line px-2 py-2 text-xs aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-surface">{z.label}{surfaces[z.placement]?.length ? ' •' : ''}</button>)}
            </div>
          </div>
          <div className="space-y-1.5">
            <span className={label}>5 · Add to {zone.label.toLowerCase()}</span>
            <button type="button" className={tool} onClick={() => file.current?.click()}>↑ Upload image or logo</button>
            <input ref={file} type="file" hidden accept="image/png,image/jpeg,image/svg+xml" onChange={(e) => { const f = e.target.files?.[0]; if (f) void addImage(f); e.target.value = ''; }} />
            <button type="button" className={tool} onClick={() => addText('Your text', 30)}>T Add text</button>
            <button type="button" className={tool} onClick={() => addText('YOUR NAME', 32, 'Impact')}>Add name</button>
            <button type="button" className={tool} onClick={() => addText('A.K', 36, 'Georgia')}>Add initials</button>
            <button type="button" className={tool} onClick={() => addText('07', 120, 'Impact')}>Add number</button>
          </div>
          <div>
            <label className={label} htmlFor="ready">Ready-made designs</label>
            <select id="ready" className="field" value="" onChange={(e) => { const made = templateSurfaces(e.target.value, zones, colour); const target = Object.keys(made)[0] as Placement; remember(); setSurfaces((s) => ({ ...s, ...made })); setPlacement(target); setSide(zones.find((z) => z.placement === target)!.view); }}>
              <option value="" disabled>Choose…</option>
              {READY_DESIGNS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
        </aside>

        <section className="cutting-mat order-1 min-w-0 lg:order-2" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) void addImage(f); }} aria-label="Design preview">
          <div className="flex flex-wrap items-center justify-center gap-2 p-3 text-xs text-ink [&>span]:bg-raised [&>span]:py-2">
            {(['front', 'back'] as const).map((s) => <button key={s} type="button" aria-pressed={s === side} onClick={() => { setSide(s); const z = zones.find((x) => x.view === s)!; setPlacement(z.placement); setSelected(null); }} className="border border-line bg-raised px-4 py-2 uppercase tracking-widest aria-pressed:bg-ink aria-pressed:text-surface">{s}</button>)}
            <button type="button" onClick={() => setZoom((z) => Math.max(1, z - 0.4))} className="size-9 border border-line bg-raised" aria-label="Zoom out">−</button>
            <span className="w-10 text-center">{Math.round(zoom * 100)}%</span>
            <button type="button" onClick={() => setZoom((z) => Math.min(3, z + 0.4))} className="size-9 border border-line bg-raised" aria-label="Zoom in">+</button>
          </div>
          <div className="overflow-auto" style={{ maxHeight: '78vh' }}>
            <div className="card-cloth stitched relative mx-auto text-[#3a342b] shadow-2xl" style={{ width: `min(${zoom * 100}%, ${620 * zoom}px)`, aspectRatio: '4 / 5' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={mockup(product.brand, product.garmentType, colour, side)} alt={`${product.name}, ${side}`} className="absolute inset-0 h-full w-full select-none" draggable={false} />
              {zones.filter((z) => z.view === side).map((z) => (
                <Zone key={`${product.garmentType}-${z.placement}`} zone={z} layers={surfaces[z.placement] ?? []} images={images} version={version} active={z.placement === zone.placement} preview={preview} selected={selected}
                  onSelect={setSelected} onActivate={() => setPlacement(z.placement)} onChange={(l) => change(l, z.placement)} onBegin={remember} />
              ))}
            </div>
          </div>
          <p className="p-2 text-center text-xs opacity-80">Drag to move, corner to resize, top handle to rotate. Pinch on touch screens. Left chest is reserved for the brand emblem.</p>
        </section>

        <aside className={`${panel} order-3 space-y-4 lg:border-l`}>
          <span className={label}>Layers · {zone.label}</span>
          {layers.length === 0 && <p className="text-muted">Nothing here yet.</p>}
          <ul className="space-y-1">
            {[...layers].reverse().map((l) => <li key={l.id}><button type="button" onClick={() => setSelected(l.id)} aria-pressed={l.id === selected} className="w-full truncate border border-line px-3 py-2 text-left aria-pressed:border-ink">{l.type === 'text' ? `T  ${l.text}` : '▣  Image'}</button></li>)}
          </ul>
          {layer && (
            <div className="space-y-3 border-t border-line pt-4">
              {layer.type === 'text' && (
                <>
                  <input aria-label="Text" className="field" maxLength={200} value={layer.text} onChange={(e) => edit({ text: e.target.value || ' ' })} />
                  <select aria-label="Font" className="field" value={layer.fontFamily} onChange={(e) => edit({ fontFamily: e.target.value })}>{FONTS.map((f) => <option key={f}>{f}</option>)}</select>
                  <div className="grid grid-cols-2 gap-2">
                    <label><span className={label}>Letter height mm</span><input type="number" className="field" min={5} max={300} value={Math.round(layer.fontSizeMm)} onChange={(e) => edit({ fontSizeMm: Math.max(5, Number(e.target.value)) })} /></label>
                    <label><span className={label}>Colour</span><input type="color" className="field !p-1" value={layer.fill} onChange={(e) => edit({ fill: e.target.value })} /></label>
                  </div>
                  <div className="grid grid-cols-3 gap-1">{(['left', 'center', 'right'] as const).map((a) => <button key={a} type="button" aria-pressed={layer.align === a} onClick={() => edit({ align: a })} className="border border-line py-2 text-xs capitalize aria-pressed:bg-ink aria-pressed:text-surface">{a}</button>)}</div>
                </>
              )}
              <div className="grid grid-cols-2 gap-2">
                {([['X mm', 'xMm'], ['Y mm', 'yMm']] as const).map(([name, key]) => <label key={key}><span className={label}>{name}</span><input type="number" className="field" value={Math.round(layer[key])} onChange={(e) => edit({ [key]: Number(e.target.value) })} /></label>)}
                {layer.type === 'image' && ([['Width mm', 'widthMm'], ['Height mm', 'heightMm']] as const).map(([name, key]) => (
                  <label key={key}><span className={label}>{name}</span><input type="number" className="field" min={5} value={Math.round(layer[key])} onChange={(e) => { const k = Math.max(5, Number(e.target.value)) / layer[key]; edit({ widthMm: layer.widthMm * k, heightMm: layer.heightMm * k }); }} /></label>
                ))}
              </div>
              <label className="block"><span className={label}>Rotation {Math.round(layer.rotationDeg)}°</span><input type="range" className="w-full" min={-180} max={180} value={layer.rotationDeg} onChange={(e) => edit({ rotationDeg: Number(e.target.value) })} /></label>
              <label className="block"><span className={label}>Opacity {Math.round(layer.opacity * 100)}%</span><input type="range" className="w-full" min={0.1} max={1} step={0.05} value={layer.opacity} onChange={(e) => edit({ opacity: Number(e.target.value) })} /></label>
              {dpi !== null && (
                <p className={printQuality(dpi) === 'good' ? 'text-green-700' : printQuality(dpi) === 'warning' ? 'text-amber-700' : 'text-red-700'}>
                  {Math.round(dpi)} DPI · {printQuality(dpi) === 'good' ? 'prints sharply' : printQuality(dpi) === 'warning' ? 'may look soft; try smaller' : 'too low; shrink it or use a larger file'}
                </p>
              )}
              <p className="text-xs text-muted">{(layer.widthMm / 10).toFixed(1)} × {(layer.heightMm / 10).toFixed(1)} cm</p>
              <div className="grid grid-cols-2 gap-1 text-xs">
                <button type="button" className="border border-line py-2" onClick={() => edit({ xMm: (zone.widthMm - layer.widthMm) / 2 })}>Centre</button>
                <button type="button" className="border border-line py-2" onClick={() => { const copy = clamp({ ...layer, id: uid(), xMm: layer.xMm + 10, yMm: layer.yMm + 10 }, zone); remember(); write([...layers, copy]); setSelected(copy.id); }}>Duplicate</button>
                <button type="button" className="border border-line py-2" onClick={() => reorder(1)}>Bring forward</button>
                <button type="button" className="border border-line py-2" onClick={() => reorder(-1)}>Send back</button>
                <button type="button" className="col-span-2 border border-red-300 py-2 text-red-700" onClick={() => { remember(); write(layers.filter((l) => l.id !== layer.id)); setSelected(null); }}>Delete</button>
              </div>
            </div>
          )}
        </aside>
      </div>

      <div className="sticky bottom-0 z-30 grid grid-cols-12 items-center gap-2 border-t border-line bg-surface/95 px-3 py-2 backdrop-blur sm:flex sm:flex-wrap sm:px-4 sm:py-3">
        <Button className="max-sm:col-span-3 max-sm:!h-9 max-sm:!px-0 max-sm:!tracking-normal" variant="outline" onClick={undo} disabled={!past.length}>Undo</Button>
        <Button className="max-sm:col-span-3 max-sm:!h-9 max-sm:!px-0 max-sm:!tracking-normal" variant="outline" onClick={redo} disabled={!future.length}>Redo</Button>
        <Button className="max-sm:col-span-3 max-sm:!h-9 max-sm:!px-0 max-sm:!tracking-normal" variant="outline" onClick={() => { remember(); setSurfaces({}); setSelected(null); }} disabled={!used.length}>Reset</Button>
        <Button className="max-sm:col-span-3 max-sm:!h-9 max-sm:!px-0 max-sm:!tracking-normal" variant="outline" onClick={() => { setPreview(!preview); setSelected(null); }}>{preview ? 'Edit' : 'Preview'}</Button>
        <p role="status" className="mx-2 flex-1 text-sm max-sm:col-span-12 max-sm:empty:hidden">{busy || message}</p>
        <input aria-label="Design name" value={designName} onChange={(e) => setDesignName(e.target.value)} maxLength={80} className="field !h-11 !w-40 max-sm:!hidden" />
        <p className="text-sm max-sm:col-span-4">{formatINR(product.price + used.length * CUSTOM_PRINT_SURCHARGE)}<span className="block text-[10px] text-muted">+{formatINR(CUSTOM_PRINT_SURCHARGE)} per print position</span></p>
        <Button className="max-sm:col-span-4 max-sm:!px-0 max-sm:!tracking-normal" variant="outline" onClick={() => save(false)} disabled={!!busy}>Save design</Button>
        <Button className="max-sm:col-span-4 max-sm:!px-0 max-sm:!tracking-normal" onClick={() => save(true)} disabled={!!busy}>Add to bag</Button>
        {assets.length > 0 && <span className="sr-only">{assets.length} uploads</span>}
      </div>
    </div>
  );
}
