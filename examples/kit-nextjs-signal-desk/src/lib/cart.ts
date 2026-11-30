import { cookies } from 'next/headers';
import { products } from './content';

export const cartCookie = 'signal-desk-cart';

export function parseQuantity(value?: string) {
  const quantity = Number(value);
  return Number.isInteger(quantity) && quantity > 0 && quantity <= 99 ? quantity : 0;
}

export function parseCart(value?: string): Record<string, number> {
  if (!value) return {};
  const legacyQuantity = parseQuantity(value);
  if (legacyQuantity) return { [products[0].path]: legacyQuantity };

  try {
    const cart: unknown = JSON.parse(value);
    if (!cart || typeof cart !== 'object' || Array.isArray(cart)) return {};
    return Object.fromEntries(products.flatMap(({ path }) => {
      const quantity = (cart as Record<string, unknown>)[path];
      return typeof quantity === 'number' && parseQuantity(String(quantity)) ? [[path, quantity]] : [];
    }));
  } catch {
    return {};
  }
}

export async function getCart() {
  return parseCart((await cookies()).get(cartCookie)?.value);
}
