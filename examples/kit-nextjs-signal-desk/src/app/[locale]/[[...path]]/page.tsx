import type { Metadata } from 'next';
import { AppPlaceholder, Text } from '@sitecore-content-sdk/nextjs';
import { NavigationLink } from '../../../components/storefront/NavigationLink';
import { notFound, permanentRedirect } from 'next/navigation';
import { randomUUID } from 'node:crypto';
import { DemoAnalytics } from '../../../components/storefront/DemoAnalytics';
import { EditingPreview } from '../../../components/storefront/EditingPreview';
import { SearchResults } from '../../../components/storefront/SearchResults';
import { ShopCatalog } from '../../../components/storefront/ShopCatalog';
import { PendingButton } from '../../../components/storefront/PendingButton';
import { CartDetails } from '../../../components/storefront/CartDetails';
import { QuantitySelect } from '../../../components/storefront/QuantitySelect';
import { Asset, ListingCard, Storefront } from '../../../components/storefront/Storefront';
import { ResourcesListing } from '../../../components/storefront/ResourcesListing';
import { StorefrontHero } from '../../../components/storefront/StorefrontHero';
import { auth, authLink, getVisitor } from '../../../lib/auth';
import { getCart, maxCartQuantity } from '../../../lib/cart';
import { listShopCategories } from '../../../lib/content-hub-catalog';
import { commercePages, copy, formatPrice, isGuidePath, isLocale, productDetailsPage, storefrontPaths } from '../../../lib/content';
import { availableStock } from '../../../lib/demo-inventory';
import { getShopPage, localizeProduct, productPath, products, productSku, resolveProduct } from '../../../lib/products';
import { getCmsPage, getCmsPreview, getGuideKind, getGuideTree, getHeroFields, getResourceEditingFields, getResourcePage, readEditableText, readText } from '../../../lib/sitecore';
import { findMatches } from '../../../lib/search';
import { segments } from '../../../lib/segments';
import { storefrontComponents } from '../../../lib/storefront-renderings';
import { editCart, requestQuote } from '../actions';

