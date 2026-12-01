import { open, readFile, realpath, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const sandbox = 'https://signal-desk-dam.sitecoresandbox.cloud';
const [origin, manifestFile, checkpointFile, mode, value, ...flags] = process.argv.slice(2);
const existingOnly = flags.includes('--existing-only');
const host = new URL(origin);
const types = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
const requiredFields = ['Title', 'Description', 'SC.Asset.AltText'];
const locales = ['en-US', 'es-ES'];
const tagNamePattern = /^[a-z0-9]+(?:[ -][a-z0-9]+)*$/i;

let accessToken = '';
for await (const chunk of process.stdin) accessToken += chunk;
accessToken = accessToken.trim();

async function request(path, options = {}) {
  const url = new URL(path, host);
  if (host.protocol !== 'https:' || url.origin !== host.origin || url.username || url.password) {
    throw new Error('Content Hub returned an unexpected API origin.');
  }
  let response;
  for (let attempt = 0; ; attempt++) {
    response = await fetch(url, {
      ...options,
      redirect: 'error',
      headers: { Authorization: 'Bearer ' + accessToken, Accept: 'application/json', ...options.headers },
      signal: AbortSignal.timeout(60_000),
    });
    if (response.status !== 429 || attempt >= 5 || !['products', 'public-links'].includes(mode)) break;
    const wait = Number(response.headers.get('retry-after')) * 1000 || 5000 * (attempt + 1);
    await response.body?.cancel();
    await delay(Math.min(wait, 60_000));
  }
  if (!response.ok) {
    const requestId = response.headers.get('x-request-id') ?? response.headers.get('cf-ray');
    const error = new Error([options.method ?? 'GET', url.pathname, 'HTTP', response.status,
      requestId && 'request ' + requestId].filter(Boolean).join(' '));
    error.http = response.status;
    throw error;
  }
  return response;
}

const post = (path, data) => request(path, json('POST', data));
const get = async (path) => (await request(path)).json();
function json(method, data) {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) };
}

async function findEntity(definition, property, value) {
  const query = `Definition.Name == "${definition}" AND String("${property}") == ${JSON.stringify(value)}`;
  const result = await queryEntities(query, 2);
  if (!Array.isArray(result.items) || result.items.length > 1) {
    throw new Error('Could not uniquely resolve ' + definition + ' for ' + value);
  }
  return result.items[0];
}

function queryEntities(query, take) {
  return get('/api/entities/query?' + new URLSearchParams({ query, take: String(take) }));
}

async function seedApi(path, method, data) {
  const result = await request(path, json(method, data));
  return { location: result.headers.get('location') };
}

function tagResolver(definition, spanishLabels) {
  const cache = new Map();
  return async (label) => {
    const name = label.toLowerCase();
    if (cache.has(name)) return cache.get(name);
    const translations = { 'en-US': label, 'es-ES': spanishLabels[name] };
    const existing = await findEntity('M.Tag', 'TagName', name);
    let href = existing && new URL('/api/entities/' + existing.id, host).href;
    if (!href) {
      const created = await post('/api/entities', {
        id: 0,
        identifier: 'SignalDesk.Demo.Tag.' + name.replaceAll(' ', '_'),
        entitydefinition: { href: definition.self?.href ?? new URL('/api/entitydefinitions/M.Tag', host).href },
        cultures: locales,
        properties: { TagName: name, TagLabel: translations },
        relations: {},
      });
      href = created.headers.get('location');
      if (!href) throw new Error('Content Hub did not return a link for tag ' + name);
    }
    const tag = await get(href);
    if (typeof tag.properties?.TagName !== 'string' || tag.properties.TagName.toLowerCase() !== name) {
      throw new Error('Could not verify Content Hub tag ' + name);
    }
    const link = tag.self?.href ?? href;
    await ensureTagLabels(tag, link, translations);
    cache.set(name, link);
    return link;
  };
}

async function readTagLabels(link) {
  return Promise.all(locales.map((locale) => {
    const url = new URL(link, host);
    url.searchParams.set('culture', locale);
    return get(url);
  }));
}

