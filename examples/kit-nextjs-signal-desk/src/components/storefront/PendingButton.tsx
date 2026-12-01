'use client';

import type { ComponentPropsWithoutRef } from 'react';
import { useFormStatus } from 'react-dom';
import { Spinner } from './Spinner';

type PendingButtonProps = ComponentPropsWithoutRef<'button'> & { busy?: boolean };

export function PendingButton({ busy, children, className, disabled, ...props }: PendingButtonProps) {
  const { pending } = useFormStatus();
  const working = busy || pending;

  return <button {...props} className={className ? `button ${className}` : 'button'}
    type="submit" disabled={disabled || working} aria-busy={working || undefined}
    data-pending={working || undefined}>
    <span className="pending-button-label">{children}</span>
    {working && <span className="pending-button-indicator"><Spinner /></span>}
  </button>;
}
