import { Text } from '@sitecore-content-sdk/nextjs';
import { copy } from '../../lib/content';
import { readEditableText, readText } from '../../lib/sitecore';
import { ListingCard } from './Storefront';
import type { ResourcesListingProps } from './ResourcesListing.props';

export function ResourcesListing({ page, fields, resourceListing }: ResourcesListingProps) {
  const { locale, cards, pageFields } = resourceListing;
  const labels = copy[locale];
  const editing = page?.mode.isEditing;
  const content = fields ?? pageFields;
  const titleField = editing ? readEditableText(content, 'Title') : undefined;
  const summaryField = editing ? readEditableText(content, 'Summary') : undefined;
  const summary = readText(content, 'Summary', '');

  return <section className="collection">
    {titleField ? <Text field={titleField} tag="h1" /> : <h1>{readText(content, 'Title', labels.resources)}</h1>}
    {summaryField ? <Text field={summaryField} tag="p" /> : summary && <p>{summary}</p>}
    {cards.length ? <div className="cards">{cards.map((card) =>
      <ListingCard key={card.id} locale={locale} editing={editing} {...card} />)}</div> : <p>{labels.noGuides}</p>}
  </section>;
}
