import { createEditingConfigRouteHandler } from '@sitecore-content-sdk/nextjs/route-handler';
import type { NextRequest } from 'next/server';
import { packages } from '../../../../../package-lock.json';
import { editingPreflight } from '../../../../lib/editing-preflight';
import { storefrontComponents } from '../../../../lib/storefront-renderings';

const metadata = {
  packages: Object.fromEntries(
    Object.entries(packages)
      .filter(([path]) => path.startsWith('node_modules/@sitecore-content-sdk/'))
      .map(([path, entry]) => [path.replace('node_modules/', ''), 'version' in entry ? entry.version : '']),
  ),
};
const handlers = createEditingConfigRouteHandler({
  components: storefrontComponents,
  metadata,
});

export function GET(request: NextRequest) {
  return process.env.SITECORE_EDITING_SECRET ? handlers.GET(request) : new Response(null, { status: 404 });
}

export const OPTIONS = editingPreflight(handlers.OPTIONS);
