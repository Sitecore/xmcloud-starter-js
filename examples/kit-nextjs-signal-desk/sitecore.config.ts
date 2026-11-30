import { defineConfig } from '@sitecore-content-sdk/nextjs/config';

const contextId = process.env.SITECORE_EDGE_CONTEXT_ID;
const defaultSite = process.env.NEXT_PUBLIC_DEFAULT_SITE_NAME;

export default contextId && defaultSite
  ? defineConfig({ api: { edge: { contextId } }, defaultSite })
  : null;
