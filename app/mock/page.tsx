import { MockPage } from '@/src/mock/MockPage';
import { notFound } from 'next/navigation';

export default function MockRoute() {
  if (process.env.VERCEL_ENV === 'production') notFound();
  return <MockPage />;
}
