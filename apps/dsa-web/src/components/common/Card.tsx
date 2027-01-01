import type React from 'react';
import { cn } from '../../utils/cn';
import { Card as ShadcnCard } from '../ui/card';

interface CardProps {
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  variant?: 'default' | 'bordered' | 'gradient';
  hoverable?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

/**
 * Compatibility wrapper around the shadcn Card primitive.
 * Legacy variant names are accepted but share the same shadcn card surface.
 */
export const Card: React.FC<CardProps> = ({
  title,
  subtitle,
  children,
  className = '',
  style,
  variant = 'default',
  hoverable = false,
  padding = 'md',
}) => {
  const paddingStyles = {
    none: '',
    sm: 'p-4',
    md: 'p-5',
    lg: 'p-6',
  };

  const hoverStyles = hoverable ? 'terminal-card-hover cursor-pointer' : '';

  return (
    <ShadcnCard
      style={style}
      data-variant={variant}
      className={cn('terminal-card block gap-0 rounded-2xl', paddingStyles[padding], hoverStyles, className)}
    >
      {(title || subtitle) && (
        <div className="mb-3">
          {subtitle ? <span className="label-uppercase">{subtitle}</span> : null}
          {title ? <h2 className="mt-1 text-lg font-semibold text-foreground">{title}</h2> : null}
        </div>
      )}
      {children}
    </ShadcnCard>
  );
};