async function ensureTagLabels(tag, link, translations) {
  const versions = await readTagLabels(link);
  const current = Object.assign({}, tag.properties?.TagLabel, ...versions.map((version) => version.properties?.TagLabel));
  const missing = Object.fromEntries(locales
    .filter((locale) => !cultureValue(current, locale)?.trim())
    .map((locale) => [locale, translations[locale]]));
  if (!Object.keys(missing).length) return;

  const cultures = [...new Set([...(tag.cultures ?? []), ...locales])];
  await request(link, json('PUT', {
    id: tag.id, identifier: tag.identifier, version: tag.version,
    entitydefinition: tag.entitydefinition, cultures,
    properties: { TagLabel: { ...current, ...missing } }, relations: {},
  }));
  const saved = await readTagLabels(link);
  for (const [index, locale] of locales.entries()) {
    const expected = missing[locale] ?? cultureValue(current, locale);
    if (cultureValue(saved[index].properties?.TagLabel, locale) !== expected) {
      throw new Error('Could not verify ' + locale + ' label on tag ' + tag.id);
    }
  }
  console.log('Verified bilingual labels:', tag.properties.TagName, '#' + tag.id);
}

async function tagParents(entity) {
  const relation = entity.relations?.TagToAsset;
  if (Array.isArray(relation?.parents)) return relation.parents;
  const data = await get(relation?.href ?? '/api/entities/' + entity.id + '/relations/TagToAsset');
  if (data.parents == null && data.self) return [];
  if (!Array.isArray(data.parents)) throw new Error('Unexpected TagToAsset relation for ' + entity.id);
  return data.parents;
}

async function saveTagLinks(route, names, loadTag) {
  const required = new Map();
  for (const name of new Set(names)) required.set(name, await loadTag(name));

  // Upload processing can finish after the first metadata write. Reapply only links still missing.
  for (let attempt = 0; attempt <= 4; attempt += 1) {
    const entity = await get(route);
    const parents = await tagParents(entity);
    const linked = new Set(parents.map(({ href }) => new URL(href, host).pathname));
    const missing = [...required].filter(([, href]) => !linked.has(new URL(href, host).pathname));
    if (!missing.length) return;
    if (attempt === 4) {
      throw new Error('Could not verify tags on asset ' + entity.id + ': ' + missing.map(([name]) => name).join(', '));
    }
    await request(route, json('PUT', {
      id: entity.id, identifier: entity.identifier, version: entity.version,
      entitydefinition: entity.entitydefinition, cultures: entity.cultures, properties: {},
      relations: { TagToAsset: { parents: [...parents, ...missing.map(([, href]) => ({ href }))] } },
    })).catch((error) => {
      if (error.http !== 409 && error.http !== 412) throw error;
    });
    await delay(4000 * (attempt + 1));
  }
}

function findMembers(object, found = new Map()) {
  if (!object || typeof object !== 'object') return found;
  if (requiredFields.includes(object.name)) found.set(object.name, object);
  for (const child of Object.values(object)) findMembers(child, found);
  return found;
}

async function inspectAsset(id) {
  const asset = await get('/api/entities/' + id + '?loadPermissions=true');
  const states = {};
  for (const [name, relation] of Object.entries(asset.relations ?? {})) {
    if (!/lifecycle|repository/i.test(name)) continue;
    const data = relation?.href ? await get(relation.href).catch(() => null) : relation;
    const parent = data?.parent ?? data?.parents?.[0];
    const item = parent?.href ? await get(parent.href).catch(() => null) : null;
    states[name] = item?.identifier ?? parent?.identifier ?? null;
  }
  const permissionData = asset.permissions?.href
    ? await get(asset.permissions.href).catch(() => null)
    : asset.requested_permissions;
  const permissions = permissionData?.permissions ?? permissionData?.items ?? permissionData;
  const allowed = Array.isArray(permissions)
    ? permissions.map((permission) => permission?.name ?? permission)
    : Object.keys(permissions ?? {}).filter((key) => permissions[key] === true);
  console.log(JSON.stringify({
    id: asset.id,
    identifier: asset.identifier,
    title: asset.properties?.Title,
    fileName: asset.properties?.FileName,
    createdById: asset.created_by?.href?.split('/').at(-1),
    states,
    renditions: Object.keys(asset.renditions ?? {}),
    permissions: allowed.filter((name) => ['Read', 'Update', 'Submit', 'Approve', 'DirectPublish'].includes(name)),
  }, null, 2));
}

