import { cookies } from 'next/headers';

export const cartCookie = 'signal-desk-cart';

export function parseQuantity(value?: string) {
  const quantity = Number(value);
  return Number.isInteger(quantity) && quantity > 0 && quantity <= 99 ? quantity : 0;
}

export async function getQuantity() {
  return parseQuantity((await cookies()).get(cartCookie)?.value);
}
