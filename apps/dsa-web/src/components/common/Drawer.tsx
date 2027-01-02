import type React from 'react';
import { XIcon } from 'lucide-react';
import { useUiLanguage } from '../../contexts/UiLanguageContext';
import { cn } from '../../utils/cn';
import { Sheet, SheetClose, SheetContent, SheetTitle } from '../ui/sheet';

interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  width?: string;
  zIndex?: number;
  side?: 'left' | 'right';
  backdropClassName?: string;
}

/**
 * Side drawer component backed by the shadcn Sheet primitive.
 */
export const Drawer: React.FC<DrawerProps> = ({
  isOpen,
  onClose,
  title,
  children,
  width = 'max-w-2xl',
  zIndex = 50,
  side = 'right',
  backdropClassName,
}) => {
  const { t } = useUiLanguage();

  if (!isOpen) return null;

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <SheetContent
        side={side}
        showCloseButton={false}
        aria-modal="true"
        aria-describedby={undefined}
        style={{ zIndex }}
        overlayStyle={{ zIndex }}
        overlayClassName={cn('bg-background/80 backdrop-blur-sm', backdropClassName)}
        className={cn(
          'w-full gap-0 overflow-hidden bg-card text-foreground',
          'data-[side=left]:w-full data-[side=right]:w-full',
          width,
          side === 'left' ? 'border-border/70 shadow-2xl' : 'border-border/80',
        )}
      >
        <div className="flex items-center justify-between border-b border-border/60 px-6 py-4">
          {title ? (
            <div>
              <span className="label-uppercase">DETAIL VIEW</span>
              <SheetTitle className="mt-1 text-lg font-semibold text-foreground">{title}</SheetTitle>
            </div>
          ) : (
            <div />
          )}
          <SheetClose asChild>
            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border/70 bg-card/80 text-secondary-text transition-colors hover:bg-hover hover:text-foreground"
              aria-label={t('common.closeDrawer')}
            >
              <XIcon className="h-5 w-5" aria-hidden="true" />
            </button>
          </SheetClose>
        </div>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
      </SheetContent>
    </Sheet>
  );
};
