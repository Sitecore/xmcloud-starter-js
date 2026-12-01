import { unstable_cache } from 'next/cache';
import { cache } from 'react';
import type { Locale } from './content';

type EntityLink = { id?: number; href?: string };
type Relation = EntityLink & { children?: EntityLink[]; parents?: EntityLink[] };
type Entity = { id: number; identifier?: string; properties?: Record<string, unknown>; relations?: Record<string, Relation> };
type Query = { items: Entity[]; total_items: number };

const { CONTENT_HUB_ORIGIN, CONTENT_HUB_CLIENT_ID, CONTENT_HUB_CLIENT_SECRET } = process.env;
const configuredDetailTtl = Number(process.env.CONTENT_HUB_PRODUCT_CACHE_SECONDS);
const productDetailTtl = Number.isSafeInteger(configuredDetailTtl) && configuredDetailTtl > 0
  ? configuredDetailTtl : 60;
export const catalogConnected = Boolean(CONTENT_HUB_ORIGIN && CONTENT_HUB_CLIENT_ID && CONTENT_HUB_CLIENT_SECRET);
export const skuPattern = /^SD-[A-Z0-9]+(?:-[A-Z0-9]+)*$/;
let access: { token: string; until: number } | undefined;
let authenticating: Promise<string> | undefined;

function origin() {
  const url = new URL(CONTENT_HUB_ORIGIN ?? '');
  if (url.protocol !== 'https:' || url.username || url.password || url.href !== url.origin + '/') {
    throw new Error('Invalid Content Hub origin');
  }
  return url;
}

async function token() {
  if (access && Date.now() < access.until) return access.token;
  authenticating ??= (async () => {
    const response = await fetch(new URL('/oauth/token', origin()), {
      method: 'POST', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(5000),
      body: new URLSearchParams({
        grant_type: 'client_credentials', client_id: CONTENT_HUB_CLIENT_ID ?? '',
        client_secret: CONTENT_HUB_CLIENT_SECRET ?? '',
      }),
    });
    if (!response.ok) throw new Error('Content Hub OAuth HTTP ' + response.status);
    const data: { access_token?: string; expires_in?: number } = await response.json();
    if (!data.access_token) throw new Error('Content Hub did not issue a token');
    access = { token: data.access_token, until: Date.now() + Math.max(0, (data.expires_in ?? 60) - 30) * 1000 };
    return access.token;
  })().finally(() => { authenticating = undefined; });
  return authenticating;
}

async function get<T>(path: string, revalidate = 60, body?: object) {
  const host = origin();
  const url = new URL(path, host);
  if (url.origin !== host.origin || url.username || url.password || !url.pathname.startsWith('/api/')) {
    throw new Error('Unexpected Content Hub API link');
  }
  const response = await fetch(url, {
    ...(body && { method: 'POST', body: JSON.stringify(body) }),
    headers: {
      Authorization: 'Bearer ' + await token(),
      Accept: 'application/json',
      ...(body && { 'X-ApiVersion': '3', 'Content-Type': 'application/json' }),
    },
    redirect: 'error', signal: AbortSignal.timeout(5000), next: { revalidate },
  });
  if (!response.ok) throw new Error('Content Hub catalog HTTP ' + response.status);
  return response.json() as Promise<T>;
}

const query = (expression: string, take = 2, culture = 'en-US', skip = 0, revalidate?: number) =>
  get<Query>('/api/entities/query?' + new URLSearchParams({ query: expression, take: String(take), culture, skip: String(skip) }), revalidate);

const catalogId = cache(async () => {
  const result = await query('Definition.Name == "M.PCM.Catalog" AND Identifier == "SignalDesk.Demo.Catalog"');
  const id = result.items[0]?.id;
  if (result.total_items !== 1 || !Number.isSafeInteger(id)) throw new Error('Signal & Desk catalog could not be identified');
  return id;
});

function localized(value: unknown, culture: string) {
  if (typeof value === 'string') return value.trim();
  if (!value || typeof value !== 'object') return '';
  const texts = value as Record<string, unknown>;
  const text = texts[culture] ?? texts['en-US'];
  return typeof text === 'string' ? text.trim() : '';
}

const cultureFor = (locale: Locale) => locale === 'es' ? 'es-ES' : 'en-US';
const productFilter = async () =>
  `Definition.Name == "M.PCM.Product" AND Parent('PCMCatalogToProduct').id == ${await catalogId()}`;

function productFacts(product: Entity, culture: string) {
  const properties = product.properties ?? {};
  const sku = properties.ProductNumber;
  const title = localized(properties.ProductLabel, culture) || localized(properties.ProductName, culture);
  if (typeof sku !== 'string' || !skuPattern.test(sku) || !title) {
    throw new Error('Content Hub product is missing a valid SKU or name');
  }
  return {
    sku, title,
    summary: localized(properties.ProductShortDescription, culture),
    details: localized(properties.ProductLongDescription, culture),
  };
}

