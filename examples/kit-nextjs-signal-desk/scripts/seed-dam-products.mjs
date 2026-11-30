import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const locales = ['en-US', 'es-ES'];
const productDefinition = 'M.PCM.Product';
const familyDefinition = 'M.PCM.ProductFamily';
const categoryDefinition = 'M.PCM.ProductCategory';
const brandDefinition = 'M.Brand';
const catalogDefinition = 'M.PCM.Catalog';
const manifest = new URL('../demo/product-catalog.json', import.meta.url);
const assetManifest = new URL('../demo/asset-copies/asset-metadata.json', import.meta.url);
const sandbox = 'https://signal-desk-dam.sitecoresandbox.cloud';
const coverFile = (key) => 'catalog-covers/' + key + '-cover.png';

const readJson = async (file) => JSON.parse(await readFile(file, 'utf8'));
const entityPath = (id) => '/api/entities/' + id;
const definitionPath = (name) => '/api/entitydefinitions/' + name;

function schemaMembers(value, members = new Map()) {
  if (!value || typeof value !== 'object') return members;
  if (value.name && (value.type || value.role || value.kind)) members.set(value.name, value);
  for (const node of Object.values(value)) schemaMembers(node, members);
  return members;
}

function property(schema, name, text) {
  const member = schemaMembers(schema).get(name);
  if (!member) throw new Error('Missing Content Hub property ' + name);
  const multilingual = member.is_multilanguage ?? member.is_multi_language ?? member.isMultiLanguage;
  return typeof text === 'object' && !multilingual ? text['en-US'] : text;
}

function linkRelation(schema, name, cardinality, href) {
  if (!schemaMembers(schema).has(name)) throw new Error('Missing Content Hub relation ' + name);
  const link = { href };
  return { [name]: { [cardinality]: cardinality.endsWith('s') || cardinality === 'children' ? [link] : link } };
}

async function findOne(query, definition, propertyName, value) {
  const result = await query(
    `Definition.Name == "${definition}" AND String("${propertyName}") == ${JSON.stringify(value)}`, 2,
  );
  if (!Array.isArray(result.items) || result.items.length > 1) {
    throw new Error('Expected a unique ' + definition + ' match for ' + value);
  }
  return result.items[0];
}

function entityLink(host, entity) {
  if (!Number.isSafeInteger(entity.id) || entity.id <= 0) throw new Error('Missing a valid Content Hub entity ID.');
  return new URL(entityPath(entity.id), host).href;
}

async function relationLinks(get, entity, name, shape) {
  const inline = entity.relations?.[name];
  const relation = inline?.href ? await get(inline.href) : inline;
  const links = relation?.[shape];
  return (Array.isArray(links) ? links : links ? [links] : []).map(({ href }) => href);
}

function verifyProperties(entity, properties) {
  for (const [key, expected] of Object.entries(properties)) {
    const actual = entity.properties?.[key];
    const matches = typeof expected === 'object'
      ? Object.entries(expected).every(([culture, value]) => actual?.[culture] === value)
      : actual === expected;
    if (!matches) throw new Error('Could not verify ' + key + ' on ' + entity.identifier);
  }
}