async function importPhotos(selectedFiles) {
  const root = await realpath(dirname(manifestFile));
  const recorded = JSON.parse(await readFile(manifestFile, 'utf8'));
  if (!Array.isArray(recorded)) throw new Error('Expected a list of assets in the manifest.');
  const spanishLabels = JSON.parse(await readFile(resolve(root, 'dam-tag-labels.es-ES.json'), 'utf8'));
  const photos = recorded.filter((asset) => asset.altText &&
    (selectedFiles ? selectedFiles.has(asset.file) : mode !== 'file' || asset.file === value));
  if (photos.length === 0) throw new Error('No photo records matched the manifest selection.');

  const queue = await Promise.all(photos.map(async (asset) => {
    const path = await realpath(resolve(root, asset.file));
    const child = relative(root, path);
    const type = types[extname(path).toLowerCase()];
    const info = await stat(path);
    if (!child || child === '..' || child.startsWith('..' + sep) || isAbsolute(child) || !type || !info.isFile()) {
      throw new Error('Expected a PNG, JPEG, or WebP reference copy inside the manifest folder.');
    }
    if (!asset.title || !asset.titleEs || !asset.description || !asset.descriptionEs ||
        !asset.altText.en || !asset.altText['es-ES'] || !asset.category || !Array.isArray(asset.tags) ||
        !Array.isArray(asset.damTags) || !asset.damTags.length ||
        !asset.damTags.every((name) => typeof name === 'string' && tagNamePattern.test(name) &&
          typeof spanishLabels[name.toLowerCase()] === 'string' && spanishLabels[name.toLowerCase()].trim())) {
      throw new Error('Incomplete photo metadata for ' + asset.file);
    }
    return { asset, path, type, size: info.size };
  }));

  if (new Set(photos.map((asset) => asset.file)).size !== photos.length ||
      new Set(queue.map(({ path }) => basename(path).toLowerCase())).size !== photos.length) {
    throw new Error('Photo records must have unique filenames.');
  }
  const lockPath = checkpointFile + '.lock';
  const lock = await open(lockPath, 'wx').catch((error) => {
    if (error.code === 'EEXIST') throw new Error('An import already holds this checkpoint lock: ' + lockPath);
    throw error;
  });
  try {
    const state = await readFile(checkpointFile, 'utf8').then(JSON.parse, (error) => {
      if (error.code !== 'ENOENT') throw error;
      return { origin: host.origin, manifestFile, assets: {} };
    });
    if (state.origin !== host.origin || state.manifestFile !== manifestFile) {
      throw new Error('The checkpoint belongs to a different Content Hub instance or manifest.');
    }
    const checkpoint = async () => {
      const pending = checkpointFile + '.tmp';
      await writeFile(pending, JSON.stringify(state, null, 2) + '\n');
      await rename(pending, checkpointFile);
    };
    const [assetDefinition, tagDefinition] = await Promise.all([
      get('/api/entitydefinitions/M.Asset'), get('/api/entitydefinitions/M.Tag'),
    ]);
    const definitions = findMembers(assetDefinition);
    const loadTag = tagResolver(tagDefinition, spanishLabels);
    for (const item of queue) {
      const { asset } = item;
      const existing = state.assets[asset.file] ?? {};
      try {
        if (!existing.id && !existing.finalize) {
          const filename = 'signal-desk-' + basename(asset.file);
          let match;
          if (host.origin === sandbox && Number.isSafeInteger(asset.contentHubAssetId)) {
            const recorded = await get('/api/entities/' + asset.contentHubAssetId).catch((error) => {
              if (error.http !== 404) throw error;
            });
            if (recorded?.properties?.FileName === filename) match = recorded;
          }
          match ??= await findEntity('M.Asset', 'FileName', filename);
          if (match) {
            if (!Number.isSafeInteger(match.id)) throw new Error('Content Hub did not return a valid asset ID.');
            existing.id = match.id;
          }
        }
        state.assets[asset.file] = existing;
        if (existingOnly && !existing.id) throw new Error('No existing asset matched. Update-only mode did not upload a file.');
        if (existing.id) await checkpoint();
        await upload(item, existing, checkpoint);
      } catch (error) {
        throw new Error(asset.file + ': ' + error.message);
      }
    }
    // Let Content Hub process the files while the rest of the batch uploads.
    for (const asset of photos) {
      const { id } = state.assets[asset.file];
      try {
        await saveMetadata(asset, id, definitions, loadTag);
        console.log('Verified metadata and tags:', asset.file, '#' + id);
      } catch (error) {
        throw new Error(asset.file + ': ' + error.message);
      }
    }
    console.log('Checkpoint:', checkpointFile);
    return new Map(photos.map(({ file }) => [file, state.assets[file].id]));
  } finally {
    await lock.close();
    await unlink(lockPath);
  }
}

