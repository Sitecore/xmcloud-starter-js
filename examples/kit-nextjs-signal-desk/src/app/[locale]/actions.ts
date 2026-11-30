'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getAudience } from '../../lib/auth';
import { cartCookie, parseQuantity } from '../../lib/cart';
import { isLocale } from '../../lib/content';

export async function editCart(locale: string, operation: 'add' | 'remove' | 'complete') {
  if (!isLocale(locale)) return;
  const jar = await cookies();
  const quantity = parseQuantity(jar.get(cartCookie)?.value);
  if (operation === 'add') {
    jar.set(cartCookie, String(Math.min(quantity + 1, 99)), {
      httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 7,
      secure: process.env.APP_BASE_URL?.startsWith('https://'),
    });
  } else {
    jar.delete(cartCookie);
  }
  redirect(operation === 'complete' && quantity ? `/${locale}/checkout?complete=1` : `/${locale}/cart`);
}

export async function requestQuote(locale: string, data: FormData) {
  if (!isLocale(locale) || await getAudience() !== 'business_buyer') return;
  const company = data.get('company');
  const rooms = data.get('rooms');
  if (typeof company !== 'string' || !company.trim() || company.length > 120 ||
      typeof rooms !== 'string' || !parseQuantity(rooms)) return;
  redirect(`/${locale}/business?complete=1`);
}
