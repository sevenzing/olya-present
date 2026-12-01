import { MockPage } from '@/src/mock/MockPage';
import { notFound } from 'next/navigation';

export default function MockRoute() {
  if (process.env.NODE_ENV === 'production' && process.env.VERCEL_ENV !== 'preview') notFound();
  return <MockPage />;
}