async function queryAll(expression: string, culture: string) {
  const items: Entity[] = [];
  while (true) {
    const page = await query(expression, 50, culture, items.length);
    items.push(...page.items);
    if (items.length >= page.total_items) return items;
    if (!page.items.length) throw new Error('Content Hub returned an incomplete catalog');
  }
}

const cacheCatalogList = { revalidate: 60 };
const cachedCatalogEntities = unstable_cache(
  async (locale: Locale, category?: number) => {
    const expression = await productFilter();
    const culture = cultureFor(locale);
    if (!category) return queryAll(expression, culture);
    const families = await queryAll(
      `Definition.Name == "M.PCM.ProductFamily" AND Parent('PCMProductCategoryToProductFamily').id == ${category}`, culture,
    );
    const filters = families.filter(({ id }) => Number.isSafeInteger(id) && id > 0)
      .map(({ id }) => `Parent('PCMProductFamilyToProduct').id == ${id}`);
    return filters.length ? queryAll(`${expression} AND (${filters.join(' OR ')})`, culture) : [];
  },
  ['signal-desk-catalog-entities', CONTENT_HUB_ORIGIN ?? ''], cacheCatalogList,
);

export const listCatalogProducts = cache(async (locale: Locale) => {
  const entities = await cachedCatalogEntities(locale, undefined);
  const products = entities.map(item => productFacts(item, cultureFor(locale)));
  if (new Set(products.map(({ sku }) => sku)).size !== products.length) throw new Error('Ambiguous Content Hub product SKU');
  return products;
});

export const listShopCategories = unstable_cache(async (locale: Locale) => {
  if (!catalogConnected) return [];
  const culture = cultureFor(locale);
  const categories = await queryAll('Definition.Name == "M.PCM.ProductCategory"', culture);
  return categories.flatMap(({ id, identifier, properties }) => {
    const label = localized(properties?.ProductCategoryLabel, culture) || localized(properties?.ProductCategoryName, culture);
    return identifier?.startsWith('SignalDesk.Demo.Category.') && Number.isSafeInteger(id) && id > 0 && label
      ? [{ id, label }] : [];
  });
}, ['signal-desk-shop-categories', CONTENT_HUB_ORIGIN ?? ''], cacheCatalogList);

function relatedId(link?: EntityLink) {
  const id = link?.id ?? Number(link?.href?.split('/').at(-1));
  return Number.isSafeInteger(id) && id > 0 ? id : undefined;
}

type BulkFilter = { type: 'Id'; operator: 'Equals'; value: number }
  | { type: 'Relation'; relation: string; parent_id: number };

async function readImageEntities(
  filters: BulkFilter[],
  culture: string,
  properties: string[],
  relation?: { name: string; role: 'Parent' | 'Child' },
) {
  if (!filters.length) return [];
  const items: Entity[] = [];
  for (let skip = 0; ; ) {
    const page = await get<{ items: { entity: Entity }[]; total_items: number }>('/api/entities/query', 0, {
      query: {
        filter: { type: 'Composite', operator: 'OR', children: filters },
        skip, take: 50,
        sorting: [{ field_type: 'System', field: 'Id', order: 'Asc' }],
      },
      load_configuration: {
        load_entities: true,
        culture_option: { load_option: 'Custom', cultures: [culture] },
        property_option: properties.length ? { load_option: 'Custom', properties } : { load_option: 'None' },
        relation_option: relation ? { load_option: 'Custom', relations: [relation] } : { load_option: 'None' },
      },
    });
    items.push(...page.items.map(({ entity }) => entity));
    skip += page.items.length;
    if (skip >= page.total_items) return items;
    if (!page.items.length) throw new Error('Content Hub returned an incomplete image query');
  }
}

const idFilter = (value: number): BulkFilter => ({ type: 'Id', operator: 'Equals', value });
const previewProperties = ['Resource', 'RelativeUrl', 'ActivationDate', 'ExpirationDate', 'IsDisabled'];

