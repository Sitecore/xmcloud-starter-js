import Link from 'next/link';
import { Metadata } from 'next';
import client from 'lib/sitecore-client';
import scConfig from 'sitecore.config';
import { ErrorPage } from '@sitecore-content-sdk/nextjs';
import Layout from 'src/Layout';
import Providers from 'src/Providers';

// Metadata for 404 Not Found page
export const metadata: Metadata = {
  title: 'Page Not Found',
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export default async function NotFound() {
  let content = (
    <div style={{ padding: 10 }}>
      <h1>Page not found</h1>
      <p>This page does not exist.</p>
      <Link href="/">Go to the Home page</Link>
    </div>
  );

  // Try to fetch Sitecore 404 page for default site
  if (scConfig.defaultSite) {
    try {
      const page = await client.getErrorPage(ErrorPage.NotFound, {
        site: scConfig.defaultSite,
        locale: scConfig.defaultLanguage,
      });

      if (page) {
        content = (
          <Providers page={page}>
            <Layout page={page} />
          </Providers>
        );
      }
    } catch (error) {
      console.error('Error fetching 404 page:', error);
    }
  }

  // Unmatched URLs are not wrapped by `[site]/[locale]/layout.tsx`.
  return (
    <html lang={scConfig.defaultLanguage}>
      <body>{content}</body>
    </html>
  );
}
