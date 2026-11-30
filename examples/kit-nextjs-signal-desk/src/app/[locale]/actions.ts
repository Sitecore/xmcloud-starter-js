'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getAudience } from '../../lib/auth';
import { cartCookie, parseCart, parseQuantity } from '../../lib/cart';
import { isLocale, products } from '../../lib/content';

export async function editCart(locale: string, operation: 'add' | 'remove' | 'complete', path?: string) {
  if (!isLocale(locale)) return;
  const jar = await cookies();
  const cart = parseCart(jar.get(cartCookie)?.value);
  const checkedOut = operation === 'complete' && Object.keys(cart).length > 0;
  if (operation === 'add') {
    if (!path || !products.some((product) => product.path === path)) return;
    cart[path] = Math.min((cart[path] ?? 0) + 1, 99);
  }
  if (operation === 'remove' && path) delete cart[path];
  if (operation === 'complete' || !Object.keys(cart).length) {
    jar.delete(cartCookie);
  } else {
    jar.set(cartCookie, JSON.stringify(cart), {
      httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 7,
      secure: process.env.APP_BASE_URL?.startsWith('https://'),
    });
  }
  redirect(checkedOut ? `/${locale}/checkout?complete=1` : `/${locale}/cart`);
}

export async function requestQuote(locale: string, data: FormData) {
  if (!isLocale(locale) || await getAudience() !== 'business_buyer') return;
  const company = data.get('company');
  const rooms = data.get('rooms');
  if (typeof company !== 'string' || !company.trim() || company.length > 120 ||
      typeof rooms !== 'string' || !parseQuantity(rooms)) return;
  redirect(`/${locale}/business?complete=1`);
}