const readShopImages = unstable_cache(async (locale: Locale, productIds: number[]) => {
  const culture = cultureFor(locale);
  const products = await readImageEntities(productIds.map(idFilter), culture, [],
    { name: 'PCMProductToMasterAsset', role: 'Parent' });
  const assetByProduct = new Map(products.flatMap(({ id, relations }) => {
    const assetId = relatedId(relations?.PCMProductToMasterAsset?.children?.[0]);
    return assetId === undefined ? [] : [[id, assetId] as const];
  }));
  const assetIds = [...new Set(assetByProduct.values())];
  const links = await readImageEntities(assetIds.map(parent_id => ({
    type: 'Relation', relation: 'AssetToPublicLink', parent_id,
  })), culture, previewProperties, { name: 'AssetToPublicLink', role: 'Child' });
  const urlByAsset = new Map<number, string>();
  for (const link of links) {
    const url = previewUrl(link);
    if (!url) continue;
    for (const parent of link.relations?.AssetToPublicLink?.parents ?? []) {
      const id = relatedId(parent);
      if (id !== undefined && !urlByAsset.has(id)) urlByAsset.set(id, url);
    }
  }
  const assets = await readImageEntities([...urlByAsset.keys()].map(idFilter), culture, ['SC.Asset.AltText']);
  const altByAsset = new Map(assets.map(asset => [asset.id, localized(asset.properties?.['SC.Asset.AltText'], culture)]));
  return productIds.map(id => {
    const assetId = assetByProduct.get(id);
    const src = assetId === undefined ? undefined : urlByAsset.get(assetId);
    return src && assetId !== undefined ? { src, alt: altByAsset.get(assetId) ?? '' } : null;
  });
}, ['signal-desk-shop-bulk-preview-images', CONTENT_HUB_ORIGIN ?? ''], cacheCatalogList);

export async function readShopCatalogPage(locale: Locale, offset: number, size: number, category?: number) {
  const entities = await cachedCatalogEntities(locale, category);
  const page = entities.sort((left, right) => left.id - right.id).slice(offset, offset + size);
  const images = await readShopImages(locale, page.map(({ id }) => id)).catch(error => {
    console.warn('Unable to load DAM previews for this Shop batch', error instanceof Error ? error.message : '');
    return [];
  });
  const items = page.map((item, index) => ({ ...productFacts(item, cultureFor(locale)), image: images[index] ?? undefined }));
  return { items, nextOffset: offset + size < entities.length ? offset + size : null };
}

function previewUrl(link: Entity) {
  const properties = link.properties;
  const relative = properties?.RelativeUrl;
  const expiry = properties?.ExpirationDate;
  const activation = properties?.ActivationDate;
  if (typeof relative === 'string' && /^[\w.-]+(?:\/[\w.-]+)*$/.test(relative) &&
      relative.split('/').every(segment => segment !== '.' && segment !== '..') &&
      properties?.Resource === 'preview' && !properties.IsDisabled &&
      (typeof expiry !== 'string' || !expiry || Date.parse(expiry) > Date.now()) &&
      (typeof activation !== 'string' || !activation || Date.parse(activation) <= Date.now())) {
    return new URL('/api/public/content/' + relative, origin()).href;
  }
}

async function publicImage(product: Entity, culture: string) {
  const relation = product.relations?.PCMProductToMasterAsset;
  const children = relation?.children ?? (relation?.href ? (await get<Relation>(relation.href, 0)).children : []);
  const assetId = relatedId(children?.[0]);
  if (assetId === undefined) return undefined;
  const links = await query(`Definition.Name == "M.PublicLink" AND Parent('AssetToPublicLink').id == ${assetId}`, 10, 'en-US', 0, 0);
  for (const match of links.items) {
    if (!Number.isSafeInteger(match.id)) continue;
    const link = match.properties && 'RelativeUrl' in match.properties
      ? match : await get<Entity>('/api/entities/' + match.id, 0);
    const src = previewUrl(link);
    if (src) {
      const asset = await get<Entity>('/api/entities/' + assetId + '?culture=' + culture, 0);
      return { src, alt: localized(asset.properties?.['SC.Asset.AltText'], culture) };
    }
  }
}

const productImage = (product: Entity, culture: string) => publicImage(product, culture).catch(error => {
  console.warn('Unable to load the DAM preview for product entity', product.id, error instanceof Error ? error.message : '');
  return undefined;
});

async function loadProductDetails(sku: string, locale: Locale) {
  const culture = cultureFor(locale);
  const expression = `${await productFilter()} AND String("ProductNumber") == ${JSON.stringify(sku)}`;
  const result = await query(expression, 2, culture, 0, 0);
  if (!result.total_items) return null;
  const id = result.items[0]?.id;
  if (result.total_items !== 1 || !Number.isSafeInteger(id)) throw new Error('Ambiguous Content Hub product ' + sku);
  const product = result.items[0];
  const facts = productFacts(product, culture);
  if (facts.sku !== sku) throw new Error('Content Hub returned a different product number');
  return {
    ...facts,
    image: await productImage(product, culture),
  };
}

// Cache localized product facts and public image metadata as one result.
const cachedProductDetails = unstable_cache(
  loadProductDetails,
  ['signal-desk-product-details', CONTENT_HUB_ORIGIN ?? '', String(productDetailTtl)],
  { revalidate: productDetailTtl },
);

export const readCatalogProduct = cache(async (sku: string, locale: Locale) => {
  if (!catalogConnected || !skuPattern.test(sku)) return undefined;
  return (await cachedProductDetails(sku, locale)) ?? undefined;
});
