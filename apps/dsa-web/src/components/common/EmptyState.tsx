import type React from 'react';
import { cn } from '../../utils/cn';

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  framed?: boolean;
  titleClassName?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  icon,
  action,
  className = '',
  framed = true,
  titleClassName = '',
}) => {
  return (
    <div
      data-slot="empty-state"
      className={cn(
        framed
          ? 'rounded-2xl border border-dashed border-border/60 bg-card/50 px-6 py-10 text-center shadow-soft-card'
          : 'w-full text-center',
        className,
      )}
    >
      {icon ? <div className="mb-4 flex justify-center text-cyan">{icon}</div> : null}
      <h2 className={cn('text-base font-semibold text-foreground', titleClassName)}>{title}</h2>
      {description ? <p className="mx-auto mt-2 max-w-md text-sm text-secondary-text">{description}</p> : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
};
