import type { Locale } from './content';
import { copy, guidePath, productPath, productSku } from './content';
import { readText, type CmsFields } from './sitecore';

export type SearchMatch = { path: string; title: string; kind: 'product' | 'guide' };

export async function findMatches(locale: Locale, term: string, product: CmsFields, guide: CmsFields) {
  const t = copy[locale];
  const entries = [
    { path: productPath, title: readText(product, 'Title', t.product), kind: 'product' as const,
      keywords: `${readText(product, 'Summary', t.productIntro)} ${productSku}` },
    { path: guidePath, title: readText(guide, 'Title', t.guide), kind: 'guide' as const,
      keywords: readText(guide, 'Summary', t.guideIntro) },
  ];
  const localMatches = () => {
    const words = term.toLocaleLowerCase(locale).split(/\s+/);
    return entries.filter(({ title, keywords }) => {
      const text = `${title} ${keywords}`.toLocaleLowerCase(locale);
      return words.every((word) => text.includes(word));
    });
  };
  const indexed = await searchSitecore(locale, term);
  const matches = indexed ? indexed.flatMap((path) => entries.filter((entry) => entry.path === path)) : localMatches();
  return matches.map(({ path, title, kind }): SearchMatch => ({ path, title, kind }));
}

// The demo uses a content widget with absolute URL fields for the two indexed routes.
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
      const pathname = new URL(url, 'https://signal-desk.example').pathname.replace(/\/$/, '');
      return [productPath, guidePath].filter((path) => pathname === `/${locale}/${path}`);
    }))];
  } catch (error) {
    console.error('Sitecore Search is unavailable', error);
    return undefined;
  }
}
