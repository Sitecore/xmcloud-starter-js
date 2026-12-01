import type { MetadataRoute } from 'next';
import { locales, storefrontPaths, type Locale } from '../lib/content';
import { getGuideTree } from '../lib/sitecore';
import { listProducts } from '../lib/products';

export const revalidate = 60;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = process.env.NEXT_PUBLIC_SITE_URL;
  if (!origin) return [];
  const routes = new Map<string, Set<Locale>>(
    storefrontPaths.map((path) => [path, new Set(locales)]),
  );
  const productUrls = new Map<string, Partial<Record<Locale, string>>>();
  const catalog = await Promise.all(locales.map(async (locale) => ({ locale, products: await listProducts(locale) })));
  for (const { locale, products } of catalog) {
    for (const { sku, path } of products) {
      const languages = productUrls.get(sku) ?? {};
      languages[locale] = new URL(`/${locale}/${path}`, origin).href;
      productUrls.set(sku, languages);
    }
  }
  const productPages = [...productUrls.values()].flatMap((languages) =>
    Object.values(languages).map((url) => ({ url, alternates: { languages } })));
  const localizedGuides = await Promise.all(locales.map(async (locale) => {
    const { categories, articles } = await getGuideTree(locale);
    return { locale, guides: [...categories, ...articles] };
  }));
  for (const { locale, guides } of localizedGuides) {
    for (const { path } of guides) {
      const languages = routes.get(path) ?? new Set<Locale>();
      languages.add(locale);
      routes.set(path, languages);
    }
  }
  return [...productPages, ...[...routes].flatMap(([path, availableLocales]) => {
    const suffix = path ? '/' + path : '';
    const languages = Object.fromEntries([...availableLocales].map((locale) => [
      locale, new URL(`/${locale}${suffix}`, origin).href,
    ]));
    return [...availableLocales].map((locale) => ({ url: languages[locale], alternates: { languages } }));
  })];
}
