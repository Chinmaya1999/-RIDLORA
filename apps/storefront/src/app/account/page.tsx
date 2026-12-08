import type { Metadata } from 'next';
import { Account } from '../../components/account';

export const metadata: Metadata = { title: 'My account' };

export default function Page() {
  return <Account />;
}
