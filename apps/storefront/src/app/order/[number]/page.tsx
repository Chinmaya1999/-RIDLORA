import { Confirmation } from '../../../components/orders';

export default async function OrderPage({ params }: { params: Promise<{ number: string }> }) {
  return <Confirmation number={(await params).number} />;
}
