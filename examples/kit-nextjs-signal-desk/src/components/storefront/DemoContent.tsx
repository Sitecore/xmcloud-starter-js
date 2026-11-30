import { Link, RichText, Text, type LinkField } from '@sitecore-content-sdk/nextjs';
import { isLocale } from '../../lib/content';
import { readEditableText, readText } from '../../lib/sitecore';
import { NavigationLink } from './NavigationLink';
import { Asset } from './Storefront';
import type { DemoContentProps } from './DemoContent.props';

export function PromoTile({ page, fields, compact }: DemoContentProps) {
  if (!fields && !page.mode.isEditing) return null;
  const editing = page.mode.isEditing;
  const title = readEditableText(fields, 'Title');
  const summary = readEditableText(fields, 'Summary');
  const link = fields?.Action as LinkField | undefined;
  const href = link?.value?.href;
  const locale = page.locale === 'es-ES' ? 'es' : 'en';
  const internalHref = href?.startsWith('/') && !href.startsWith('//')
    ? isLocale(href.split('/')[1]) ? href : `/${locale}${href === '/' ? '' : href}`
    : undefined;
  const Tag = compact ? 'h3' : 'h2';

  return <section className={`demo-promo${compact ? ' demo-promo-compact' : ''}`}>
    <Asset fields={fields} editing={editing} />
    <div className="demo-promo-copy">
      {title && (editing || title.value) && <Text field={title} tag={Tag} />}
      {summary && (editing || summary.value) && <Text field={summary} tag="p" />}
      {editing && link ? <Link field={link} className="button" />
        : internalHref ? <NavigationLink href={internalHref} className="button">{link?.value.text || readText(fields, 'Title', '')}</NavigationLink>
          : href && link && <Link field={link} className="button" />}
    </div>
  </section>;
}

export function ArticleSection({ page, fields }: DemoContentProps) {
  const heading = readEditableText(fields, 'Title');
  const body = readEditableText(fields, 'SectionBody');
  const editing = page.mode.isEditing;
  if (!fields && !editing) return null;

  return <section className="demo-article-section">
    {heading && (editing || heading.value) && <Text field={heading} tag="h2" />}
    <Asset fields={fields} editing={editing} />
    {body && (editing || body.value) && <RichText field={body} />}
  </section>;
}
