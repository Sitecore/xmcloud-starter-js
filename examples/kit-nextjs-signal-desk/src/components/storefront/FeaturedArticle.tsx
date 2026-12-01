import { getFeaturedArticle } from '../../lib/sitecore';
import { ListingCard } from './Storefront';
import type { DemoContentProps } from './DemoContent.props';

export async function FeaturedArticle({ page, fields }: DemoContentProps) {
  const locale = page.locale === 'es-ES' ? 'es' : 'en';
  const field = fields?.Article;
  const reference = field && 'value' in field ? field.value : field;
  const id = typeof reference === 'string' ? reference
    : reference && typeof reference === 'object' && 'id' in reference ? reference.id : undefined;
  const article = typeof id === 'string' ? await getFeaturedArticle(locale, id, page.mode.isPreview || page.mode.isEditing) : undefined;
  if (!article) {
    return page.mode.isEditing ? <p className="panel">{locale === 'es'
      ? 'Selecciona un artículo en la pestaña Contenido.'
      : 'Select an article on the Content tab.'}</p> : null;
  }
  return <ListingCard {...article} locale={locale} />;
}
