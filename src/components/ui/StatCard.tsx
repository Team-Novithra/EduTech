import React from 'react';
import { cn } from '@/lib/utils';

export interface StatCardProps {
  title: string;
  value: string | number;
  change?: string;
  changeType?: 'positive' | 'negative' | 'neutral';
  icon: React.ReactNode;
  subtitle?: string;
  className?: string;
  compact?: boolean;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  change,
  changeType = 'positive',
  icon,
  subtitle,
  className,
  compact = false,
}) => {
  return (
    <div
      className={cn(
        'bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl shadow-[var(--card-shadow)] relative overflow-hidden transition-all duration-200 hover:border-[var(--border-hover)]',
        compact ? 'p-4' : 'p-6',
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className={cn(
            'text-xs uppercase text-[var(--text-muted)] font-bold tracking-wider',
            compact && 'min-h-8 line-clamp-2'
          )}>{title}</p>
          <div className={cn(
            'mt-3 flex items-baseline gap-2',
            compact && 'mt-2 flex-col items-start gap-1'
          )}>
            <span className={cn(
              'font-mono font-bold tracking-tight text-[var(--text-primary)]',
              compact ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'
            )}>{value}</span>
            {change && (
              <span
                className={cn(
                  'text-[11px] font-medium px-2 py-0.5 rounded-md font-mono',
                  changeType === 'positive' && 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20',
                  changeType === 'negative' && 'text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20',
                  changeType === 'neutral' && 'text-[var(--text-secondary)] bg-[var(--bg-surface-secondary)] border border-[var(--border-default)]',
                  compact && 'max-w-full truncate'
                )}
              >
                {change}
              </span>
            )}
          </div>
          {subtitle && <p className={cn(
            'text-xs text-[var(--text-secondary)] mt-2',
            compact && 'min-h-8 line-clamp-2'
          )}>{subtitle}</p>}
        </div>
        <div className={cn(
          'shrink-0 bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] rounded-xl text-[var(--text-secondary)]',
          compact ? 'p-2' : 'p-2.5'
        )}>
          {icon}
        </div>
      </div>
    </div>
  );
};
