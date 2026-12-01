import { cookies } from 'next/headers';
import { productPrice, productSku, products } from './products';

export const cartCookie = 'signal-desk-cart';
export const maxCartQuantity = 99;

export function parseQuantity(value?: string) {
  const quantity = Number(value);
  return Number.isInteger(quantity) && quantity > 0 && quantity <= maxCartQuantity ? quantity : 0;
}

type Cart = { items: Record<string, number>; revision?: string };

export function parseCart(value?: string): Cart {
  if (!value) return { items: {} };
  const legacyQuantity = parseQuantity(value);
  if (legacyQuantity) return { items: { [products[0].sku]: legacyQuantity } };

  try {
    const cart: unknown = JSON.parse(value);
    if (!cart || typeof cart !== 'object' || Array.isArray(cart)) return { items: {} };
    const stored = cart as { items?: Record<string, unknown>; revision?: unknown };
    const quantities = stored.items ?? cart as Record<string, unknown>;
    const revision = typeof stored.revision === 'string' && /^[0-9a-f-]{36}$/.test(stored.revision)
      ? stored.revision : undefined;
    const items: Record<string, number> = {};
    for (const [key, quantity] of Object.entries(quantities)) {
      const sku = key.startsWith('shop/') ? productSku(key) : key;
      if (!sku || productPrice(sku) === undefined ||
          typeof quantity !== 'number' || !parseQuantity(String(quantity))) continue;
      items[sku] = Math.min(maxCartQuantity, (items[sku] ?? 0) + quantity);
    }
    return { items, revision };
  } catch {
    return { items: {} };
  }
}

export async function getCart() {
  return parseCart((await cookies()).get(cartCookie)?.value);
}