type PageProps = {
  params: Promise<{ locale: string; path?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function route(params: PageProps['params']) {
  const { locale, path = [] } = await params;
  const slug = path.join('/');
  const guidePath = isGuidePath(slug);
  const resourceRoute = slug === 'resources' || guidePath;
  if (!isLocale(locale)) notFound();
  const sku = productSku(slug);
  const commercePage = sku ? productDetailsPage : commercePages.includes(slug) ? slug : undefined;
  const contentRoute = storefrontPaths.includes(slug) || guidePath || Boolean(commercePage);
  if (!contentRoute && slug !== 'checkout') notFound();
  const preview = contentRoute ? await getCmsPreview(locale) : undefined;
  if (slug === productDetailsPage && !preview) notFound();
  const product = sku || slug === productDetailsPage
    ? await resolveProduct(sku ?? products[0].sku, locale) : undefined;
  if (sku && !product) notFound();
  const resource = resourceRoute && !preview ? await getResourcePage(locale, slug) : undefined;
  const page = preview ?? (contentRoute ? await getCmsPage(locale, commercePage ?? slug) : undefined);
  const item = page?.layout.sitecore.route;
  const kind = guidePath ? resource?.kind ?? getGuideKind(item?.templateId) : undefined;
  if (guidePath && (!kind || (kind === 'category' && path.length !== 2))) notFound();
  const fields = resource?.fields ?? item?.fields;
  const guide = kind ? {
    kind,
    title: readText(fields, 'Title', resource?.name || item?.displayName || item?.name || slug),
    summary: readText(fields, 'Summary', ''),
    body: readText(fields, 'Body', ''),
  } : undefined;
  return { locale, slug, fields, preview, page, product, guide, commercePage };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, slug, fields, preview, product, guide } = await route(params);
  const t = copy[locale];
  const titles: Record<string, string> = { '': t.title, shop: t.shop, resources: t.resources,
    business: t.business, search: t.search, cart: t.cart, checkout: t.checkout, [productDetailsPage]: t.productDetails };
  const title = (product ? [product.title] : [readText(fields, 'SeoTitle', ''), readText(fields, 'Title', ''), guide?.title])
    .map((value) => value?.trim())
    .find((value) => value && value !== '$name') ?? titles[slug];
  const summary = guide?.summary ?? (slug === 'business' ? t.businessIntro : t.intro);
  const description = product?.summary ?? readText(fields, 'SeoDescription', readText(fields, 'Summary', summary));
  const origin = process.env.NEXT_PUBLIC_SITE_URL;
  const suffix = product ? '/' + product.path : slug ? '/' + slug : '';
  const indexable = !preview && (Boolean(product || guide) || storefrontPaths.includes(slug));
  const alternate = locale === 'en' ? 'es' : 'en';
  const translation = guide && origin && indexable ? await getGuideTree(alternate) : undefined;
  const translated = translation && [...translation.articles, ...translation.categories]
    .some(({ path }) => new URL('/' + path, origin).pathname === new URL(suffix, origin).pathname);
  const alternateProduct = product && origin && indexable ? await resolveProduct(product.sku, alternate) : undefined;
  return {
    title: `${title} | Signal & Desk`, description,
    robots: { index: indexable, follow: true },
    ...(origin && indexable && { alternates: {
      canonical: new URL(`/${locale}${suffix}`, origin).href,
      languages: product ? {
        [locale]: new URL(`/${locale}${suffix}`, origin).href,
        ...(alternateProduct && { [alternate]: new URL(`/${alternate}/${alternateProduct.path}`, origin).href }),
      } : guide ? {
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
  const { locale, slug, fields, preview, page, product, guide, commercePage } = await route(params);
  const t = copy[locale];
  const [query, { audience, segment, visitorId }, { items: cart, revision }] =
    await Promise.all([searchParams, getVisitor(), getCart()]);
  const link = (path: string) => `/${locale}/${path}`;
  if (product && !preview && slug !== product.path) {
    permanentRedirect(link(product.path) + (query.stock === '1' ? '?stock=1' : ''));
  }
  const marketDemoEnabled = process.env.ENABLE_DEMO_MARKET_SWITCH === 'true';
  const market = marketDemoEnabled && query.market === 'ny';
  const search = typeof query.q === 'string' ? query.q.trim().slice(0, 100) : '';
  const isCartPage = slug === 'cart' || slug === 'checkout';
  const cartLines = await Promise.all((isCartPage ? Object.entries(cart) : []).map(async ([sku, count]) => ({
    sku, count, maxQuantity: Math.min(maxCartQuantity, availableStock(sku)),
    product: await resolveProduct(sku, locale).catch(error => {
      console.error('Unable to load cart product', sku, error);
      return undefined;
    }),
  })));
  const productCards = await Promise.all((slug === '' ? products.slice(0, 1) : []).map(async (entry) => {
    const live = await resolveProduct(entry.sku, locale).catch(() => undefined);
    const fixture = localizeProduct(entry, locale);
    return { ...fixture, ...live, asset: live?.asset, price: entry.price, path: live?.path ?? productPath(entry.sku, fixture.title),
      fields: undefined };
  }));
  const [guideCards, matches, heroFields, shopPage, shopCategories] = await Promise.all([
    slug === 'resources' || guide?.kind === 'category'
      ? getGuideTree(locale, Boolean(preview)).then(({ categories, uncategorized }) =>
        slug === 'resources' ? [...categories, ...uncategorized]
          : categories.find(({ path }) => path === slug)?.articles ?? [])
      : [],
    slug === 'search' ? findMatches(locale, search) : [],
    slug === '' ? getHeroFields(locale) : undefined,
    slug === 'shop' ? getShopPage(locale).catch(error => { console.error('Unable to load Shop products', error); }) : undefined,
    slug === 'shop' ? listShopCategories(locale).catch(error => {
      console.error('Unable to load Shop categories', error);
      return [];
    }) : [],
  ]);
  const productStock = product ? availableStock(product.sku) : 0;
  const addLimit = product ? Math.min(productStock, maxCartQuantity) - (cart[product.sku] ?? 0) : 0;
  const stockShortage = cartLines.some(line => line.product?.price === undefined || line.count > line.maxQuantity);
  const checkoutRevision = slug === 'checkout' && cartLines.length ? revision ?? randomUUID() : undefined;
  const results = matches.filter(({ kind }) => query.type !== (kind === 'product' ? 'guides' : 'products'));
  const quantity = Object.values(cart).reduce((sum, count) => sum + count, 0);
  const total = cartLines.reduce((sum, line) => sum + (line.product?.price ?? 0) * line.count, 0);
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
  const productImage = product?.image?.src ?? (product?.asset && origin && new URL(`/images/${product.asset}.webp`, origin).href);
  const productSchema = product && {
    '@context': 'https://schema.org', '@type': 'Product', name: product.title, sku: product.sku,
    description: product.summary, ...(productImage && { image: productImage }),
    ...(product.price !== undefined && { offers: { '@type': 'Offer', priceCurrency: 'USD', price: product.price } }),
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
  const renderPlaceholder = (region: 'header' | 'main' | 'footer') => {
    if (!layoutRoute || !page) return null;
    const key = `signal-desk-${region}`;
    const legacyKey = `headless-${region}`;
    const name = key in layoutRoute.placeholders || !(legacyKey in layoutRoute.placeholders) ? key : legacyKey;
    const configured = layoutRoute.placeholders[name]?.some((component) =>
      'componentName' in component && storefrontComponents.has(component.componentName));
    return configured || preview?.mode.isEditing
      ? <AppPlaceholder name={name} rendering={layoutRoute} page={page} componentMap={storefrontComponents}
        passThroughComponentProps={{ heroDefaults, resourceListing }} />
      : null;
  };
  const primaryContent = renderPlaceholder('main');
  const bottomContent = renderPlaceholder('footer');

  const storefront = (
    <Storefront locale={locale} path={slug} audience={audience} quantity={quantity}>
      {renderPlaceholder('header')}
      {commercePage && primaryContent}
      {slug === '' && <>
        {primaryContent ?? <StorefrontHero fields={heroFields} heroDefaults={heroDefaults} />}
        {marketDemoEnabled && <nav className="markets" aria-label={t.market}><span>{t.market}</span>
          <NavigationLink href={`/${locale}`} aria-current={!market ? 'true' : undefined}>{t.national}</NavigationLink>
          <NavigationLink href={`/${locale}?market=ny`} aria-current={market ? 'true' : undefined}>{t.ny}</NavigationLink>
        </nav>}
        <section className="collection"><h2>{t.shortlist}</h2>
          <div className="cards">{bottomContent ?? renderCards(productCards)}</div>
        </section>
      </>}

      {slug === 'shop' && <ShopCatalog key={locale} locale={locale} title={readText(fields, 'Title', t.shop)}
        categories={shopCategories} initialPage={shopPage || undefined} />}
      {slug === 'resources' && (primaryContent ?? <ResourcesListing resourceListing={resourceListing} />)}
      {guide?.kind === 'category' && <section className="collection">
        {editableText('Title', readText(fields, 'Title', guide?.title ?? t.resources), 'h1')}
        {(guide?.summary || readText(fields, 'Summary', '') || preview?.mode.isEditing) &&
          editableText('Summary', readText(fields, 'Summary', ''), 'p')}
        <Asset fields={fields} category editing={preview?.mode.isEditing} eager />
        {guideCards.length ? <div className="cards">{renderCards(guideCards)}</div> : <p>{t.noGuides}</p>}
        {primaryContent}
      </section>}
      {product && <section className={product.asset || product.image ? 'detail' : 'detail detail-without-image'}>
        <Asset fields={undefined} kind={product.asset} image={product.image} eager />
        <div><p className="eyebrow">{product.sku}</p><h1>{product.title}</h1><p>{product.summary}</p>
          <p>{product.details}</p>
          {product.price !== undefined && <p className="price">{formatPrice(locale, product.price)}</p>}
          <p>{productStock ? `${t.demoStock} · ${productStock.toLocaleString(locale)}` : t.outOfStock}</p>
          {query.stock === '1' && <p role="status">{t.stockChanged}</p>}
          {!preview && product.price !== undefined && <form className="product-purchase"
            action={editCart.bind(null, locale, 'add', product.sku, undefined)}>
            {addLimit > 0 && <QuantitySelect label={t.quantity} max={addLimit} />}
            <PendingButton className="purchase-button" disabled={addLimit <= 0}>{t.add}</PendingButton>
          </form>}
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
      {slug === 'search' && <section className="collection search-page"><h1>{t.search}</h1>
        <form className="lookup" role="search" action={link('search')}>
          <input type="search" name="q" aria-label={t.search} placeholder={t.searchPlaceholder}
            defaultValue={search} maxLength={100} />
          {(query.type === 'products' || query.type === 'guides') && <input type="hidden" name="type" value={query.type} />}
          <button className="button" type="submit">{t.search}</button>
        </form>
        <nav className="markets" aria-label={t.search}>
          {[[t.all, 'all'], [t.products, 'products'], [t.guides, 'guides']].map(([label, type]) =>
            <NavigationLink key={type} href={link(`search?${new URLSearchParams({ q: search, type })}`)}
              aria-current={(query.type ?? 'all') === type ? 'true' : undefined}>{label}</NavigationLink>)}
        </nav>
        {results.length ? <SearchResults locale={locale} results={results} />
          : <p className="search-page-message">{search ? t.noResults : t.searchStart}</p>}
      </section>}
      {slug === 'cart' && <CartDetails locale={locale} lines={cartLines} total={total}
        stockShortage={stockShortage} showStockMessage={query.stock === '1' || stockShortage} />}
      {slug === 'checkout' && <section className="panel">
        <h1>{t.checkout}</h1>
        {query.complete === '1' ? <p role="status">{t.confirmation}</p>
          : quantity ? <>
            {(query.stock === '1' || stockShortage) && <p role="status">{t.stockChanged}</p>}
            {cartLines.map(({ sku, count, product: item }) => <div className="actions" key={sku}>
              <p>{item ? <NavigationLink href={link(item.path)}>{item.title}</NavigationLink> : sku} · {t.quantity} {count}</p>
            </div>)}
            <p className="price">{t.total} {formatPrice(locale, total)}</p>
            <p>{t.checkoutNote}</p>
            <form action={editCart.bind(null, locale, 'complete', undefined, checkoutRevision)}>
              <PendingButton disabled={stockShortage}>{t.complete}</PendingButton>
            </form>
            {stockShortage && <NavigationLink href={link('cart')}>{t.cart}</NavigationLink>}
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
      {slug !== '' && bottomContent}
      {!preview && <DemoAnalytics locale={locale} page={slug || 'home'} visitorId={visitorId} segment={segment} signal={signal} />}
    </Storefront>
  );
  return preview ? <EditingPreview page={preview}>{storefront}</EditingPreview> : storefront;
}
