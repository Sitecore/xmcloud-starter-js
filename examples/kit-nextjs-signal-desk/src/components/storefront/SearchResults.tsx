import Image from 'next/image';
import { NavigationLink } from './NavigationLink';
import { formatPrice, type Locale } from '../../lib/content';
import type { SearchMatch } from '../../lib/search';

const labels = {
  en: { product: 'Product', guide: 'Guide' },
  es: { product: 'Producto', guide: 'Guía' },
};

export function SearchResults({ locale, results, onSelect }: {
  locale: Locale;
  results: SearchMatch[];
  onSelect?: () => void;
}) {
  return <ul className="search-results">
    {results.map((result) => (
      <li key={result.path}>
        <NavigationLink className="search-result" href={`/${locale}/${result.path}`} onNavigate={onSelect}>
          {result.imageSrc ? <Image className="search-result-image" src={result.imageSrc} alt="" width={112} height={88}
            unoptimized={result.imageSrc.startsWith('https://')} /> : <span aria-hidden="true" />}
          <div className="search-result-copy">
            <span className="search-result-kind">{labels[locale][result.kind]}</span>
            <strong>{result.title}</strong>
            <p>{result.description}</p>
          </div>
          {result.kind === 'product' && result.price !== undefined &&
            <span className="search-result-price">{formatPrice(locale, result.price)}</span>}
        </NavigationLink>
      </li>
    ))}
  </ul>;
}