export async function seedDamProducts({ get, query, api, host, importImages, onProduct = () => {}, onCover = () => {} }) {
  const [groups, assets, categorySchema, familySchema, productSchema, brandSchema, catalogSchema] = await Promise.all([
    readJson(manifest), readJson(assetManifest),
    get(definitionPath(categoryDefinition)), get(definitionPath(familyDefinition)), get(definitionPath(productDefinition)),
    get(definitionPath(brandDefinition)), get(definitionPath(catalogDefinition)),
  ]);
  const products = groups.flatMap(({ products }) => products);
  if (new Set(products.map(({ sku }) => sku)).size !== products.length) throw new Error('Duplicate seed SKUs.');
  const assetByFile = new Map(assets.map((asset) => [asset.file, asset]));
  const files = new Set([
    coverFile('catalog'), ...groups.map(({ key }) => coverFile(key)), ...products.map(({ image }) => image),
  ]);
  for (const file of files) {
    if (!assetByFile.has(file)) throw new Error('Asset manifest is missing ' + file);
  }
  const toImport = new Set([...files].filter((file) => host !== sandbox || !assetByFile.get(file).contentHubAssetId));
  const imported = toImport.size ? await importImages(toImport) : new Map();
  const images = new Map();
  for (const image of files) {
    const asset = assetByFile.get(image);
    const filename = 'signal-desk-' + basename(image);
    const knownId = imported.get(image) ?? (host === sandbox ? asset.contentHubAssetId : undefined);
    const recorded = knownId
      ? await get(entityPath(knownId)).catch((error) => {
        if ((error.status ?? error.http) !== 404) throw error;
      })
      : undefined;
    if (recorded?.properties?.FileName === filename) {
      images.set(image, { ...asset, id: recorded.id, href: entityLink(host, recorded) });
      continue;
    }
    const existing = await findOne(query, 'M.Asset', 'FileName', filename);
    if (!existing) throw new Error('Import the DAM image first: ' + filename);
    const entity = await get(entityPath(existing.id));
    if (entity.properties?.FileName !== filename) throw new Error('DAM image does not match ' + filename);
    images.set(image, { ...asset, id: entity.id, href: entityLink(host, entity) });
  }

  async function ensure(schema, definition, lookup, identifier, properties, relations = {}, cover) {
    const coverRelation = cover ? linkRelation(schema, cover.name, 'children', cover.image.href) : {};
    const match = await findOne(query, definition, lookup, properties[lookup]);
    let href = match && entityLink(host, match);
    if (!href) {
      const created = await api('/api/entities', 'POST', {
        id: 0, identifier, entitydefinition: { href: schema.self?.href ?? new URL(definitionPath(definition), host).href },
        cultures: locales, properties, relations: { ...relations, ...coverRelation },
      });
      href = created.location;
      if (!href) throw new Error('Content Hub did not return the new link for ' + identifier);
    }
    const entity = await get(href);
    verifyProperties(entity, properties);
    for (const [name, relation] of Object.entries(relations)) {
      const [shape, expected] = Object.entries(relation)[0];
      const actual = await relationLinks(get, entity, name, shape);
      for (const { href } of Array.isArray(expected) ? expected : [expected]) {
        if (!actual.some((link) => new URL(link, host).pathname === new URL(href, host).pathname)) {
          throw new Error('Could not verify ' + name + ' on ' + identifier);
        }
      }
    }
    if (cover) {
      let linked = await relationLinks(get, entity, cover.name, 'children');
      if (!linked.length) {
        await api(href, 'PUT', {
          id: entity.id, identifier: entity.identifier, version: entity.version,
          entitydefinition: entity.entitydefinition, cultures: entity.cultures,
          properties: {}, relations: coverRelation,
        });
        linked = await relationLinks(get, await get(href), cover.name, 'children');
      }
      if (!linked.some((link) => new URL(link, host).pathname === new URL(cover.image.href).pathname)) {
        throw new Error('The cover on ' + identifier + ' differs from the seed image.');
      }
      onCover({ entityId: entity.id, assetId: cover.image.id });
    }
    return entity;
  }

  const prefix = 'SignalDesk.Demo.';
  const label = { 'en-US': 'Signal & Desk', 'es-ES': 'Signal & Desk' };
  const brand = await ensure(brandSchema, brandDefinition, 'BrandName', prefix + 'Brand', {
    BrandName: property(brandSchema, 'BrandName', 'Signal & Desk'),
    BrandLabel: property(brandSchema, 'BrandLabel', label),
  });
  const catalog = await ensure(catalogSchema, catalogDefinition, 'CatalogName', prefix + 'Catalog', {
    CatalogName: property(catalogSchema, 'CatalogName', 'Signal & Desk'),
    CatalogLabel: property(catalogSchema, 'CatalogLabel', label),
    CatalogDescription: property(catalogSchema, 'CatalogDescription', {
      'en-US': 'Workspace and meeting room equipment for individual shoppers and business teams.',
      'es-ES': 'Equipamiento para puestos de trabajo y salas de reuniones, para particulares y equipos de empresa.',
    }),
  }, {}, { name: 'PCMCatalogToMasterAsset', image: images.get(coverFile('catalog')) });
  for (const group of groups) {
    const name = group.label['en-US'];
    const category = await ensure(categorySchema, categoryDefinition, 'ProductCategoryName',
      prefix + 'Category.' + group.key, {
        ProductCategoryName: property(categorySchema, 'ProductCategoryName', name),
        ProductCategoryLabel: property(categorySchema, 'ProductCategoryLabel', group.label),
      });
    const family = await ensure(familySchema, familyDefinition, 'ProductFamilyName',
      prefix + 'Family.' + group.key, {
        ProductFamilyName: property(familySchema, 'ProductFamilyName', name),
        ProductFamilyLabel: property(familySchema, 'ProductFamilyLabel', group.label),
      }, {
        ...linkRelation(familySchema, 'PCMProductCategoryToProductFamily', 'parents', entityLink(host, category)),
        ...linkRelation(familySchema, 'PCMBrandToProductFamily', 'parents', entityLink(host, brand)),
      }, { name: 'PCMProductFamilyToMasterAsset', image: images.get(coverFile(group.key)) });
    const productIds = new Set();
    for (const record of group.products) {
      const image = images.get(record.image);
      const product = await ensure(productSchema, productDefinition, 'ProductNumber',
        prefix + 'Product.' + record.sku, {
          ProductName: property(productSchema, 'ProductName', image.title),
          ProductLabel: property(productSchema, 'ProductLabel', { 'en-US': image.title, 'es-ES': image.titleEs }),
          ProductNumber: property(productSchema, 'ProductNumber', record.sku),
          ProductShortDescription: property(productSchema, 'ProductShortDescription', record.description),
        }, {
          ...linkRelation(productSchema, 'PCMProductFamilyToProduct', 'parents', entityLink(host, family)),
          ...linkRelation(productSchema, 'PCMCatalogToProduct', 'parents', entityLink(host, catalog)),
          ...linkRelation(productSchema, 'PCMProductToMasterAsset', 'children', image.href),
        });
      productIds.add(product.id);
      onProduct({ id: product.id, sku: record.sku, category: group.key, assetId: image.id });
    }
    for (let attempt = 0; ; attempt += 1) {
      const families = await query(
        `Definition.Name == "${familyDefinition}" AND Parent('PCMProductCategoryToProductFamily').id == ${category.id}`, 100,
      );
      const members = await query(
        `Definition.Name == "${productDefinition}" AND Parent('PCMProductFamilyToProduct').id == ${family.id} AND Parent('PCMCatalogToProduct').id == ${catalog.id}`, 100,
      );
      const familyIds = new Set(families.items.map(({ id }) => id));
      const linkedIds = new Set(members.items.map(({ id }) => id));
      if (familyIds.has(family.id) && [...productIds].every((id) => linkedIds.has(id))) {
        console.log('Verified category:', group.key, productIds.size, 'products');
        break;
      }
      if (attempt === 3) {
        throw new Error('Could not verify category ' + group.key + ': category family IDs [' +
          [...familyIds].join(', ') + '], family product IDs [' + [...linkedIds].join(', ') + ']');
      }
      await delay(2000 * (attempt + 1));
    }
  }
  return { brandId: brand.id, catalogId: catalog.id };
}
