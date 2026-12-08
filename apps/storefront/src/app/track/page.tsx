import type { Metadata } from 'next';
import { TrackForm } from '../../components/orders';

export const metadata: Metadata = { title: 'Track order' };

export default function Page() {
  return <TrackForm />;
}
