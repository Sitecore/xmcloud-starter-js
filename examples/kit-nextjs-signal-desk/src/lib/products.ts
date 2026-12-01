import demoPrices from '../../demo/price-seed.json';
import type { AssetName, Locale } from './content';
import { catalogConnected, listCatalogProducts, readCatalogProduct, readShopCatalogPage, skuPattern } from './content-hub-catalog';

type ListingText = { title: string; summary: string; details: string };
type Listing = Record<Locale, ListingText> & { path: string; asset: AssetName };
export type Product = Listing & { sku: string; price: number };

// Demo catalog used until the Content Hub reader is connected.
export const products: Product[] = [
  {
    path: 'shop/relay-headphones', asset: 'relay', sku: 'SD-RELAY-01', price: demoPrices['SD-RELAY-01'],
    en: { title: 'Relay Wireless Headphones', summary: 'Quiet focus for calls, commutes, and everything in between.', details: 'Active noise cancellation · Bluetooth multipoint · Up to 32 hours of playback' },
    es: { title: 'Auriculares inalámbricos Relay', summary: 'Concéntrate durante llamadas, viajes y jornadas de trabajo.', details: 'Cancelación activa de ruido · Bluetooth multipunto · Hasta 32 horas de reproducción' },
  },
  {
    path: 'shop/anchor-usb-c-dock', asset: 'anchor', sku: 'SD-ANCHOR-01', price: demoPrices['SD-ANCHOR-01'],
    en: {
      title: 'Anchor USB-C Dock',
      summary: 'Connect a display, wired network, and desk accessories to a compatible laptop with one USB-C cable.',
      details: 'Up to 85 W USB-C charging · One HDMI display up to 4K at 60 Hz · Gigabit Ethernet · Two USB-A ports',
    },
    es: {
      title: 'Estación de conexión USB-C Anchor',
      summary: 'Conecta una pantalla, una red cableada y accesorios de escritorio a un portátil compatible con un solo cable USB-C.',
      details: 'Carga USB-C de hasta 85 W · Una pantalla HDMI de hasta 4K a 60 Hz · Gigabit Ethernet · Dos puertos USB-A',
    },
  },
];

export function getProduct(path: string) {
  return /^shop\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path)
    ? products.find((product) => product.path === path)
    : undefined;
}

export function localizeProduct(product: Product, locale: Locale) {
  return { ...product, ...product[locale] };
}

export function productPath(sku: string, title: string) {
  const slug = title.normalize('NFKD').replace(/\p{Mark}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return 'shop/' + sku.toLowerCase() + '/' + (slug || 'product');
}

export function productSku(path: string) {
  const [shop, key, slug, extra] = path.split('/');
  const sku = key?.toUpperCase();
  if (shop === 'shop' && sku && skuPattern.test(sku) && slug && extra === undefined) return sku;
  return getProduct(path)?.sku;
}

export function productPrice(sku: string) {
  const price = (demoPrices as Record<string, unknown>)[sku];
  return typeof price === 'number' ? price : undefined;
}

function asStorefrontProduct({ sku, title, summary, details, image }: ListingText & {
  sku: string; image?: { src: string; alt: string };
}) {
  const fixture = products.find((product) => product.sku === sku);
  return {
    sku, title, summary, details, image,
    price: productPrice(sku),
    asset: catalogConnected ? undefined : fixture?.asset,
    path: productPath(sku, title),
  };
}

export async function resolveProduct(sku: string, locale: Locale) {
  const fixture = products.find((product) => product.sku === sku);
  const facts = catalogConnected ? await readCatalogProduct(sku, locale)
    : fixture && { sku, ...fixture[locale] };
  return facts && asStorefrontProduct(facts);
}

export async function listProducts(locale: Locale) {
  const facts = catalogConnected ? await listCatalogProducts(locale)
    : products.map(({ sku, [locale]: copy }) => ({ sku, ...copy }));
  return facts.map(asStorefrontProduct);
}

export const shopPageSize = 12;

export async function getShopPage(locale: Locale, offset = 0, category?: number) {
  if (!catalogConnected) {
    return { items: category || offset ? [] : await listProducts(locale), nextOffset: null };
  }
  const { items, nextOffset } = await readShopCatalogPage(locale, offset, shopPageSize, category);
  return { items: items.map(asStorefrontProduct), nextOffset };
}

export type ShopPage = Awaited<ReturnType<typeof getShopPage>>;
