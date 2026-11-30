import type { ComponentMap, Page } from '@sitecore-content-sdk/nextjs';
import type { ComponentRendering } from '@sitecore-content-sdk/content/layout';
import type { CmsFields } from '../../lib/sitecore';

export type DemoContentProps = {
  page: Page;
  fields?: CmsFields;
  compact?: boolean;
};

export type PromoContainerProps = {
  page: Page;
  rendering: ComponentRendering;
  params?: Record<string, string>;
  componentMap: ComponentMap;
};
