import type { Page } from '@sitecore-content-sdk/nextjs';
import type { CmsFields } from '../../lib/sitecore';

export type StorefrontHeroProps = {
  page?: Page;
  fields?: CmsFields;
  heroDefaults: {
    eyebrow: string;
    eyebrowField: string;
    title: string;
    summary: string;
    cta: string;
    href: string;
  };
};
