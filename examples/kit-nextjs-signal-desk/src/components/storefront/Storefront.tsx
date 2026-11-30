import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { auth, authLink, type getAudience } from '../../lib/auth';
import { copy, formatPrice, guidePath, productPath, type Locale } from '../../lib/content';
import { readImage, readText, type CmsFields } from '../../lib/sitecore';
import { SearchDialog } from './SearchDialog';

type Audience = Awaited<ReturnType<typeof getAudience>>;

export function Asset({ fields, kind, eager }: { fields: CmsFields; kind: 'workspace' | 'relay'; eager?: boolean }) {
  const image = readImage(fields);
  return (
    <div className={`asset asset-${kind}`}>
      <Image src={image?.src ?? `/images/${kind}.webp`} alt={image?.alt ?? ''} fill
        unoptimized={Boolean(image)} preload={eager} sizes="(max-width: 720px) 100vw, 55vw" />
    </div>
  );
}

export function Storefront({ locale, path, audience, quantity, children }: {
  locale: Locale; path: string; audience: Audience; quantity: number; children: ReactNode;
}) {
  const t = copy[locale];
  const alternate = locale === 'en' ? 'es' : 'en';
  return (
    <>
      <header className="shell topbar">
        <Link className="wordmark" href={`/${locale}`}>Signal<span> &amp; </span>Desk</Link>
        <nav aria-label={locale === 'en' ? 'Main navigation' : 'Navegación principal'}>
          <Link href={`/${locale}/shop`}>{t.shop}</Link>
          <Link href={`/${locale}/guides`}>{t.guides}</Link>
          <Link href={`/${locale}/business`}>{t.business}</Link>
        </nav>
        <div className="tools">
          <SearchDialog locale={locale} />
          <Link href={`/${alternate}${path ? '/' + path : ''}`} hrefLang={alternate} lang={alternate}
            aria-label={alternate === 'es' ? 'Español' : 'English'}>{alternate.toUpperCase()}</Link>
          {auth && <a href={authLink(locale, audience !== 'guest')}>{audience === 'guest' ? t.signIn : t.signOut}</a>}
          <Link href={`/${locale}/cart`} className="header-cart"
            aria-label={quantity > 0 ? `${t.cart} (${quantity})` : t.cart}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 4h2l2.4 10.4a1 1 0 0 0 1 .8h9.1a1 1 0 0 0 1-.8L20 7H6" />
              <circle cx="9" cy="19" r="1" /><circle cx="17" cy="19" r="1" />
            </svg>
            <span className="cart-label">{t.cart}</span>
            {quantity > 0 && <span className="count" aria-hidden="true">{quantity}</span>}
          </Link>
        </div>
      </header>
      <main className="shell">
        {children}
      </main>
      <footer className="shell footer">
        <Link className="wordmark" href={`/${locale}`}>Signal<span> &amp; </span>Desk</Link>
        <Link href={`/${locale}/business`}>{t.business}</Link>
        <Link href={`/${locale}/guides`}>{t.guides}</Link>
      </footer>
    </>
  );
}

export function ProductCard({ locale, fields }: { locale: Locale; fields: CmsFields }) {
  const t = copy[locale];
  return <Link className="card" href={`/${locale}/${productPath}`}>
    <Asset fields={fields} kind="relay" />
    <div className="card-copy"><h3>{readText(fields, 'Title', t.product)}</h3><span>{formatPrice(locale)}</span></div>
  </Link>;
}

export function GuideCard({ locale, fields }: { locale: Locale; fields: CmsFields }) {
  const t = copy[locale];
  return <Link className="card" href={`/${locale}/${guidePath}`}>
    <Asset fields={fields} kind="workspace" />
    <div className="card-copy"><h3>{readText(fields, 'Title', t.guide)}</h3></div>
  </Link>;
}
