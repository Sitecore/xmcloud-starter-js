'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { copy, type Locale } from '../../lib/content';
import type { SearchMatch } from '../../lib/search';

const dialogCopy = {
  en: { close: 'Close search', starting: 'Type at least two characters to see results.',
    searching: 'Searching…', product: 'Product', guide: 'Guide', submit: 'View results',
    unavailable: 'Search is temporarily unavailable. Try opening the full results.',
    resultCount: (count: number) => count === 1 ? '1 match' : `${count} matches` },
  es: { close: 'Cerrar búsqueda', starting: 'Escribe al menos dos caracteres para ver los resultados.',
    searching: 'Buscando…', product: 'Producto', guide: 'Guía', submit: 'Ver resultados',
    unavailable: 'La búsqueda no está disponible temporalmente. Prueba a abrir todos los resultados.',
    resultCount: (count: number) => count === 1 ? '1 resultado' : `${count} resultados` },
};

export function SearchDialog({ locale }: { locale: Locale }) {
  const t = copy[locale];
  const labels = dialogCopy[locale];
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [outcome, setOutcome] = useState<{ key: string; results: SearchMatch[] | null }>();
  const term = query.trim();
  const key = `${locale}:${term}`;
  const current = outcome?.key === key ? outcome : undefined;

  useEffect(() => {
    if (!open || term.length < 2) return;
    const controller = new AbortController();
    const timeout = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ locale, q: term });
        const reply = await fetch(`/api/search?${params}`, { signal: controller.signal });
        if (!reply.ok) throw new Error('Search request failed');
        const { results }: { results: SearchMatch[] } = await reply.json();
        if (!controller.signal.aborted) setOutcome({ key, results });
      } catch {
        if (!controller.signal.aborted) setOutcome({ key, results: null });
      }
    }, 250);
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [key, locale, open, term]);

  function openSearch() {
    dialog.current?.showModal();
    setOpen(true);
    input.current?.focus();
  }

  const status = term.length < 2 ? labels.starting
    : !current ? labels.searching
    : !current.results ? labels.unavailable
    : current.results.length === 0 ? t.noResults : labels.resultCount(current.results.length);

  return <>
    <button ref={trigger} type="button" className="header-icon" aria-label={t.search} title={t.search}
      aria-haspopup="dialog" aria-controls={id} onClick={openSearch}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
        <circle cx="10.75" cy="10.75" r="6.25" />
        <path d="m16 16 4 4" />
      </svg>
    </button>
    <dialog id={id} ref={dialog} className="search-dialog" aria-labelledby={`${id}-title`}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          dialog.current?.close();
        }
      }}
      onClose={() => {
        setOpen(false);
        setQuery('');
        setOutcome(undefined);
        trigger.current?.focus();
      }}>
      <div className="search-dialog-title">
        <h2 id={`${id}-title`}>{t.search}</h2>
        <button type="button" className="header-icon search-close" aria-label={labels.close}
          onClick={() => dialog.current?.close()}>×</button>
      </div>
      <form className="lookup" action={`/${locale}/search`} role="search">
        <input ref={input} aria-label={t.searchPlaceholder} name="q" type="search"
          placeholder={t.searchPlaceholder} autoComplete="off" maxLength={100} required
          value={query} onChange={(event) => setQuery(event.target.value)} />
        <button disabled={!term}>{labels.submit}</button>
      </form>
      <p className="search-status" role="status">{status}</p>
      {current?.results && current.results.length > 0 && <ul className="search-matches">
        {current.results.map(({ path, kind, title }) => <li key={path}>
          <Link href={`/${locale}/${path}`} onClick={() => dialog.current?.close()}>
            <span>{title}</span>
            <span className="search-kind">{labels[kind]}</span>
          </Link>
        </li>)}
      </ul>}
    </dialog>
  </>;
}
