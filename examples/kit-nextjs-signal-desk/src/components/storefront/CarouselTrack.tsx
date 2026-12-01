'use client';

import { useRef, type ReactNode } from 'react';

export function CarouselTrack({ children, spanish }: { children: ReactNode; spanish: boolean }) {
  const track = useRef<HTMLDivElement>(null);
  const labels = spanish
    ? { gallery: 'Promociones', previous: 'Anterior', next: 'Siguiente' }
    : { gallery: 'Promotions', previous: 'Previous', next: 'Next' };

  function move(direction: number) {
    const element = track.current;
    const card = element?.querySelector<HTMLElement>('.demo-promo');
    if (!element || !card) return;
    const gap = Number.parseFloat(getComputedStyle(element).columnGap) || 0;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.scrollBy({ left: direction * (card.offsetWidth + gap), behavior: reduceMotion ? 'instant' : 'smooth' });
  }

  return <section className="demo-carousel" aria-label={labels.gallery}>
    <div className="demo-carousel-controls">
      <button className="button" type="button" aria-label={labels.previous} onClick={() => move(-1)}>‹</button>
      <button className="button" type="button" aria-label={labels.next} onClick={() => move(1)}>›</button>
    </div>
    <div className="demo-carousel-track" ref={track} tabIndex={0} role="group" aria-label={labels.gallery}>
      {children}
    </div>
  </section>;
}
