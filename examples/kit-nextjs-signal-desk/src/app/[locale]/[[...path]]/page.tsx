import type { Metadata } from 'next';
import { Text } from '@sitecore-content-sdk/nextjs';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DemoAnalytics } from '../../../components/storefront/DemoAnalytics';
import { EditingPreview } from '../../../components/storefront/EditingPreview';
import { Asset, GuideCard, ProductCard, Storefront } from '../../../components/storefront/Storefront';
import { auth, authLink, getVisitor } from '../../../lib/auth';
import { getQuantity } from '../../../lib/cart';
import { copy, formatPrice, guidePath, isLocale, productPath, productPrice, productSku, storefrontPaths } from '../../../lib/content';
import { getCmsFields, getCmsPreview, readEditableText, readImage, readText } from '../../../lib/sitecore';
import { findMatches } from '../../../lib/search';
import { segments } from '../../../lib/segments';
import { editCart, requestQuote } from '../actions';

type PageProps = {
  params: Promise<{ locale: string; path?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const utilityPaths = ['search', 'cart', 'checkout'];

async function route(params: PageProps['params']) {
  const { locale, path = [] } = await params;
  const slug = path.join('/');
  if (!isLocale(locale) || ![...storefrontPaths, ...utilityPaths].includes(slug)) notFound();
  const preview = storefrontPaths.includes(slug) ? await getCmsPreview(locale) : undefined;
  const fields = preview ? preview.layout.sitecore.route?.fields
    : storefrontPaths.includes(slug) ? await getCmsFields(locale, slug) : undefined;
  return { locale, slug, fields, preview };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, slug, fields, preview } = await route(params);
  const t = copy[locale];
  const titles: Record<string, string> = { '': t.title, shop: t.shop, [productPath]: t.product,
    guides: t.guides, [guidePath]: t.guide, business: t.business, search: t.search, cart: t.cart, checkout: t.checkout };
  const descriptions: Record<string, string> = { [productPath]: t.productIntro, [guidePath]: t.guideIntro, business: t.businessIntro };
  const title = readText(fields, 'SeoTitle', readText(fields, 'Title', titles[slug]));
  const description = readText(fields, 'SeoDescription', readText(fields, 'Summary', descriptions[slug] ?? t.intro));
  const origin = process.env.NEXT_PUBLIC_SITE_URL;
  const suffix = slug ? '/' + slug : '';
  const indexable = !preview && storefrontPaths.includes(slug);
  return {
    title: `${title} | Signal & Desk`, description,
    robots: { index: indexable, follow: true },
    ...(origin && indexable && { alternates: {
      canonical: new URL(`/${locale}${suffix}`, origin),
      languages: {
        en: new URL('/en' + suffix, origin), es: new URL('/es' + suffix, origin),
        'x-default': new URL('/en' + suffix, origin),
      },
    } }),
  };
}

export default async function Page({ params, searchParams }: PageProps) {
  const { locale, slug, fields, preview } = await route(params);
  const t = copy[locale];
  const [query, { audience, segment, visitorId }, quantity] = await Promise.all([searchParams, getVisitor(), getQuantity()]);
  const link = (path: string) => `/${locale}/${path}`;
  const market = query.market === 'ny';
  const search = typeof query.q === 'string' ? query.q.trim().slice(0, 100) : '';
  const [product, guide] = await Promise.all([
    slug === productPath ? fields
      : ['', 'shop', 'search', 'cart', 'checkout'].includes(slug) ? getCmsFields(locale, productPath) : undefined,
    slug === guidePath ? fields : ['', 'guides', 'search'].includes(slug) ? getCmsFields(locale, guidePath) : undefined,
  ]);
  const productTitle = readText(product, 'Title', t.product);
  const guideTitle = readText(guide, 'Title', t.guide);
  const productSummary = readText(product, 'Summary', t.productIntro);
  const guideSummary = readText(guide, 'Summary', t.guideIntro);
  const results = slug === 'search'
    ? (await findMatches(locale, search, product, guide))
      .filter(({ kind }) => query.type !== (kind === 'product' ? 'guides' : 'products'))
    : [];
  const heading = readText(fields, 'Title', t.title);
  const promoteBusiness = audience === 'business_buyer' || (audience === 'guest' && market);
  const targeted = segment ? segments[segment] : undefined;
  const defaultPromo = audience === 'business_buyer' ? readText(fields, 'BusinessPromotion', t.businessOffer)
    : audience === 'consumer' ? readText(fields, 'ConsumerPromotion', t.consumerOffer)
    : market ? readText(fields, 'NewYorkPromotion', t.regionOffer) : t.visitor;
  const promo = targeted ? readText(fields, targeted.field, targeted[locale].message) : defaultPromo;
  const promoPath = targeted?.path ?? (promoteBusiness ? 'business' : 'shop');
  const promoCta = targeted?.[locale].cta ?? (promoteBusiness ? t.business : t.feature);
  const origin = process.env.NEXT_PUBLIC_SITE_URL;
  const productImage = readImage(product)?.src ?? (origin && new URL('/images/relay.webp', origin).href);
  const productSchema = {
    '@context': 'https://schema.org', '@type': 'Product', name: productTitle, sku: productSku,
    description: productSummary, ...(productImage && { image: productImage }),
    offers: { '@type': 'Offer', priceCurrency: 'USD', price: productPrice },
  };

  const signal = slug === productPath ? 'PRODUCT_VIEW'
    : slug === 'checkout' && query.complete === '1' ? 'DEMO_CHECKOUT_COMPLETE'
    : slug === 'business' && audience === 'business_buyer' && query.complete === '1' ? 'DEMO_QUOTE_COMPLETE'
    : slug === 'search' && search ? 'SEARCH' : undefined;

  const editableText = (key: string, value: string, Tag: 'h1' | 'p') => {
    const field = preview?.mode.isEditing ? readEditableText(fields, key) : undefined;
    return field ? <Text field={field} tag={Tag} /> : <Tag>{value}</Tag>;
  };

  const storefront = (
    <Storefront locale={locale} path={slug} audience={audience} quantity={quantity}>
      {slug === '' && <>
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">{promo}</p>
            {editableText('Title', heading, 'h1')}
            {editableText('Summary', readText(fields, 'Summary', t.intro), 'p')}
            <Link className="button" href={link(promoPath)}>{promoCta}</Link>
          </div>
          <Asset fields={fields} kind="workspace" eager />
        </section>
        <nav className="markets" aria-label={t.market}><span>{t.market}</span>
          <Link href={`/${locale}`} aria-current={!market ? 'true' : undefined}>{t.national}</Link>
          <Link href={`/${locale}?market=ny`} aria-current={market ? 'true' : undefined}>{t.ny}</Link>
        </nav>
        <section className="collection"><h2>{t.shortlist}</h2>
          <div className="cards"><ProductCard locale={locale} fields={product} /><GuideCard locale={locale} fields={guide} /></div>
        </section>
      </>}

      {slug === 'shop' && <section className="collection"><h1>{readText(fields, 'Title', t.shop)}</h1>
        <div className="cards"><ProductCard locale={locale} fields={product} /></div>
      </section>}
      {slug === 'guides' && <section className="collection"><h1>{readText(fields, 'Title', t.guides)}</h1>
        <div className="cards"><GuideCard locale={locale} fields={guide} /></div>
      </section>}
      {slug === productPath && <section className="detail">
        <Asset fields={product} kind="relay" eager />
        <div><p className="eyebrow">{productSku}</p>{editableText('Title', productTitle, 'h1')}{editableText('Summary', productSummary, 'p')}
          {editableText('Specifications', readText(product, 'Specifications', t.productSpecs), 'p')}<p className="price">{formatPrice(locale)}</p>
          <form action={editCart.bind(null, locale, 'add')}><button className="button">{t.add}</button></form>
        </div>
        {!preview && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema).replace(/</g, '\\u003c') }} />}
      </section>}
      {slug === guidePath && <article className="article">
        {editableText('Title', guideTitle, 'h1')}{editableText('Summary', guideSummary, 'p')}<Asset fields={guide} kind="workspace" eager />
        {editableText('Body', readText(guide, 'Body', t.guideBody), 'p')}
        <Link className="button" href={link('business')}>{t.business}</Link>
      </article>}
      {slug === 'search' && <section className="collection"><h1>{t.search}{search && ` · ${search}`}</h1>
        <nav className="markets" aria-label={t.search}>
          {[[t.all, 'all'], [t.products, 'products'], [t.guides, 'guides']].map(([label, type]) =>
            <Link key={type} href={link(`search?${new URLSearchParams({ q: search, type })}`)}
              aria-current={(query.type ?? 'all') === type ? 'true' : undefined}>{label}</Link>)}
        </nav>
        <div className="cards">
          {results.map(({ path, kind }) => kind === 'product'
            ? <ProductCard key={path} locale={locale} fields={product} />
            : <GuideCard key={path} locale={locale} fields={guide} />)}
        </div>
        {results.length === 0 && <p>{t.noResults}</p>}
      </section>}
      {(slug === 'cart' || slug === 'checkout') && <section className="panel">
        <h1>{slug === 'cart' ? t.cart : t.checkout}</h1>
        {slug === 'checkout' && query.complete === '1' ? <p role="status">{t.confirmation}</p>
          : quantity ? <>
            <p><Link href={link(productPath)}>{productTitle}</Link> · {t.quantity} {quantity}</p>
            <p className="price">{t.total} {formatPrice(locale, quantity)}</p>
            {slug === 'cart' ? <div className="actions">
              <Link className="button" href={link('checkout')}>{t.checkout}</Link>
              <form action={editCart.bind(null, locale, 'remove')}><button>{t.remove}</button></form>
            </div> : <><p>{t.checkoutNote}</p>
              <form action={editCart.bind(null, locale, 'complete')}><button className="button">{t.complete}</button></form>
            </>}
          </> : <p>{t.empty}</p>}
        <Link href={link('shop')}>{t.shop}</Link>
      </section>}
      {slug === 'business' && <section className="detail">
        <Asset fields={fields} kind="workspace" eager />
        <div><h1>{readText(fields, 'Title', t.businessTitle)}</h1><p>{readText(fields, 'Summary', t.businessIntro)}</p>
          {audience === 'business_buyer' ? query.complete === '1' ? <p role="status">{t.quoteDone}</p>
            : <form className="quote" action={requestQuote.bind(null, locale)}>
              <label>{t.company}<input name="company" required maxLength={120} /></label>
              <label>{t.rooms}<input name="rooms" type="number" min={1} max={99} defaultValue={1} required /></label>
              <button className="button">{t.quote}</button>
            </form> : <><p>{auth ? t.businessAccess : t.authUnavailable}</p>
              {auth && audience === 'guest' && <a className="button" href={authLink(locale, false)}>{t.signIn}</a>}
            </>}
        </div>
      </section>}
      {!preview && <DemoAnalytics locale={locale} page={slug || 'home'} visitorId={visitorId} segment={segment} signal={signal} />}
    </Storefront>
  );
  return preview ? <EditingPreview page={preview}>{storefront}</EditingPreview> : storefront;
}
