import type { Locale } from './content';
import { listProducts, productSku } from './products';
import { getGuides, readImage } from './sitecore';

type SearchMatchFields = {
  path: string;
  title: string;
  description: string;
  imageSrc?: string;
};

export type SearchMatch = SearchMatchFields & (
  { kind: 'product'; sku: string; price?: number } | { kind: 'guide' }
);

export async function findMatches(locale: Locale, term: string) {
  if (!term) return [];
  const [indexed, guides, products] = await Promise.all([
    searchSitecore(locale, term),
    getGuides(locale),
    listProducts(locale),
  ]);
  const productEntries = products.map(({ path, title, summary, sku, price, asset, image }) => ({
    path, title, description: summary, sku, price, kind: 'product' as const,
    imageSrc: image?.src ?? (asset && `/images/${asset}.webp`),
  }));
  const entries: SearchMatch[] = [...productEntries, ...guides.map(({ path, title, summary, fields }) => ({
    path, title, kind: 'guide' as const, description: summary, imageSrc: readImage(fields)?.src,
  }))];
  if (indexed) {
    const matches = new Map(entries.map((entry) => [`/${locale}/${entry.path}`, entry]));
    const bySku = new Map(productEntries.map((entry) => [entry.sku, entry]));
    return [...new Set(indexed.flatMap((path) => {
      const sku = path.startsWith(`/${locale}/`) ? productSku(path.slice(locale.length + 2)) : undefined;
      return matches.get(path) ?? (sku ? bySku.get(sku) : undefined) ?? [];
    }))];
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
