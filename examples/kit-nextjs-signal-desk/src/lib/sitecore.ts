import { cache } from 'react';
import { draftMode, headers } from 'next/headers';
import type { Field } from '@sitecore-content-sdk/nextjs';
import { SitecoreClient } from '@sitecore-content-sdk/nextjs/client';
import config from '../../sitecore.config';
import { isGuidePath, sitecoreLanguages, type Locale } from './content';

const client = config ? new SitecoreClient(config) : null;
const previewContextId = process.env.SITECORE_PREVIEW_CONTEXT_ID;
const previewClient = config && previewContextId ? new SitecoreClient({
  ...config,
  api: { ...config.api, edge: { ...config.api.edge, contextId: previewContextId } },
}) : client;

export const getCmsPreview = cache(async (locale: Locale) => {
  const secret = process.env.SITECORE_EDITING_SECRET;
  if (!previewClient || !config || !secret || !(await draftMode()).isEnabled) return undefined;

  const requestHeaders = await headers();
  if (requestHeaders.get('x-sitecore-editing-secret') !== secret) return undefined;
  const preview = previewClient.getPreviewData(requestHeaders);
  if (!preview || typeof preview !== 'object' ||
      !('site' in preview) || preview.site !== config.defaultSite ||
      !('language' in preview) || preview.language !== sitecoreLanguages[locale] ||
      !('itemId' in preview) || typeof preview.itemId !== 'string' || !preview.itemId ||
      !('mode' in preview) || (preview.mode !== 'edit' && preview.mode !== 'preview')) return undefined;

  return (await previewClient.getPreview(preview)) ?? undefined;
});

export const getCmsPage = cache(async (locale: Locale, path: string) => {
  if (!client || !config) return undefined;
  try {
    return await client.getPage(path ? path.split('/') : [], {
      site: config.defaultSite,
      locale: sitecoreLanguages[locale],
    });
  } catch (error) {
    console.error('Unable to load Signal & Desk content from Sitecore', error);
    return undefined;
  }
});

type CmsRoute = NonNullable<Awaited<ReturnType<typeof getCmsPage>>>['layout']['sitecore']['route'];
export type CmsFields = NonNullable<CmsRoute>['fields'] | undefined;

const buyingGuideTemplate = 'a088628450e24612aa411048547d18ef';
const guideCategoryTemplate = '29caa6820bfd46edb1b51cea03380fde';
const resourcesRoot = '/sitecore/content/signal-desk/signal-desk/Home/resources';
const heroItem = '/sitecore/content/signal-desk/signal-desk/Data/Storefront Hero';

const heroFieldNames = ['Title', 'Summary', 'Image', 'HeroEyebrow', 'CtaText',
  'NewYorkPromotion', 'BusinessPromotion', 'ConsumerPromotion', 'HomeOfficePromotion',
  'HybridWorkerPromotion', 'MeetingRoomPromotion', 'ProcurementPromotion'];

export const getHeroFields = cache(async (locale: Locale) => {
  if (!client) return undefined;
  try {
    const query = `query StorefrontHero($path: String!, $language: String!) {
      item(path: $path, language: $language) {
        ${heroFieldNames.map((name) => `${name}: field(name: "${name}") { jsonValue }`).join('\n')}
      }
    }`;
    const { item } = await client.getData<{ item?: ResourceFields }>(query, {
      path: heroItem, language: sitecoreLanguages[locale],
    });
    if (!item) return undefined;
    return Object.fromEntries(Object.entries(item).map(([key, field]) => [key, field?.jsonValue])) as CmsFields;
  } catch {
    console.error('Unable to load the Signal & Desk hero from Sitecore');
    return undefined;
  }
});

export const getResourceEditingFields = cache(async (locale: Locale, itemId: string) => {
  if (!previewClient || !config) return undefined;
  try {
    const page = await previewClient.getPreview({
      site: config.defaultSite, itemId, language: sitecoreLanguages[locale], mode: 'edit', version: 'latest',
    });
    return page?.layout.sitecore.route?.fields;
  } catch {
    console.error('Unable to load editable fields for a Signal & Desk resource');
    return undefined;
  }
});

export function getGuideKind(templateId?: string): 'article' | 'category' | undefined {
  const id = templateId?.replace(/[{}-]/g, '').toLowerCase();
  return id === buyingGuideTemplate ? 'article' : id === guideCategoryTemplate ? 'category' : undefined;
}

type EdgeGuide = {
  id: string;
  name: string;
  url: { path: string };
  template: { id: string };
  title?: { jsonValue?: unknown };
  summary?: { jsonValue?: unknown };
  image?: { jsonValue?: unknown };
};

type GuideChildren = {
  item?: { children: { results: EdgeGuide[]; pageInfo: { hasNext: boolean; endCursor?: string } } };
};

const guideChildrenQuery = `
  query GuideChildren($root: String!, $language: String!, $after: String) {
    item(path: $root, language: $language) {
      children(first: 5, after: $after) {
        pageInfo { hasNext endCursor }
        results {
          id
          name
          url { path }
          template { id }
          title: field(name: "Title") { jsonValue }
          summary: field(name: "Summary") { jsonValue }
          image: field(name: "Image") { jsonValue }
        }
      }
    }
  }
`;

