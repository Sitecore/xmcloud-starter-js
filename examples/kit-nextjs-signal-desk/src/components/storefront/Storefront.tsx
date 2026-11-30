import Image from 'next/image';
import { Image as SitecoreImage, Text, type ImageField } from '@sitecore-content-sdk/nextjs';
import { NavigationLink } from './NavigationLink';
import type { ReactNode } from 'react';
import { auth, authLink, type getAudience } from '../../lib/auth';
import { copy, formatPrice, type AssetName, type Locale } from '../../lib/content';
import { readEditableText, readImage, type CmsFields } from '../../lib/sitecore';
import { SearchDialog } from './SearchDialog';

type Audience = Awaited<ReturnType<typeof getAudience>>;

export function Asset({ fields, kind, eager, category, editing }: {
  fields: CmsFields; kind?: AssetName; eager?: boolean; category?: boolean; editing?: boolean;
}) {
  const image = readImage(fields);
  const src = image?.src ?? (kind && `/images/${kind}.webp`);
  const editableImage = editing ? fields?.Image as ImageField | undefined : undefined;
  if (!src && !editableImage) return null;
  const fitIcon = category && image?.width && image.height && image.width / image.height < 1.25;
  const variant = category ? `category-art${fitIcon ? ' category-art-icon' : ''}` : kind ? `asset-${kind}` : '';
  return (
    <div className={`asset ${variant}`.trimEnd()}>
      {editableImage ? <SitecoreImage field={editableImage} className="editable-asset-image" />
        : src && <Image src={src} alt={image?.alt ?? ''} fill
          unoptimized={Boolean(image)} preload={eager} sizes="(max-width: 720px) 100vw, 55vw" />}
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
        <NavigationLink className="wordmark" href={`/${locale}`}>Signal<span> &amp; </span>Desk</NavigationLink>
        <nav aria-label={locale === 'en' ? 'Main navigation' : 'Navegación principal'}>
          <NavigationLink href={`/${locale}/shop`}>{t.shop}</NavigationLink>
          <NavigationLink href={`/${locale}/resources`}>{t.resources}</NavigationLink>
          <NavigationLink href={`/${locale}/business`}>{t.business}</NavigationLink>
        </nav>
        <div className="tools">
          <SearchDialog locale={locale} />
          <NavigationLink href={`/${alternate}${path ? '/' + path : ''}`} hrefLang={alternate} lang={alternate}
            aria-label={alternate === 'es' ? 'Español' : 'English'}>{alternate.toUpperCase()}</NavigationLink>
          {auth && <a href={authLink(locale, audience !== 'guest')}>{audience === 'guest' ? t.signIn : t.signOut}</a>}
          <NavigationLink href={`/${locale}/cart`} className="header-cart"
            aria-label={quantity > 0 ? `${t.cart} (${quantity})` : t.cart}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 4h2l2.4 10.4a1 1 0 0 0 1 .8h9.1a1 1 0 0 0 1-.8L20 7H6" />
              <circle cx="9" cy="19" r="1" /><circle cx="17" cy="19" r="1" />
            </svg>
            <span className="cart-label">{t.cart}</span>
            {quantity > 0 && <span className="count" aria-hidden="true">{quantity}</span>}
          </NavigationLink>
        </div>
      </header>
      <main className="shell">
        {children}
      </main>
      <footer className="shell footer">
        <NavigationLink className="wordmark" href={`/${locale}`}>Signal<span> &amp; </span>Desk</NavigationLink>
        <NavigationLink href={`/${locale}/business`}>{t.business}</NavigationLink>
        <NavigationLink href={`/${locale}/resources`}>{t.resources}</NavigationLink>
      </footer>
    </>
  );
}

export function ListingCard({ locale, path, asset, fields, title, price, kind, summary, editing }: {
  locale: Locale; path: string; asset?: AssetName; fields: CmsFields; title: string; price?: number;
  kind?: 'category' | 'article'; summary?: string; editing?: boolean;
}) {
  if (editing) {
    const titleField = readEditableText(fields, 'Title');
    const summaryField = readEditableText(fields, 'Summary');
    return <div className={`card${kind === 'category' ? ' category-card' : ''}`}>
      <Asset fields={fields} category={kind === 'category'} editing />
      <div className="category-copy">
        <div>
          {titleField ? <Text field={titleField} tag="h3" /> : <h3>{title}</h3>}
          {summaryField ? <Text field={summaryField} tag="p" /> : summary && <p>{summary}</p>}
        </div>
      </div>
    </div>;
  }
  if (kind === 'category') {
    return <NavigationLink className="card category-card" href={`/${locale}/${path}`}>
      <Asset fields={fields} category />
      <div className="category-copy">
        <div><h3>{title}</h3>{summary && <p>{summary}</p>}</div>
        <span className="category-arrow" aria-hidden="true">↗</span>
      </div>
    </NavigationLink>;
  }

  return <NavigationLink className="card" href={`/${locale}/${path}`}>
    <Asset fields={fields} kind={asset} />
    <div className="card-copy"><h3>{title}</h3>{price !== undefined && <span>{formatPrice(locale, price)}</span>}</div>
  </NavigationLink>;
}
