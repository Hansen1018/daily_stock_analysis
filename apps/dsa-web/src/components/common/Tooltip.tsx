import type React from 'react';
import { useState } from 'react';
import { cn } from '../../utils/cn';
import {
  Tooltip as UiTooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../ui/tooltip';

interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactNode;
  side?: 'top' | 'bottom';
  focusable?: boolean;
  className?: string;
  contentClassName?: string;
}

const TOOLTIP_CONTENT_CLASS =
  'pointer-events-none z-[120] w-max max-w-[min(18rem,calc(100vw-1rem))] whitespace-normal break-words rounded-xl border border-border/70 bg-elevated/95 px-3 py-1.5 text-xs leading-5 text-foreground shadow-[0_16px_40px_rgba(3,8,20,0.18)] backdrop-blur-xl';

export const Tooltip: React.FC<TooltipProps> = ({
  content,
  children,
  side = 'top',
  focusable = false,
  className = '',
  contentClassName = '',
}) => {
  const [open, setOpen] = useState(false);

  if (!content) {
    return <>{children}</>;
  }

  return (
    <TooltipProvider delayDuration={0}>
      <UiTooltip open={open} onOpenChange={setOpen}>
        <TooltipTrigger asChild>
          <span
            className={cn('inline-flex', className)}
            onMouseEnter={() => setOpen(true)}
            onMouseLeave={() => setOpen(false)}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                setOpen(false);
              }
            }}
            tabIndex={focusable ? 0 : undefined}
          >
            {children}
          </span>
        </TooltipTrigger>
        <TooltipContent side={side} className={cn(TOOLTIP_CONTENT_CLASS, contentClassName)}>
          {content}
        </TooltipContent>
      </UiTooltip>
    </TooltipProvider>
  );
};
