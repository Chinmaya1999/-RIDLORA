import { PageLabel } from '../../components/atelier';

export const metadata = { title: 'Size guide' };

const ROWS = [['XS', 34, 32], ['S', 36, 34], ['M', 38, 36], ['L', 40, 38], ['XL', 42, 40], ['XXL', 44, 42]] as const;

export default function SizeGuide() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <PageLabel title="Size guide" note="Measure twice" />
      <p className="mt-4 border-l-4 border-amber-500 pl-4 text-sm">Typical body measurements for guidance only. Our garment measurements are still to be confirmed with the manufacturer.</p>
      <table className="tag-shadow mt-8 w-full bg-raised text-left text-sm [&_td]:px-4 [&_th]:px-4">
        <thead><tr className="tape"><th className="py-3">Size</th><th>Men&apos;s chest (in)</th><th>Women&apos;s bust (in)</th></tr></thead>
        <tbody>{ROWS.map(([s, m, w]) => <tr key={s} className="border-b border-line"><td className="py-3">{s}</td><td>{m}</td><td>{w}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
