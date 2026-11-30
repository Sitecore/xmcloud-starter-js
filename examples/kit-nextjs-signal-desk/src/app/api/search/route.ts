import type { NextRequest } from 'next/server';
import { isLocale } from '../../../lib/content';
import { findMatches } from '../../../lib/search';

export async function GET(request: NextRequest) {
  const locale = request.nextUrl.searchParams.get('locale');
  if (!locale || !isLocale(locale)) return Response.json({ results: [] }, { status: 400 });

  const term = request.nextUrl.searchParams.get('q')?.trim().slice(0, 100) ?? '';
  if (term.length < 2) return Response.json({ results: [] });

  return Response.json({ results: await findMatches(locale, term) });
}
