import type { Metadata } from 'next';
import { AppPlaceholder, Text } from '@sitecore-content-sdk/nextjs';
import { NavigationLink } from '../../../components/storefront/NavigationLink';
import { notFound } from 'next/navigation';
import { randomUUID } from 'node:crypto';
import { DemoAnalytics } from '../../../components/storefront/DemoAnalytics';
import { EditingPreview } from '../../../components/storefront/EditingPreview';
import { SearchResults } from '../../../components/storefront/SearchResults';
import { PendingButton } from '../../../components/storefront/PendingButton';
import { Asset, ListingCard, Storefront } from '../../../components/storefront/Storefront';
import { ResourcesListing } from '../../../components/storefront/ResourcesListing';
import { StorefrontHero } from '../../../components/storefront/StorefrontHero';
import { auth, authLink, getVisitor } from '../../../lib/auth';
import { getCart } from '../../../lib/cart';
import { copy, formatPrice, isGuidePath, isLocale, products, storefrontPaths } from '../../../lib/content';
import { availableStock } from '../../../lib/demo-inventory';
import { getCmsFields, getCmsPage, getCmsPreview, getGuideKind, getGuideTree, getHeroFields, getResourceEditingFields, getResourcePage, readEditableText, readImage, readProduct, readText } from '../../../lib/sitecore';
import { findMatches } from '../../../lib/search';
import { segments } from '../../../lib/segments';
import { storefrontComponents } from '../../../lib/storefront-renderings';
import { editCart, requestQuote } from '../actions';

