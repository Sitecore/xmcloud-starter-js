import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const definition = 'M.PublicLink';
const rendition = 'preview';
const approvedIdentifier = 'M.Final.LifeCycle.Status.Approved';
const manifest = new URL('../demo/product-catalog.json', import.meta.url);

async function relation(entity, name, get) {
  const value = entity.relations?.[name];
  return value?.href ? get(value.href) : value;
}

function usablePreview(link) {
  const { Resource, IsDisabled, ExpirationDate, ActivationDate } = link.properties ?? {};
  return Resource === rendition && !IsDisabled &&
    (!ExpirationDate || Date.parse(ExpirationDate) > Date.now()) &&
    (!ActivationDate || Date.parse(ActivationDate) <= Date.now());
}

async function verifyDelivery(get, href, host) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const link = await get(href);
    const path = link.properties?.RelativeUrl;
    if (usablePreview(link) && typeof path === 'string' && /^[\w.-]+(?:\/[\w.-]+)*$/.test(path) &&
        path.split('/').every(segment => segment !== '.' && segment !== '..')) {
      const url = new URL('/api/public/content/' + path, host);
      const response = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(15000) });
      if (response.ok && response.headers.get('content-type')?.startsWith('image/')) return;
    }
    if (attempt < 7) await delay(2000);
  }
  throw new Error('Content Hub did not serve the preview through an anonymous image request.');
}

export async function seedDamPublicLinks({ get, query, api, host, sku }) {
  const groups = JSON.parse(await readFile(manifest, 'utf8'));
  const seed = groups.flatMap(group => group.products).filter(product => !sku || product.sku === sku);
  if (!seed.length) throw new Error('No seeded product matches the requested SKU.');

  const { items: catalogs } = await query('Definition.Name == "M.PCM.Catalog" AND Identifier == "SignalDesk.Demo.Catalog"', 2);
  if (catalogs.length !== 1) throw new Error('Could not identify the Signal & Desk catalog.');
  const { items: products, total_items: productCount } = await query(
    `Definition.Name == "M.PCM.Product" AND Parent('PCMCatalogToProduct').id == ${catalogs[0].id}`, 100,
  );
  if (products.length < productCount) throw new Error('The Signal & Desk product results are incomplete.');
  const productBySku = new Map(products.map(product => [product.properties?.ProductNumber, product]));
  const statusByLink = new Map();
  const counts = { ready: 0, missing: 0, pending: 0 };

  for (const record of seed) {
    const product = productBySku.get(record.sku);
    if (!product) {
      console.log('Product not yet seeded:', record.sku);
      counts.missing++;
      continue;
    }
    const master = await relation(product, 'PCMProductToMasterAsset', get);
    const [assetLink] = master?.children ?? [];
    if (!assetLink?.href) throw new Error('No DAM master asset for ' + record.sku);
    const asset = await get(assetLink.href);
    if (asset.properties?.FileName !== 'signal-desk-' + basename(record.image)) {
      throw new Error('The master asset differs from the demo image for ' + record.sku);
    }
    const statusRelation = asset.relations?.FinalLifeCycleStatusToAsset;
    const lifecycle = statusRelation?.parent ?? (await relation(asset, 'FinalLifeCycleStatusToAsset', get))?.parent;
    if (lifecycle?.href && !statusByLink.has(lifecycle.href)) {
      statusByLink.set(lifecycle.href, (await get(lifecycle.href)).identifier);
    }
    if (statusByLink.get(lifecycle?.href) !== approvedIdentifier || !asset.renditions?.[rendition]) {
      console.log('Waiting for approval or preview rendition:', record.sku, '#' + asset.id);
      counts.pending++;
      continue;
    }

    const links = await relation(asset, 'AssetToPublicLink', get);
    let existing;
    for (const child of links?.children ?? []) {
      if (child.href && usablePreview(await get(child.href))) {
        existing = child.href;
        break;
      }
    }
    if (!existing) {
      const identifier = 'SignalDesk.Demo.PublicPreview.' + record.sku + '.' + asset.id;
      const wasCreated = () => query(`Definition.Name == "${definition}" AND Identifier == "${identifier}"`, 1);
      try {
        const created = await api('/api/entities', 'POST', {
          id: 0,
          identifier,
          entitydefinition: { href: new URL('/api/entitydefinitions/' + definition, host).href },
          properties: { Resource: rendition },
          relations: { AssetToPublicLink: { parents: [{ href: assetLink.href }] } },
        });
        existing = created.location;
      } catch (error) {
        if (error.http === 403) throw new Error('The DAM OAuth identity needs permission to create public links.');
        if (error.http !== 409 && error.http !== 400) throw error;
        const { items } = await wasCreated();
        if (!items.length) throw error;
        existing = '/api/entities/' + items[0].id;
      }
      if (!existing) throw new Error('Content Hub did not return a public-link record for ' + record.sku);
    }
    await verifyDelivery(get, existing, host);
    counts.ready++;
    console.log('Verified public preview:', record.sku, '#' + asset.id);
  }
  console.log('Product public links:', counts.ready, 'ready,', counts.pending, 'waiting for approval or rendition,', counts.missing, 'products missing');
  return counts;
}
