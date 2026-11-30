import type { Page } from '@sitecore-content-sdk/nextjs';
import type { Locale } from '../../lib/content';
import type { CmsFields, getGuides } from '../../lib/sitecore';

export type ResourcesListingProps = {
  page?: Page;
  fields?: CmsFields;
  resourceListing: {
    locale: Locale;
    cards: Awaited<ReturnType<typeof getGuides>>;
    pageFields: CmsFields;
  };
};
