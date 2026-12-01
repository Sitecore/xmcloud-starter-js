'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { randomUUID } from 'node:crypto';
import { getAudience } from '../../lib/auth';
import { cartCookie, maxCartQuantity, parseCart, parseQuantity } from '../../lib/cart';
import { isLocale } from '../../lib/content';
import { listProducts, resolveProduct } from '../../lib/products';
import { availableStock, completeStockCheckout } from '../../lib/demo-inventory';

export async function editCart(
  locale: string, operation: 'add' | 'update' | 'remove' | 'complete',
  sku: string | undefined, checkoutRevision: string | undefined, data: FormData,
) {
  if (!isLocale(locale)) return;
  const jar = await cookies();
  const { items: cart, revision } = parseCart(jar.get(cartCookie)?.value);
  if (operation === 'complete') {
    if (!checkoutRevision || (revision && revision !== checkoutRevision)) redirect(`/${locale}/cart`);
    const lines = Object.entries(cart).map(([sku, quantity]) => ({ sku, quantity }));
    if (!lines.length) redirect(`/${locale}/cart`);
    const catalog = await listProducts(locale);
    const sellable = new Set(catalog.filter(product => product.price !== undefined).map(product => product.sku));
    if (lines.some(line => !sellable.has(line.sku))) redirect(`/${locale}/cart?stock=1`);
    if (!completeStockCheckout(checkoutRevision, lines)) redirect(`/${locale}/cart?stock=1`);
    jar.delete(cartCookie);
    redirect(`/${locale}/checkout?complete=1`);
  }
  if (operation === 'add' || operation === 'update') {
    if (operation === 'update' && (!sku || !cart[sku])) redirect(`/${locale}/cart`);
    const product = sku && await resolveProduct(sku, locale);
    if (!product || product.price === undefined) redirect(`/${locale}/cart?stock=1`);
    const selection = data.get('quantity');
    const selected = typeof selection === 'string' ? parseQuantity(selection) : 0;
    const quantity = operation === 'add' ? (cart[product.sku] ?? 0) + selected : selected;
    if (!selected || quantity > Math.min(availableStock(product.sku), maxCartQuantity)) {
      const path = operation === 'add' ? product.path : 'cart';
      redirect(`/${locale}/${path}?stock=1`);
    }
    cart[product.sku] = quantity;
  }
  if (operation === 'remove' && sku) delete cart[sku];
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
