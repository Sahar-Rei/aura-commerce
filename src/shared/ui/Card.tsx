import type { ReactNode } from 'react';
import { cn } from '../format';

interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-white/10 bg-slate-900/70 backdrop-blur-sm',
        className,
      )}
    >
      {children}
    </div>
  );
}
