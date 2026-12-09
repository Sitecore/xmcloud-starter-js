import { EditMode } from '@sitecore-jss/sitecore-jss-nextjs';
import { EditingConfigMiddleware } from '@sitecore-jss/sitecore-jss-nextjs/editing';
import { components } from 'temp/componentBuilder';
import metadata from 'temp/metadata.json';

/**
 * This Next.js API route is used by Sitecore editors (Pages) in XM Cloud
 * to determine feature compatibility and configuration.
 *
 * pagesEditMode is set to Chromes so Pages uses legacy chromes-based editing
 * (via /api/editing/render) instead of the default metadata mode.
 */

const handler = new EditingConfigMiddleware({
  components,
  metadata,
  pagesEditMode: EditMode.Chromes,
}).getHandler();

export default handler;