const getGuideChildren = cache(async (locale: Locale, root: string, preview: boolean) => {
  const dataClient = preview ? previewClient : client;
  if (!dataClient) return [];

  const entries: EdgeGuide[] = [];
  let after: string | undefined;
  try {
    do {
      const result: GuideChildren = await dataClient.getData(guideChildrenQuery, {
        root, language: sitecoreLanguages[locale], after,
      });
      const children = result.item?.children;
      if (!children) break;
      entries.push(...children.results);
      const cursor = children.pageInfo.endCursor;
      after = children.pageInfo.hasNext && cursor !== after ? cursor : undefined;
    } while (after);
  } catch {
    console.error('Unable to load the Signal & Desk guides from Sitecore');
    return [];
  }

  return entries.flatMap((entry) => {
    const kind = getGuideKind(entry.template.id);
    const path = entry.url.path.replace(/^\/+|\/+$/g, '');
    if (!kind || !isGuidePath(path)) return [];
    const fields = { Title: entry.title?.jsonValue, Summary: entry.summary?.jsonValue,
      Image: entry.image?.jsonValue } as CmsFields;
    return [{ id: entry.id, path, kind, title: readText(fields, 'Title', entry.name),
      summary: readText(fields, 'Summary', ''), fields }];
  });
});

export const getGuideTree = cache(async (locale: Locale, preview = false) => {
  const children = await getGuideChildren(locale, resourcesRoot, preview);
  const categories = await Promise.all(children.filter(({ kind }) => kind === 'category').map(async (category) => ({
    ...category,
    articles: (await getGuideChildren(locale, category.id, preview)).filter(({ kind }) => kind === 'article'),
  })));
  const uncategorized = children.filter(({ kind }) => kind === 'article');
  return { categories, uncategorized, articles: [...uncategorized, ...categories.flatMap(({ articles }) => articles)] };
});

export const getGuides = cache(async (locale: Locale) => (await getGuideTree(locale)).articles);

const resourcePageQuery = `
  query ResourcePage($path: String!, $language: String!) {
    item(path: $path, language: $language) {
      name
      url { path }
      template { id }
      Title: field(name: "Title") { jsonValue }
      Summary: field(name: "Summary") { jsonValue }
      Body: field(name: "Body") { jsonValue }
      Image: field(name: "Image") { jsonValue }
      SeoTitle: field(name: "SeoTitle") { jsonValue }
      SeoDescription: field(name: "SeoDescription") { jsonValue }
    }
  }
`;

type ResourceFields = Record<string, { jsonValue?: unknown } | null>;
type ResourceItem = { name: string; template: { id: string }; url: { path: string } } & ResourceFields;

const readResource = cache(async (locale: Locale, path: string, preview = false) => {
  const dataClient = preview ? previewClient : client;
  if (!dataClient) return undefined;
  try {
    const { item } = await dataClient.getData<{ item?: ResourceItem }>(resourcePageQuery, {
      path, language: sitecoreLanguages[locale],
    });
    if (!item) return undefined;
    const { name, template, url, ...raw } = item;
    const fields = Object.fromEntries(Object.entries(raw).map(([key, field]) => [key, field?.jsonValue])) as CmsFields;
    return { name, kind: getGuideKind(template.id), path: url?.path.replace(/^\/+|\/+$/g, ''), fields };
  } catch {
    console.error('Unable to load the Signal & Desk resource page from Sitecore');
    return undefined;
  }
});

export const getFeaturedArticle = cache(async (locale: Locale, id: string, preview: boolean) => {
  const article = await readResource(locale, id, preview);
  if (article?.kind !== 'article' || !article.path || !isGuidePath(article.path)) return undefined;
  return { path: article.path, fields: article.fields, title: readText(article.fields, 'Title', article.name) };
});

export const getResourcePage = cache(async (locale: Locale, slug: string) => {
  if (!client) return undefined;
  const match = slug === 'resources' ? undefined : await getGuideTree(locale).then(({ categories, articles }) =>
    [...categories, ...articles].find(({ path }) => path.toLowerCase() === encodeURI(slug).toLowerCase()
      || path.toLowerCase() === slug.toLowerCase()));
  if (slug !== 'resources' && !match) return undefined;
  return readResource(locale, match?.id ?? resourcesRoot);
});

export function readEditableText(fields: CmsFields, key: string): Field<string> | undefined {
  const field = fields?.[key];
  if (field && 'value' in field && typeof field.value === 'string') return field as Field<string>;
}

export function readText(fields: CmsFields, key: string, fallback: string) {
  const field = fields?.[key];
  return field && 'value' in field && typeof field.value === 'string' && field.value.trim()
    ? field.value : fallback;
}

export function readImage(fields: CmsFields) {
  const field = fields?.Image;
  const image = field && 'value' in field ? field.value : undefined;
  if (!image || typeof image !== 'object' || !('src' in image) || typeof image.src !== 'string') return;
  if (!image.src.startsWith('https://')) return;
  return {
    src: image.src,
    alt: 'alt' in image && typeof image.alt === 'string' ? image.alt : '',
    width: 'width' in image ? Number(image.width) : undefined,
    height: 'height' in image ? Number(image.height) : undefined,
  };
}
