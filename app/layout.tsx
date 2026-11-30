import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import { ru } from '@/src/config/locale';

export const metadata: Metadata = {
  title: ru.app.title,
  description: ru.app.description,
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