type PageProps = {
  params: Promise<{ locale: string; path?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const utilityPaths = ['search', 'cart', 'checkout'];

async function route(params: PageProps['params']) {
  const { locale, path = [] } = await params;
  const slug = path.join('/');
  const guidePath = isGuidePath(slug);
  const resourceRoute = slug === 'resources' || guidePath;
  const contentRoute = storefrontPaths.includes(slug) || guidePath;
  if (!isLocale(locale) || (!contentRoute && !utilityPaths.includes(slug))) notFound();
  const preview = contentRoute ? await getCmsPreview(locale) : undefined;
  const resource = resourceRoute && !preview ? await getResourcePage(locale, slug) : undefined;
  const page = preview ?? (contentRoute ? await getCmsPage(locale, slug) : undefined);
  const item = page?.layout.sitecore.route;
  const kind = guidePath ? resource?.kind ?? getGuideKind(item?.templateId) : undefined;
  if (guidePath && (!kind || (kind === 'category' && path.length !== 2))) notFound();
  const fields = resource?.fields ?? item?.fields;
  const product = products.find(({ path }) => path === slug);
  const guide = kind ? {
    kind,
    title: readText(fields, 'Title', resource?.name || item?.displayName || item?.name || slug),
    summary: readText(fields, 'Summary', ''),
    body: readText(fields, 'Body', ''),
  } : undefined;
  return { locale, slug, fields, preview, page, product, guide };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, slug, fields, preview, product, guide } = await route(params);
  const t = copy[locale];
  const titles: Record<string, string> = { '': t.title, shop: t.shop, resources: t.resources,
    business: t.business, search: t.search, cart: t.cart, checkout: t.checkout };
  const listing = guide ?? product?.[locale];
  const title = [readText(fields, 'SeoTitle', ''), readText(fields, 'Title', ''), listing?.title]
    .map((value) => value?.trim())
    .find((value) => value && value !== '$name') ?? titles[slug];
  const summary = listing?.summary ?? (slug === 'business' ? t.businessIntro : t.intro);
  const description = readText(fields, 'SeoDescription', readText(fields, 'Summary', summary));
  const origin = process.env.NEXT_PUBLIC_SITE_URL;
  const suffix = slug ? '/' + slug : '';
  const indexable = !preview && (Boolean(guide) || storefrontPaths.includes(slug));
  const alternate = locale === 'en' ? 'es' : 'en';
  const translation = guide && origin && indexable ? await getGuideTree(alternate) : undefined;
  const translated = translation && [...translation.articles, ...translation.categories]
    .some(({ path }) => new URL('/' + path, origin).pathname === new URL(suffix, origin).pathname);
  return {
    title: `${title} | Signal & Desk`, description,
    robots: { index: indexable, follow: true },
    ...(origin && indexable && { alternates: {
      canonical: new URL(`/${locale}${suffix}`, origin).href,
      languages: guide ? {
        [locale]: new URL(`/${locale}${suffix}`, origin).href,
        ...(translated && { [alternate]: new URL(`/${alternate}${suffix}`, origin).href }),
      } : {
        en: new URL('/en' + suffix, origin).href, es: new URL('/es' + suffix, origin).href,
        'x-default': new URL('/en' + suffix, origin).href,
      },
    } }),
  };
}

export default async function Page({ params, searchParams }: PageProps) {
  const { locale, slug, fields, preview, page, product: productTemplate, guide } = await route(params);
  const t = copy[locale];
  const [query, { audience, segment, visitorId }, { items: cart, revision }] =
    await Promise.all([searchParams, getVisitor(), getCart()]);
  const link = (path: string) => `/${locale}/${path}`;
  const market = query.market === 'ny';
  const search = typeof query.q === 'string' ? query.q.trim().slice(0, 100) : '';
  const isCartPage = slug === 'cart' || slug === 'checkout';
  const listedProducts = slug === '' ? products.slice(0, 1) : slug === 'shop' ? products
    : isCartPage ? products.filter(({ path }) => cart[path]) : [];
  const [productCards, guideCards, matches, heroFields] = await Promise.all([
    Promise.all(listedProducts.map(async (entry) => {
      const itemFields = await getCmsFields(locale, entry.path);
      return { ...readProduct(entry, locale, itemFields), fields: itemFields };
    })),
    slug === '' || slug === 'resources' || guide?.kind === 'category'
      ? getGuideTree(locale, Boolean(preview)).then(({ articles, categories, uncategorized }) =>
        slug === '' ? articles.slice(0, 1)
          : slug === 'resources' ? [...categories, ...uncategorized]
            : categories.find(({ path }) => path === slug)?.articles ?? [])
      : [],
    slug === 'search' ? findMatches(locale, search) : [],
    slug === '' ? getHeroFields(locale) : undefined,
  ]);
  const product = productTemplate && readProduct(productTemplate, locale, fields);
  const productStock = productTemplate ? availableStock(productTemplate.sku) : 0;
  const stockShortage = isCartPage && listedProducts.some(({ path, sku }) => cart[path] > availableStock(sku));
  const checkoutRevision = slug === 'checkout' && listedProducts.length ? revision ?? randomUUID() : undefined;
  const results = matches.filter(({ kind }) => query.type !== (kind === 'product' ? 'guides' : 'products'));
  const quantity = Object.values(cart).reduce((sum, count) => sum + count, 0);
  const total = isCartPage ? productCards.reduce((sum, item) => sum + item.price * cart[item.path], 0) : 0;
  const heading = readText(fields, 'Title', t.title);
  const promoteBusiness = audience === 'business_buyer' || (audience === 'guest' && market);
  const targeted = segment ? segments[segment] : undefined;
  const eyebrowField = targeted?.field ?? (audience === 'business_buyer' ? 'BusinessPromotion'
    : audience === 'consumer' ? 'ConsumerPromotion' : market ? 'NewYorkPromotion' : 'HeroEyebrow');
  const promo = targeted?.[locale].message ?? (audience === 'business_buyer' ? t.businessOffer
    : audience === 'consumer' ? t.consumerOffer : market ? t.regionOffer : t.visitor);
  const promoPath = targeted?.path ?? (promoteBusiness ? 'business' : 'shop');
  const promoCta = targeted?.[locale].cta ?? (promoteBusiness ? t.business : t.feature);
  const origin = process.env.NEXT_PUBLIC_SITE_URL;
  const productImage = product && (readImage(fields)?.src ?? (origin && new URL(`/images/${product.asset}.webp`, origin).href));
  const productSchema = product && {
    '@context': 'https://schema.org', '@type': 'Product', name: product.title, sku: product.sku,
    description: product.summary, ...(productImage && { image: productImage }),
    offers: { '@type': 'Offer', priceCurrency: 'USD', price: product.price },
  };

  const signal = product ? 'PRODUCT_VIEW'
    : slug === 'checkout' && query.complete === '1' ? 'DEMO_CHECKOUT_COMPLETE'
    : slug === 'business' && audience === 'business_buyer' && query.complete === '1' ? 'DEMO_QUOTE_COMPLETE'
    : slug === 'search' && search ? 'SEARCH' : undefined;

  const editableText = (key: string, value: string, Tag: 'h1' | 'p') => {
    const field = preview?.mode.isEditing ? readEditableText(fields, key) : undefined;
    return field ? <Text field={field} tag={Tag} /> : <Tag>{value}</Tag>;
  };
  const renderCards = (entries: (typeof productCards[number] | typeof guideCards[number])[]) =>
    entries.map((entry) => <ListingCard key={entry.path} locale={locale} {...entry} />);
  const resourceCards = slug === 'resources' && preview?.mode.isEditing
    ? await Promise.all(guideCards.map(async (card) => ({
      ...card, fields: await getResourceEditingFields(locale, card.id) ?? card.fields,
    })))
    : guideCards;
  const resourceListing = { locale, cards: resourceCards, pageFields: fields };
  const heroDefaults = {
    eyebrow: promo, eyebrowField, title: heading, summary: readText(fields, 'Summary', t.intro),
    cta: promoCta, href: link(promoPath),
  };
  const layoutRoute = page?.layout.sitecore.route;
  const configured = layoutRoute?.placeholders['headless-main']?.some((component) =>
    'componentName' in component && storefrontComponents.has(component.componentName));
  const primaryContent = layoutRoute && page && (configured || preview?.mode.isEditing)
    ? <AppPlaceholder name="headless-main" rendering={layoutRoute} page={page} componentMap={storefrontComponents}
      passThroughComponentProps={{ heroDefaults, resourceListing }} />
    : null;

  const storefront = (
    <Storefront locale={locale} path={slug} audience={audience} quantity={quantity}>
      {slug === '' && <>
        {primaryContent ?? <StorefrontHero fields={heroFields} heroDefaults={heroDefaults} />}
        <nav className="markets" aria-label={t.market}><span>{t.market}</span>
          <NavigationLink href={`/${locale}`} aria-current={!market ? 'true' : undefined}>{t.national}</NavigationLink>
          <NavigationLink href={`/${locale}?market=ny`} aria-current={market ? 'true' : undefined}>{t.ny}</NavigationLink>
        </nav>
        <section className="collection"><h2>{t.shortlist}</h2>
          <div className="cards">{renderCards([...productCards, ...guideCards])}</div>
        </section>
      </>}

      {slug === 'shop' && <section className="collection"><h1>{readText(fields, 'Title', t.shop)}</h1>
        <div className="cards">{renderCards(productCards)}</div>
      </section>}
      {slug === 'resources' && (primaryContent ?? <ResourcesListing resourceListing={resourceListing} />)}
      {guide?.kind === 'category' && <section className="collection">
        {editableText('Title', readText(fields, 'Title', guide?.title ?? t.resources), 'h1')}
        {(guide?.summary || readText(fields, 'Summary', '') || preview?.mode.isEditing) &&
          editableText('Summary', readText(fields, 'Summary', ''), 'p')}
        <Asset fields={fields} category editing={preview?.mode.isEditing} eager />
        {guideCards.length ? <div className="cards">{renderCards(guideCards)}</div> : <p>{t.noGuides}</p>}
        {primaryContent}
      </section>}
      {product && <section className="detail">
        <Asset fields={fields} kind={product.asset} eager />
        <div><p className="eyebrow">{product.sku}</p>{editableText('Title', product.title, 'h1')}{editableText('Summary', product.summary, 'p')}
          {editableText('Specifications', readText(fields, 'Specifications', product[locale].details), 'p')}
          <p className="price">{formatPrice(locale, product.price)}</p>
          <p>{productStock ? `${t.demoStock} · ${productStock.toLocaleString(locale)}` : t.outOfStock}</p>
          {query.stock === '1' && <p role="status">{t.stockChanged}</p>}
          <form action={editCart.bind(null, locale, 'add', product.path, undefined)}>
            <PendingButton disabled={!productStock || (cart[product.path] ?? 0) >= productStock}>{t.add}</PendingButton>
          </form>
        </div>
        {!preview && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema).replace(/</g, '\\u003c') }} />}
      </section>}
      {guide?.kind === 'article' && <article className="article">
        {editableText('Title', guide.title, 'h1')}
        {editableText('Summary', guide.summary, 'p')}
        <Asset fields={fields} editing={preview?.mode.isEditing} eager />
        <div className="article-body">{editableText('Body', guide.body, 'p')}</div>
        {primaryContent}
        <NavigationLink className="button" href={link('resources')}>{t.resources}</NavigationLink>
      </article>}
      {slug === 'search' && <section className="collection"><h1>{t.search}{search && ` · ${search}`}</h1>
        <nav className="markets" aria-label={t.search}>
          {[[t.all, 'all'], [t.products, 'products'], [t.guides, 'guides']].map(([label, type]) =>
            <NavigationLink key={type} href={link(`search?${new URLSearchParams({ q: search, type })}`)}
              aria-current={(query.type ?? 'all') === type ? 'true' : undefined}>{label}</NavigationLink>)}
        </nav>
        {results.length ? <SearchResults locale={locale} results={results} /> : <p>{t.noResults}</p>}
      </section>}
      {isCartPage && <section className="panel">
        <h1>{slug === 'cart' ? t.cart : t.checkout}</h1>
        {slug === 'checkout' && query.complete === '1' ? <p role="status">{t.confirmation}</p>
          : quantity ? <>
            {(query.stock === '1' || stockShortage) && <p role="status">{t.stockChanged}</p>}
            {productCards.map((item) => <div className="actions" key={item.path}>
              <p><NavigationLink href={link(item.path)}>{item.title}</NavigationLink> · {t.quantity} {cart[item.path]}</p>
              {slug === 'cart' && <form action={editCart.bind(null, locale, 'remove', item.path, undefined)}>
                <PendingButton aria-label={`${t.remove} ${item.title}`}>{t.remove}</PendingButton>
              </form>}
            </div>)}
            <p className="price">{t.total} {formatPrice(locale, total)}</p>
            {slug === 'cart' ? <div className="actions">
              {!stockShortage && <NavigationLink className="button" href={link('checkout')}>{t.checkout}</NavigationLink>}
            </div> : <><p>{t.checkoutNote}</p>
              <form action={editCart.bind(null, locale, 'complete', undefined, checkoutRevision)}>
                <PendingButton disabled={stockShortage}>{t.complete}</PendingButton>
              </form>
              {stockShortage && <NavigationLink href={link('cart')}>{t.cart}</NavigationLink>}
            </>}
          </> : <p>{t.empty}</p>}
        <NavigationLink href={link('shop')}>{t.shop}</NavigationLink>
      </section>}
      {slug === 'business' && <><section className="detail">
        <Asset fields={fields} kind="workspace" eager />
        <div>{editableText('Title', readText(fields, 'Title', t.businessTitle), 'h1')}
          {editableText('Summary', readText(fields, 'Summary', t.businessIntro), 'p')}
          <p><NavigationLink href={link('resources')}>{t.resources}</NavigationLink></p>
          {audience === 'business_buyer' ? query.complete === '1' ? <p role="status">{t.quoteDone}</p>
            : <form className="quote" action={requestQuote.bind(null, locale)}>
              <label>{t.company}<input name="company" required maxLength={120} /></label>
              <label>{t.rooms}<input name="rooms" type="number" min={1} max={99} defaultValue={1} required /></label>
              <PendingButton>{t.quote}</PendingButton>
            </form> : <><p>{auth ? t.businessAccess : t.authUnavailable}</p>
              {auth && audience === 'guest' && <a className="button" href={authLink(locale, false)}>{t.signIn}</a>}
            </>}
        </div>
      </section>{primaryContent}</>}
      {!preview && <DemoAnalytics locale={locale} page={slug || 'home'} visitorId={visitorId} segment={segment} signal={signal} />}
    </Storefront>
  );
  return preview ? <EditingPreview page={preview}>{storefront}</EditingPreview> : storefront;
}
