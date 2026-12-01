import { resolveProduct } from '../../lib/products';
import { readText } from '../../lib/sitecore';
import { ListingCard } from './Storefront';
import type { DemoContentProps } from './DemoContent.props';

export async function FeaturedProduct({ page, fields, params }: DemoContentProps & { params?: Record<string, string> }) {
  const locale = page.locale === 'es-ES' ? 'es' : 'en';
  const sku = (fields ? readText(fields, 'ProductSku', '') : params?.Product)?.trim().toUpperCase();
  const product = sku ? await resolveProduct(sku, locale).catch((error: unknown) => {
    console.error('Featured product lookup failed', error);
    return undefined;
  }) : undefined;
  if (!product) {
    return page.mode.isEditing ? <p className="panel">{locale === 'es'
      ? 'Introduce un SKU válido del catálogo en la pestaña Contenido.'
      : 'Enter a valid catalog SKU on the Content tab.'}</p> : null;
  }
  return <ListingCard {...product} locale={locale} fields={undefined} />;
}
