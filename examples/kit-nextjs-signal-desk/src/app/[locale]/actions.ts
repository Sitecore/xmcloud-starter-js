'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { randomUUID } from 'node:crypto';
import { getAudience } from '../../lib/auth';
import { cartCookie, parseCart, parseQuantity } from '../../lib/cart';
import { isLocale, products } from '../../lib/content';
import { availableStock, completeStockCheckout } from '../../lib/demo-inventory';

export async function editCart(locale: string, operation: 'add' | 'remove' | 'complete', path?: string, checkoutRevision?: string) {
  if (!isLocale(locale)) return;
  const jar = await cookies();
  const { items: cart, revision } = parseCart(jar.get(cartCookie)?.value);
  if (operation === 'complete') {
    if (!checkoutRevision || (revision && revision !== checkoutRevision)) redirect(`/${locale}/cart`);
    const lines = products.flatMap(({ path, sku }) => cart[path] ? [{ sku, quantity: cart[path] }] : []);
    if (!lines.length) redirect(`/${locale}/cart`);
    if (!completeStockCheckout(checkoutRevision, lines)) redirect(`/${locale}/cart?stock=1`);
    jar.delete(cartCookie);
    redirect(`/${locale}/checkout?complete=1`);
  }
  if (operation === 'add') {
    const product = products.find((entry) => entry.path === path);
    if (!product) return;
    const quantity = Math.min((cart[product.path] ?? 0) + 1, 99);
    if (quantity > availableStock(product.sku)) redirect(`/${locale}/${product.path}?stock=1`);
    cart[product.path] = quantity;
  }
  if (operation === 'remove' && path) delete cart[path];
  if (!Object.keys(cart).length) {
    jar.delete(cartCookie);
  } else {
    jar.set(cartCookie, JSON.stringify({ items: cart, revision: randomUUID() }), {
      httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 7,
      secure: process.env.APP_BASE_URL?.startsWith('https://'),
    });
  }
  redirect(`/${locale}/cart`);
}

export async function requestQuote(locale: string, data: FormData) {
  if (!isLocale(locale) || await getAudience() !== 'business_buyer') return;
  const company = data.get('company');
  const rooms = data.get('rooms');
  if (typeof company !== 'string' || !company.trim() || company.length > 120 ||
      typeof rooms !== 'string' || !parseQuantity(rooms)) return;
  redirect(`/${locale}/business?complete=1`);
}
