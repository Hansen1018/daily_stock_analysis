import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, Globe2 } from 'lucide-react';
import { useUiLanguage } from '../../contexts/UiLanguageContext';
import { cn } from '../../utils/cn';
import {
  MARKET_REVIEW_REGION_ORDER,
  type MarketReviewRegion,
} from '../../utils/marketReviewRegion';
import {
  formatMarketReviewRegions,
  MarketReviewRegionMenu,
  toggleMarketReviewRegion,
  type MarketReviewRegionLabels,
} from './marketReviewRegionSelectorParts';

type MarketReviewRegionSelectorProps = {
  value?: readonly MarketReviewRegion[];
  disabled?: boolean;
  onChange: (value: MarketReviewRegion[] | undefined) => void;
};

export const MarketReviewRegionSelector: React.FC<MarketReviewRegionSelectorProps> = ({
  value,
  disabled = false,
  onChange,
}) => {
  const { t } = useUiLanguage();
  const [open, setOpen] = useState(false);
  const menuOpen = open && !disabled;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const defaultButtonRef = useRef<HTMLButtonElement | null>(null);

  const displayedRegions = value ?? [];

  const regionLabels: MarketReviewRegionLabels = {
    cn: t('home.marketRegionCn'),
    hk: t('home.marketRegionHk'),
    us: t('home.marketRegionUs'),
    jp: t('home.marketRegionJp'),
    kr: t('home.marketRegionKr'),
    tw: t('home.marketRegionTw'),
    au: t('home.marketRegionAu'),
  };

  const triggerLabel = value === undefined
    ? t('home.marketRegionServerDefault')
    : formatMarketReviewRegions(displayedRegions, regionLabels);

  const close = useCallback((restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    if (!menuOpen) {
      return undefined;
    }

    const focusTimer = window.setTimeout(() => defaultButtonRef.current?.focus(), 0);
    const handlePointerDown = (event: MouseEvent) => {
      if (event.target instanceof Node && containerRef.current?.contains(event.target)) {
        return;
      }
      close();
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [close, menuOpen]);

  useEffect(() => {
    if (!disabled) {
      return undefined;
    }
    const closeTimer = window.setTimeout(() => setOpen(false), 0);
    return () => window.clearTimeout(closeTimer);
  }, [disabled]);

  const toggleRegion = (region: MarketReviewRegion) => {
    if (disabled) {
      return;
    }
    const next = toggleMarketReviewRegion(displayedRegions, region);
    if (next) {
      onChange(next);
    }
  };

  return (
    <div ref={containerRef} className="relative min-w-0 flex-1 basis-full sm:basis-auto">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={menuOpen}
        aria-controls={menuOpen ? 'market-review-region-menu' : undefined}
        aria-label={`${t('home.marketRegionSelector')} ${triggerLabel}`}
        onClick={() => setOpen((current) => !current)}
        className={cn(
          'flex h-10 w-full min-w-0 items-center gap-2 rounded-xl border border-subtle bg-surface/60 px-3 text-left text-xs text-secondary-text transition-colors',
          'hover:border-subtle-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none sm:w-auto sm:max-w-64',
          'disabled:cursor-not-allowed disabled:opacity-50',
        )}
      >
        <Globe2 className="h-4 w-4 flex-shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">{triggerLabel}</span>
        <ChevronDown
          className={cn('h-3.5 w-3.5 flex-shrink-0 transition-transform', menuOpen && 'rotate-180')}
          aria-hidden="true"
        />
      </button>

      {menuOpen ? (
        <MarketReviewRegionMenu
          value={value}
          displayedRegions={displayedRegions}
          disabled={disabled}
          regionLabels={regionLabels}
          defaultButtonRef={defaultButtonRef}
          onSelectDefault={() => onChange(undefined)}
          onSelectAll={() => onChange([...MARKET_REVIEW_REGION_ORDER])}
          onToggleRegion={toggleRegion}
          onClose={close}
        />
      ) : null}
    </div>
  );
};
