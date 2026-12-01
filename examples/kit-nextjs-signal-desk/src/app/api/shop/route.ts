import type { NextRequest } from 'next/server';
import { listShopCategories } from '../../../lib/content-hub-catalog';
import { isLocale } from '../../../lib/content';
import { getShopPage, shopPageSize } from '../../../lib/products';

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const locale = searchParams.get('locale');
  const offset = Number(searchParams.get('offset') ?? '0');
  const categoryParam = searchParams.get('category');
  const category = categoryParam === null ? undefined : Number(categoryParam);
  if (!locale || !isLocale(locale) || !Number.isSafeInteger(offset) || offset < 0 || offset % shopPageSize !== 0 ||
      (category !== undefined && (!Number.isSafeInteger(category) || category <= 0))) {
    return new Response(null, { status: 400 });
  }
  try {
    if (category !== undefined && !(await listShopCategories(locale)).some(({ id }) => id === category)) {
      return new Response(null, { status: 400 });
    }
    return Response.json(await getShopPage(locale, offset, category));
  } catch (error) {
    console.error('Unable to load the Signal & Desk Shop page', error);
    return new Response(null, { status: 503 });
  }
}
