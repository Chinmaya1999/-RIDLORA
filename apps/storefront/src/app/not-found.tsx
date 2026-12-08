import { PageLabel } from '../components/atelier';
import { buttonStyles } from '@platform/ui';
import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-[60svh] flex-col items-center justify-center gap-6 px-6 text-center">
      <PageLabel title="Page not found" note="We dropped a stitch" />
      <Link href="/" className={buttonStyles({ variant: 'outline' })}>Return home</Link>
    </div>
  );
}
