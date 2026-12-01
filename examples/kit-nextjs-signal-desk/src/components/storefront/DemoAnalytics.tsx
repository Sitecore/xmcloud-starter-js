'use client';

import { useEffect, useRef } from 'react';
import { initContentSdk } from '@sitecore-content-sdk/nextjs';
import { analyticsBrowserAdapter, analyticsPlugin } from '@sitecore-content-sdk/analytics-core';
import { event, eventsPlugin, identity, pageView } from '@sitecore-content-sdk/events';
import type { Locale } from '../../lib/content';
import type { DemoSegment } from '../../lib/segments';

const contextId = process.env.NEXT_PUBLIC_SITECORE_EDGE_CONTEXT_ID;
const siteName = process.env.NEXT_PUBLIC_DEFAULT_SITE_NAME;
const enabled = process.env.NEXT_PUBLIC_ENABLE_DEMO_ANALYTICS === 'true';
const consentKey = 'signal-desk-demo-analytics';
const identityKey = 'signal-desk-reported-identity';
let boot: Promise<unknown> | undefined;

export function DemoAnalytics({ locale, page, visitorId, segment, signal }: {
  locale: Locale; page: string; visitorId?: string; segment?: DemoSegment; signal?: string;
}) {
  const lastPage = useRef('');
  const identitySignature = visitorId ? `${visitorId}:${segment ?? ''}` : undefined;
  const signature = `${locale}:${page}:${signal ?? ''}:${identitySignature ?? ''}`;

  async function report() {
    if (!contextId || !siteName || lastPage.current === signature ||
        sessionStorage.getItem(consentKey) !== 'yes') return;
    lastPage.current = signature;
    try {
      boot ??= initContentSdk({
        config: { contextId, siteName },
        plugins: [
          analyticsPlugin({ options: { enableCookie: true }, adapter: analyticsBrowserAdapter() }),
          eventsPlugin(),
        ],
      });
      await boot;
      const context = { channel: 'WEB', currency: 'USD', language: locale, page } as const;
      if (visitorId && identitySignature && sessionStorage.getItem(identityKey) !== identitySignature) {
        await identity({
          ...context,
          identifiers: [{ provider: 'SignalDeskAuth0', id: visitorId }],
          ...(segment && { extensionData: { demo_segment: segment } }),
        });
        sessionStorage.setItem(identityKey, identitySignature);
      }
      await pageView(context);
      if (signal) await event({ ...context, type: `SIGNAL_DESK:${signal}` });
    } catch (error) {
      boot = undefined;
      console.debug('Signal & Desk demo analytics could not send an event', error);
    }
  }

  useEffect(() => {
    if (enabled) void report();
    // Only route or identity changes warrant a new page view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  if (!enabled || !contextId || !siteName) return null;
  return <button className="button" type="button" onClick={() => {
    sessionStorage.setItem(consentKey, 'yes');
    void report();
  }}>{locale === 'en' ? 'Enable demo analytics' : 'Activar analítica de demostración'}</button>;
}
