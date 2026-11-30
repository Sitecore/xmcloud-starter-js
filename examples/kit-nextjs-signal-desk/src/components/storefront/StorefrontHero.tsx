import { Text } from '@sitecore-content-sdk/nextjs';
import { readEditableText, readText } from '../../lib/sitecore';
import { NavigationLink } from './NavigationLink';
import { Asset } from './Storefront';
import type { StorefrontHeroProps } from './StorefrontHero.props';

export function StorefrontHero({ page, fields, heroDefaults: defaults }: StorefrontHeroProps) {
  const editing = page?.mode.isEditing;
  const text = (key: string, fallback: string, Tag: 'p' | 'h1' | 'span', className?: string) => {
    const field = editing ? readEditableText(fields, key) : undefined;
    return field ? <Text field={field} tag={Tag} className={className} />
      : <Tag className={className}>{readText(fields, key, fallback)}</Tag>;
  };
  const eyebrowField = editing ? 'HeroEyebrow' : defaults.eyebrowField;

  return <section className="hero">
    <div className="hero-copy">
      {text(eyebrowField, defaults.eyebrow, 'p', 'eyebrow')}
      {text('Title', defaults.title, 'h1')}
      {text('Summary', defaults.summary, 'p')}
      {editing ? <span className="button">{text('CtaText', defaults.cta, 'span')}</span>
        : <NavigationLink className="button" href={defaults.href}>{readText(fields, 'CtaText', defaults.cta)}</NavigationLink>}
    </div>
    <Asset fields={fields} kind="workspace" editing={editing} eager />
  </section>;
}