async function upload(item, entry, checkpoint) {
  if (entry.id) return;
  if (!entry.finalize) {
    const filename = 'signal-desk-' + basename(item.path);
    const init = await post('/api/v2.0/upload', {
      file_name: filename,
      file_size: item.size,
      upload_configuration: { name: 'AssetUploadConfiguration' },
      action: { name: 'NewAsset' },
    });
    const data = await init.json();
    const location = init.headers.get('location');
    if (!location || !data.upload_identifier || !data.file_identifier) throw new Error('Incomplete upload initialization.');
    const form = new FormData();
    form.append('file', new Blob([await readFile(item.path)], { type: item.type }), filename);
    await request(location, { method: 'POST', body: form });
    entry.finalize = { upload_identifier: data.upload_identifier, file_identifier: data.file_identifier };
    await checkpoint();
  }
  const response = await post('/api/v2.0/upload/finalize', entry.finalize);
  const result = await response.json();
  if (!result.success || !Number.isSafeInteger(result.asset_id)) {
    throw new Error('Content Hub did not confirm asset creation. Reconcile the pending upload before starting a new one.');
  }
  entry.id = result.asset_id;
  delete entry.finalize;
  await checkpoint();
}

async function saveMetadata(asset, id, definitions, loadTag) {
  const route = '/api/entities/' + id;
  let entity;
  for (let attempt = 0; !entity; attempt += 1) {
    try {
      const candidate = await get(route);
      if (candidate.properties?.FileName || attempt === 4) {
        entity = candidate;
        break;
      }
    } catch (error) {
      if (attempt === 4 || error.http !== 404) throw error;
    }
    await delay(1500);
  }
  if (entity.properties?.FileName !== 'signal-desk-' + basename(asset.file)) {
    throw new Error('Asset ' + id + ' has a different filename.');
  }
  const [englishEntity, spanishEntity] = await Promise.all(
    locales.map((locale) => get(route + '?culture=' + locale)),
  );
  const available = [...(entity.cultures ?? []), ...(englishEntity.cultures ?? []), ...(spanishEntity.cultures ?? [])];
  const cultures = locales.map((locale) => available.find((culture) => culture.toLowerCase() === locale.toLowerCase()));
  if (cultures.some((culture) => !culture)) {
    throw new Error('Enable the en-US and es-ES content cultures in this Content Hub instance.');
  }
  const values = {
    Title: [asset.title, asset.titleEs],
    Description: [
      asset.description + ' Category: ' + asset.category + '. Keywords: ' + asset.tags.join(', ') + '.',
      asset.descriptionEs,
    ],
    'SC.Asset.AltText': [asset.altText.en, asset.altText['es-ES']],
  };
  const properties = {};
  const expected = {};
  for (const [name, translations] of Object.entries(values)) {
    const oldValue = entity.properties?.[name];
    const definition = definitions.get(name);
    const localized = definition?.is_multilanguage ?? definition?.is_multi_language ?? definition?.isMultiLanguage ??
      Boolean(oldValue && typeof oldValue === 'object' && !Array.isArray(oldValue));
    if (!localized) {
      if (name !== 'Title') throw new Error('The asset schema must expose a multilingual ' + name + ' field.');
      expected[name] = oldValue || translations[0];
      if (!oldValue) properties[name] = expected[name];
      continue;
    }
    const current = { ...oldValue, ...englishEntity.properties?.[name], ...spanishEntity.properties?.[name] };
    const missing = Object.fromEntries(cultures
      .map((culture, index) => [culture, translations[index]])
      .filter(([culture]) => !cultureValue(current, culture)?.trim()));
    expected[name] = Object.fromEntries(cultures.map((culture) => [
      culture, missing[culture] ?? cultureValue(current, culture),
    ]));
    if (Object.keys(missing).length) properties[name] = { ...current, ...missing };
  }
  // The Content Hub SDK sends the entity identity and only dirty members.
  if (Object.keys(properties).length) {
    await request(route, json('PUT', {
      id: entity.id, identifier: entity.identifier, version: entity.version,
      entitydefinition: entity.entitydefinition, cultures: [...new Set(available)], properties, relations: {},
    }));
  }
  const [saved, savedSpanish] = await Promise.all(locales.map((locale) => get(route + '?culture=' + locale)));
  for (const [name, expectedValue] of Object.entries(expected)) {
    const actual = saved.properties?.[name];
    const matches = typeof expectedValue === 'object'
      ? cultureValue(actual, cultures[0]) === expectedValue[cultures[0]] &&
        cultureValue(savedSpanish.properties?.[name], cultures[1]) === expectedValue[cultures[1]]
      : actual === expectedValue;
    if (!matches) throw new Error('Could not verify ' + name + ' on asset ' + id);
  }
  await saveTagLinks(route, asset.damTags, loadTag);
}

