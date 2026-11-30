import type { ComponentMap } from '@sitecore-content-sdk/nextjs';
import { ArticleSection, PromoTile } from '../components/storefront/DemoContent';
import { PromoCarousel, PromoGrid } from '../components/storefront/PromoLayouts';
import { ResourcesListing } from '../components/storefront/ResourcesListing';
import { StorefrontHero } from '../components/storefront/StorefrontHero';

export const storefrontComponents = new Map<string, NonNullable<ReturnType<ComponentMap['get']>>>([
  ['StorefrontHero', StorefrontHero],
  ['ResourcesListing', ResourcesListing],
  ['PromoTile', PromoTile],
  ['PromoGrid', PromoGrid],
  ['PromoCarousel', PromoCarousel],
  ['ArticleSection', ArticleSection],
]);
