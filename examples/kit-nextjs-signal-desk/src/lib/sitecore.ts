import { cache } from 'react';
import { draftMode, headers } from 'next/headers';
import type { Field } from '@sitecore-content-sdk/nextjs';
import { SitecoreClient } from '@sitecore-content-sdk/nextjs/client';
import config from '../../sitecore.config';
import { sitecoreLanguages, type Locale } from './content';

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

export const getCmsFields = cache(async (locale: Locale, path: string) => {
  if (!client || !config) return undefined;
  try {
    const page = await client.getPage(path ? path.split('/') : [], {
      site: config.defaultSite,
      locale: sitecoreLanguages[locale],
    });
    return page?.layout.sitecore.route?.fields;
  } catch (error) {
    console.error('Unable to load Signal & Desk content from Sitecore', error);
    return undefined;
  }
});

export type CmsFields = Awaited<ReturnType<typeof getCmsFields>>;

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
  return { src: image.src, alt: 'alt' in image && typeof image.alt === 'string' ? image.alt : '' };
}
