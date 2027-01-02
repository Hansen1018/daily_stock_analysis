import type React from 'react';
import { cn } from '../../utils/cn';
import { ScrollArea as ShadcnScrollArea } from '../ui/scroll-area';

interface ScrollAreaProps {
  children: React.ReactNode;
  className?: string;
  viewportClassName?: string;
  testId?: string;
  viewportRef?: React.Ref<HTMLDivElement>;
  onScroll?: React.UIEventHandler<HTMLDivElement>;
}

export const ScrollArea: React.FC<ScrollAreaProps> = ({
  children,
  className,
  viewportClassName,
  testId,
  viewportRef,
  onScroll,
}) => {
  return (
    <ShadcnScrollArea
      className={cn('min-h-0 flex-1 overflow-hidden', className)}
      viewportClassName={cn('h-full overflow-y-auto custom-scrollbar', viewportClassName)}
      viewportProps={{ ref: viewportRef, 'data-testid': testId, onScroll }}
    >
      {children}
    </ShadcnScrollArea>
  );
};