function cultureValue(values, culture) {
  const key = Object.keys(values ?? {}).find((name) => name.toLowerCase() === culture.toLowerCase());
  return key ? values[key] : undefined;
}

try {
  if (!accessToken) throw new Error('Missing Content Hub OAuth access token on stdin.');
  if (mode === 'inspect') {
    if (!/^[1-9]\d*$/.test(value)) throw new Error('Supply a numeric Content Hub asset ID.');
    await inspectAsset(value);
  } else if (mode === 'products') {
    const { seedDamProducts } = await import('./seed-dam-products.mjs');
    const { brandId, catalogId } = await seedDamProducts({
      get, query: queryEntities, host: host.origin,
      importImages: importPhotos,
      api: seedApi,
      onProduct: ({ sku, id, assetId }) => console.log('Verified product:', sku, '#' + id, 'DAM image #' + assetId),
      onCover: ({ entityId, assetId }) => console.log('Verified cover: #' + entityId, 'DAM image #' + assetId),
    });
    console.log('Verified commerce catalog #' + catalogId, 'and brand #' + brandId);
    const { seedDamPublicLinks } = await import('./seed-dam-public-links.mjs');
    await seedDamPublicLinks({ get, query: queryEntities, api: seedApi, host: host.origin });
  } else if (mode === 'public-links') {
    const { seedDamPublicLinks } = await import('./seed-dam-public-links.mjs');
    const counts = await seedDamPublicLinks({
      get, query: queryEntities, api: seedApi, host: host.origin, sku: value === '-' ? undefined : value,
    });
    if (counts.pending || counts.missing) process.exitCode = 1;
  } else if (mode === 'collections') {
    const { seedDamCollections } = await import('./seed-dam-collections.mjs');
    await seedDamCollections({ get, findEntity, query: queryEntities, host: host.origin, api: seedApi, assetManifest: manifestFile });
  } else {
    await importPhotos();
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
