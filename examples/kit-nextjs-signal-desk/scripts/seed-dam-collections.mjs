import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const definition = 'M.Collection';
const relationName = 'CollectionToAsset';
const coverRelationName = 'CollectionToMasterAsset';
const sandbox = 'https://signal-desk-dam.sitecoresandbox.cloud';
const manifest = new URL('../demo/dam-collections.json', import.meta.url);
const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'));
const entityPath = (id) => '/api/entities/' + id;
const optionId = (value) => typeof value === 'object' ? value?.identifier : value;

export async function seedDamCollections({ host, get, findEntity, query, api, assetManifest }) {
  const [collections, assets, schema] = await Promise.all([
    readJson(manifest), readJson(assetManifest), get('/api/entitydefinitions/' + definition),
  ]);
  const members = schema.member_groups.flatMap(({ members }) => members);
  const typeMember = members.find(({ name }) => name === 'CollectionType');
  const assetMember = members.find(({ name }) => name === relationName);
  const coverMember = members.find(({ name }) => name === coverRelationName);
  if (!typeMember?.datasource?.href || assetMember?.role !== 'Parent' ||
      coverMember?.role !== 'Parent' || coverMember.cardinality !== 'ManyToMany') {
    throw new Error('This Content Hub instance has an unexpected asset collection schema.');
  }
  const optionList = await get(typeMember.datasource.href);
  const options = new Map(optionList.values.map(({ identifier, labels }) => [labels?.['en-US'] ?? identifier, identifier]));
  const assetByFile = new Map(assets.map((asset) => [asset.file, asset]));
  const assetLinks = new Map();

  // Resolve all assets and option values before creating either collection.
  for (const collection of collections) {
    if (!options.has(collection.type)) throw new Error('Unknown collection type ' + collection.type);
    if (!collection.assets.includes(collection.cover)) {
      throw new Error('The cover must be a member of ' + collection.name);
    }
    for (const file of collection.assets) {
      if (assetLinks.has(file)) continue;
      const record = assetByFile.get(file);
      if (!record) throw new Error('Asset manifest is missing ' + file);
      const filename = 'signal-desk-' + basename(file);
      const recorded = host === sandbox && record.contentHubAssetId
        ? await get(entityPath(record.contentHubAssetId)).catch((error) => {
          if (error.http !== 404) throw error;
        })
        : undefined;
      const match = recorded?.properties?.FileName === filename
        ? recorded : await findEntity('M.Asset', 'FileName', filename);
      if (!Number.isSafeInteger(match?.id)) throw new Error('Import the DAM asset first: ' + filename);
      assetLinks.set(file, new URL(entityPath(match.id), host).href);
    }
  }

  async function children(entity) {
    const relation = entity.relations?.[relationName];
    const data = relation?.href ? await get(relation.href) : relation;
    if (Array.isArray(data?.children)) return data.children;
    const related = await query(`Definition.Name == "M.Asset" AND Parent('${relationName}').id == ${entity.id}`, 100);
    if (!Array.isArray(related.items) || related.next?.href || related.total_items > related.items.length) {
      throw new Error('Could not read the full asset membership of collection ' + entity.id);
    }
    return related.items.map(({ id }) => ({ href: new URL(entityPath(id), host).href }));
  }

  async function covers(entity) {
    const relation = entity.relations?.[coverRelationName];
    const data = relation?.href ? await get(relation.href) : relation;
    if (Array.isArray(data?.children)) return data.children;
    if (!data) return [];
    throw new Error('Could not read the cover of collection ' + entity.id);
  }

  for (const collection of collections) {
    const identifier = 'SignalDesk.Demo.Collection.' + collection.key;
    const desired = collection.assets.map((file) => ({ href: assetLinks.get(file) }));
    const cover = { href: assetLinks.get(collection.cover) };
    const pathOf = ({ href }) => new URL(href, host).pathname;
    const properties = {
      CollectionName: collection.name,
      Description: collection.description,
      CollectionType: { identifier: options.get(collection.type) },
    };
    const existing = await findEntity(definition, 'CollectionName', collection.name);
    let href = existing && entityPath(existing.id);
    let expectedCovers = [cover];
    if (href) {
      const entity = await get(href);
      if (entity.identifier !== identifier) throw new Error('A collection already uses the name ' + collection.name);
      const savedType = optionId(entity.properties?.CollectionType);
      if (savedType && savedType !== properties.CollectionType.identifier) {
        throw new Error('The collection type differs from the seed for ' + collection.name);
      }
      const [current, currentCovers] = await Promise.all([children(entity), covers(entity)]);
      const present = new Set(current.map(pathOf));
      const added = desired.filter((link) => !present.has(pathOf(link)));
      if (currentCovers.length) expectedCovers = currentCovers;
      if (!savedType || added.length || !currentCovers.length) {
        await api(href, 'PUT', {
          id: entity.id, identifier, version: entity.version,
          entitydefinition: entity.entitydefinition, cultures: entity.cultures,
          properties: savedType ? {} : { CollectionType: properties.CollectionType },
          relations: {
            ...(added.length ? { [relationName]: { children: [...current, ...added] } } : {}),
            ...(!currentCovers.length ? { [coverRelationName]: { children: [cover] } } : {}),
          },
        });
      }
    } else {
      const created = await api('/api/entities', 'POST', {
        id: 0, identifier, entitydefinition: { href: schema.self.href },
        cultures: ['en-US'], properties: { ...properties, IsPublic: false },
        relations: {
          [relationName]: { children: desired },
          [coverRelationName]: { children: [cover] },
        },
      });
      href = created.location;
      if (!href) throw new Error('Content Hub did not return a link for ' + collection.name);
    }
    const saved = await get(href);
    if (optionId(saved.properties?.CollectionType) !== properties.CollectionType.identifier) {
      throw new Error('Could not verify type for ' + collection.name + ': expected ' + properties.CollectionType.identifier +
        ', got ' + JSON.stringify(saved.properties?.CollectionType));
    }
    for (let attempt = 0; ; attempt += 1) {
      const entity = await get(href);
      const [linkedAssets, linkedCovers] = await Promise.all([children(entity), covers(entity)]);
      const linked = new Set(linkedAssets.map(pathOf));
      const missing = desired.filter((link) => !linked.has(pathOf(link)));
      const coverPaths = new Set(linkedCovers.map(pathOf));
      if (!missing.length && expectedCovers.every((link) => coverPaths.has(pathOf(link)))) break;
      if (attempt === 3) {
        throw new Error('Could not verify cover and member assets for collection ' + saved.id +
          '. Covers: ' + [...coverPaths].join(', ') + '. Missing members: ' + missing.map(pathOf).join(', '));
      }
      await delay(1500 * (attempt + 1));
    }
    console.log('Verified collection:', collection.name, '#' + saved.id, 'with ' + desired.length + ' seed assets');
    const seededCover = expectedCovers.some((link) => pathOf(link) === pathOf(cover));
    console.log(seededCover ? 'Verified collection cover: ' + collection.cover + ' (' + pathOf(cover) + ')' :
      'Verified existing collection cover for ' + collection.name);
  }
}
