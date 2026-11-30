import type { Locale } from './content';
import { products } from './content';
import { getCmsFields, getGuides, readImage, readProduct } from './sitecore';

type SearchMatchFields = {
  path: string;
  title: string;
  description: string;
  imageSrc?: string;
};

export type SearchMatch = SearchMatchFields & (
  { kind: 'product'; sku: string; price: number } | { kind: 'guide' }
);

export async function findMatches(locale: Locale, term: string) {
  if (!term) return [];
  const [indexed, guides, ...productEntries] = await Promise.all([
    searchSitecore(locale, term),
    getGuides(locale),
    ...products.map(async (product): Promise<SearchMatch> => {
      const fields = await getCmsFields(locale, product.path);
      const { path, title, summary, sku, price, asset } = readProduct(product, locale, fields);
      return { path, title, description: summary, sku, price, kind: 'product',
        imageSrc: readImage(fields)?.src ?? `/images/${asset}.webp` };
    }),
  ] as const);
  const entries: SearchMatch[] = [...productEntries, ...guides.map(({ path, title, summary, fields }) => ({
    path, title, kind: 'guide' as const, description: summary, imageSrc: readImage(fields)?.src,
  }))];
  if (indexed) {
    const matches = new Map(entries.map((entry) => [`/${locale}/${entry.path}`, entry]));
    return indexed.flatMap((path) => matches.get(path) ?? []);
  }
  const words = term.toLocaleLowerCase(locale).split(/\s+/);
  return entries.filter((entry) => {
    const text = `${entry.title} ${entry.description} ${entry.kind === 'product' ? entry.sku : ''}`
      .toLocaleLowerCase(locale);
    return words.every((word) => text.includes(word));
  });
}

async function searchSitecore(locale: Locale, term: string) {
  const { SITECORE_SEARCH_ENDPOINT: endpoint, SITECORE_SEARCH_KEY: key, SITECORE_SEARCH_WIDGET: widget } = process.env;
  if (!endpoint || !key || !widget || !term) return undefined;
  try {
    const response = await fetch(endpoint, {
      method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(3500),
      headers: { 'Content-Type': 'application/json', Authorization: key },
      body: JSON.stringify({
        context: { locale: { country: 'us', language: locale } },
        widget: { items: [{ entity: 'content', rfk_id: widget, search: { content: {}, query: { keyphrase: term } } }] },
      }),
    });
    if (!response.ok) throw new Error(`Search request returned ${response.status}`);
    const body: { widgets?: { content?: { url?: string }[] }[] } = await response.json();
    const entries = body.widgets?.[0]?.content ?? [];
    return [...new Set(entries.flatMap(({ url }) => {
      if (!url) return [];
      return [new URL(url, 'https://signal-desk.example').pathname.replace(/\/$/, '')];
    }))];
  } catch (error) {
    console.error('Sitecore Search is unavailable', error);
    return undefined;
  }
}
