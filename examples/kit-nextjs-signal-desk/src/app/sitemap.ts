import type { MetadataRoute } from 'next';
import { guidePath, locales, productPath } from '../lib/content';

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = process.env.NEXT_PUBLIC_SITE_URL;
  if (!origin) return [];
  return ['', 'shop', productPath, 'guides', guidePath, 'business'].flatMap((path) => {
    const suffix = path ? '/' + path : '';
    const languages = Object.fromEntries(locales.map((locale) => [
      locale, new URL(`/${locale}${suffix}`, origin).href,
    ]));
    return locales.map((locale) => ({ url: languages[locale], alternates: { languages } }));
  });
}
