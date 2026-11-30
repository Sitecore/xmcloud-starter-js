'use client';

import { EditingScripts, SitecoreProvider, type Page } from '@sitecore-content-sdk/nextjs';
import type { ReactNode } from 'react';

const components = new Map();
const api = {
  edge: {
    contextId: '',
    clientContextId: process.env.NEXT_PUBLIC_SITECORE_EDGE_CONTEXT_ID ?? '',
    edgeUrl: 'https://edge-platform.sitecorecloud.io',
  },
  local: { apiHost: '', apiKey: '', path: '' },
};

export function EditingPreview({ page, children }: { page: Page; children: ReactNode }) {
  return <SitecoreProvider api={api} page={page} componentMap={components}>
    <EditingScripts />
    {children}
  </SitecoreProvider>;
}
