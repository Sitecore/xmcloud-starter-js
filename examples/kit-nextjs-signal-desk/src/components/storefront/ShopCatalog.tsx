'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { copy, formatPrice, type Locale } from '../../lib/content';
import type { ShopPage } from '../../lib/products';
import { NavigationLink } from './NavigationLink';
import { Spinner } from './Spinner';

const labels = {
  en: { category: 'Category', all: 'All categories', more: 'Load more', retry: 'Try again',
    error: 'Could not load products.', empty: 'No products in this category.' },
  es: { category: 'Categoría', all: 'Todas las categorías', more: 'Cargar más', retry: 'Volver a intentar',
    error: 'No se pudieron cargar los productos.', empty: 'No hay productos en esta categoría.' },
};

export function ShopCatalog({ locale, title, categories, initialPage }: {
  locale: Locale;
  title: string;
  categories: { id: number; label: string }[];
  initialPage?: ShopPage;
}) {
  const words = labels[locale];
  const [category, setCategory] = useState('');
  const [page, setPage] = useState<ShopPage>(initialPage ?? { items: [], nextOffset: 0 });
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(!initialPage);
  const request = useRef<AbortController | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);

  const load = useCallback(async (selected: string, offset: number) => {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setFailed(false);
    try {
      const query = new URLSearchParams({ locale, offset: String(offset) });
      if (selected) query.set('category', selected);
      const response = await fetch('/api/shop?' + query, { signal: controller.signal });
      if (!response.ok) throw new Error('Shop request failed');
      const next: ShopPage = await response.json();
      if (controller.signal.aborted) return;
      setPage(previous => ({
        items: offset === 0 ? next.items : [...previous.items, ...next.items.filter(item =>
          !previous.items.some(({ sku }) => sku === item.sku))],
        nextOffset: next.nextOffset,
      }));
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      if (request.current === controller) {
        request.current = null;
        setPending(false);
      }
    }
  }, [locale]);

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    const node = sentinel.current;
    const offset = page.nextOffset;
    if (!node || offset === null || pending || failed || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void load(category, offset);
    }, { rootMargin: '240px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [category, failed, load, page.nextOffset, pending]);

  function selectCategory(selected: string) {
    request.current?.abort();
    request.current = null;
    setCategory(selected);
    setPage({ items: [], nextOffset: 0 });
    void load(selected, 0);
  }

  return <section className="collection">
    <div className="shop-heading">
      <h1>{title}</h1>
      {categories.length > 0 &&
        <select className="shop-category" aria-label={words.category}
          value={category} onChange={event => selectCategory(event.target.value)}>
          <option value="">{words.all}</option>
          {categories.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>}
    </div>
    <div className="cards shop-cards" aria-busy={pending}>
      {page.items.map(({ sku, path, title, price, image, asset }) => {
        const src = image?.src ?? (asset && `/images/${asset}.webp`);
        return <NavigationLink key={sku} className="card" href={`/${locale}/${path}`} prefetch={false}>
          {src ? <div className="asset">
            <Image src={src} alt={image?.alt ?? ''} unoptimized={Boolean(image)} fill
              sizes="(max-width: 720px) 100vw, (max-width: 1000px) 50vw, 33vw" />
          </div> : <div className="asset card-image-fallback" aria-hidden="true" />}
          <div className="card-copy"><h3>{title}</h3>{price !== undefined && <span>{formatPrice(locale, price)}</span>}</div>
        </NavigationLink>;
      })}
    </div>
    <div className="shop-pagination" ref={sentinel}>
      {pending && <p role="status"><Spinner />{copy[locale].loading}</p>}
      {failed && <p role="status">{words.error}</p>}
      {!pending && !failed && !page.items.length && <p role="status">{words.empty}</p>}
      {!pending && page.nextOffset !== null && <button type="button" className="button secondary"
        onClick={() => void load(category, page.nextOffset ?? 0)}>{failed ? words.retry : words.more}</button>}
    </div>
  </section>;
}
