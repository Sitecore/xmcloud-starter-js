import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { isLocale } from '../../lib/content';
import '../globals.css';

export default async function RootLayout({ children, params }: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <html lang={locale}><body>{children}</body></html>;
}
