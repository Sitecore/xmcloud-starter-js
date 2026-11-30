'use client';

import Link, { useLinkStatus } from 'next/link';
import { useParams } from 'next/navigation';
import type { ComponentProps } from 'react';
import { createPortal } from 'react-dom';
import { copy } from '../../lib/content';
import { Spinner } from './Spinner';

function NavigationStatus() {
  const { pending } = useLinkStatus();
  const { locale } = useParams<{ locale: string }>();
  if (!pending) return null;
  const label = copy[locale === 'es' ? 'es' : 'en'].loading;

  return createPortal(
    <div className="navigation-status" role="status">
      <div className="navigation-status-indicator"><Spinner />{label}</div>
    </div>,
    document.body,
  );
}

export function NavigationLink({ children, ...props }: ComponentProps<typeof Link>) {
  return <Link {...props}>{children}<NavigationStatus /></Link>;
}
