import { AppPlaceholder } from '@sitecore-content-sdk/nextjs';
import type { PromoContainerProps } from './DemoContent.props';
import { CarouselTrack } from './CarouselTrack';

function PromoLayout({ page, params, rendering, componentMap, carousel }: PromoContainerProps & { carousel?: boolean }) {
  const name = `signal-desk-promo-items-${params?.DynamicPlaceholderId ?? '0'}`;
  const children = rendering.placeholders?.[name] ?? rendering.placeholders?.['signal-desk-promo-items-{*}'] ?? [];
  const editing = page.mode.isEditing;
  if (!children.length && !editing) return null;

  const content = <AppPlaceholder name={name} rendering={rendering} page={page} componentMap={componentMap}
    passThroughComponentProps={{ compact: true }} />;

  return carousel && !editing && children.length > 1
    ? <CarouselTrack spanish={page.locale === 'es-ES'}>{content}</CarouselTrack>
    : <div className="demo-promo-grid">{content}</div>;
}

export function PromoGrid(props: PromoContainerProps) {
  return <PromoLayout {...props} />;
}

export function PromoCarousel(props: PromoContainerProps) {
  return <PromoLayout {...props} carousel />;
}
