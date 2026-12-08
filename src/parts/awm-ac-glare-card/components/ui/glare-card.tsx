"use client";
import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

export function GlareCard({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('relative isolate min-w-0', className)}>{children}</div>;
}
