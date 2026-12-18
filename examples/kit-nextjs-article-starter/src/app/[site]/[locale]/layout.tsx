import { StructuredData } from '@/components/structured-data/StructuredData';
import {
  generateOrganizationSchema,
  generateWebSiteSchema,
} from '@/lib/structured-data/schema';
import type { JsonLdValue } from '@/lib/structured-data/jsonld';

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || '';

  // Site-wide schemas: Organization + WebSite (injected once per page)
  const organizationSchema = generateOrganizationSchema({
    name: 'Solterra & Co.',
    url: baseUrl || undefined,
  });

  const webSiteSchema = baseUrl
    ? generateWebSiteSchema({
        name: 'Solterra & Co.',
        url: baseUrl,
      })
    : null;

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://edge-platform.sitecorecloud.io" />
        <link rel="icon" href="/favicon.ico" />
      </head>
      <body>
        <StructuredData
          id="organization-schema"
          data={organizationSchema as JsonLdValue}
        />
        {webSiteSchema && (
          <StructuredData
            id="website-schema"
            data={webSiteSchema as JsonLdValue}
          />
        )}
        {children}
      </body>
    </html>
  );
}
