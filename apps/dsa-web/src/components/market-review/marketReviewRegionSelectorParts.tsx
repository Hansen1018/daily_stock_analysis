/* eslint-disable react-refresh/only-export-components -- shared helper module is co-located with its rendering components */
import type React from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { useUiLanguage } from '../../contexts/UiLanguageContext';
import { cn } from '../../utils/cn';
import { MARKET_REVIEW_REGION_ORDER, type MarketReviewRegion } from '../../utils/marketReviewRegion';

export type MarketReviewRegionLabels = Record<MarketReviewRegion, string>;

export function formatMarketReviewRegions(
  regions: readonly MarketReviewRegion[],
  regionLabels: MarketReviewRegionLabels,
): string {
  return regions.map((region) => regionLabels[region]).join(' + ');
}

export function toggleMarketReviewRegion(
  regions: readonly MarketReviewRegion[],
  region: MarketReviewRegion,
): MarketReviewRegion[] | null {
  const next = new Set<MarketReviewRegion>(regions);
  if (next.has(region)) {
    if (next.size === 1) {
      return null;
    }
    next.delete(region);
  } else {
    next.add(region);
  }
  return MARKET_REVIEW_REGION_ORDER.filter((item) => next.has(item));
}

interface MarketReviewRegionMenuProps {
  value?: readonly MarketReviewRegion[];
  displayedRegions: readonly MarketReviewRegion[];
  disabled: boolean;
  regionLabels: MarketReviewRegionLabels;
  defaultButtonRef: React.RefObject<HTMLButtonElement | null>;
  onSelectDefault: () => void;
  onSelectAll: () => void;
  onToggleRegion: (region: MarketReviewRegion) => void;
  onClose: (restoreFocus?: boolean) => void;
}

export const MarketReviewRegionMenu: React.FC<MarketReviewRegionMenuProps> = ({
  value,
  displayedRegions,
  disabled,
  regionLabels,
  defaultButtonRef,
  onSelectDefault,
  onSelectAll,
  onToggleRegion,
  onClose,
}) => {
  const { t } = useUiLanguage();

  return (
    <div
      id="market-review-region-menu"
      role="dialog"
      aria-label={t('home.marketRegionSelector')}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          onClose(true);
        }
      }}
      className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-subtle bg-surface/95 p-2 shadow-2xl shadow-black/25 backdrop-blur-xl"
    >
      <div className="border-b border-subtle px-2.5 py-2">
        <p className="text-sm font-semibold text-foreground">{t('home.marketRegionTitle')}</p>
        <p className="mt-1 text-xs leading-5 text-muted-text">{t('home.marketRegionDescription')}</p>
      </div>

      <div className="space-y-1 py-2">
        <button
          ref={defaultButtonRef}
          type="button"
          disabled={disabled}
          aria-pressed={value === undefined}
          onClick={onSelectDefault}
          className={cn(
            'flex min-h-10 w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm transition-colors focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none',
            value === undefined ? 'bg-primary/12 text-primary' : 'text-secondary-text hover:bg-surface-hover hover:text-foreground',
          )}
        >
          <RotateCcw className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{t('home.marketRegionServerDefault')}</span>
            <span className="mt-0.5 block truncate text-xs text-muted-text">
              {t('home.marketRegionDefaultUnavailable')}
            </span>
          </span>
          <Check className={cn('h-4 w-4', value === undefined ? 'opacity-100' : 'opacity-0')} aria-hidden="true" />
        </button>

        <button
          type="button"
          disabled={disabled}
          aria-pressed={value !== undefined && displayedRegions.length === MARKET_REVIEW_REGION_ORDER.length}
          onClick={onSelectAll}
          className="flex min-h-10 w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm text-secondary-text transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none"
        >
          <span className="flex h-4 w-4 items-center justify-center rounded border border-primary/60 bg-primary/10">
            <Check
              className={cn('h-3 w-3 text-primary', displayedRegions.length === MARKET_REVIEW_REGION_ORDER.length ? 'opacity-100' : 'opacity-0')}
              aria-hidden="true"
            />
          </span>
          <span className="font-medium">{t('home.marketRegionAll')}</span>
        </button>

        <div className="grid grid-cols-1 gap-1 pt-1 sm:grid-cols-2">
          {MARKET_REVIEW_REGION_ORDER.map((region) => {
            const checked = displayedRegions.includes(region);
            return (
              <label
                key={region}
                className="flex min-h-10 cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 text-sm text-secondary-text transition-colors hover:bg-surface-hover hover:text-foreground"
              >
                <input
                  type="checkbox"
                  disabled={disabled}
                  checked={checked}
                  onChange={() => onToggleRegion(region)}
                  className="h-4 w-4 rounded border-border accent-primary"
                />
                <span>{regionLabels[region]}</span>
                <span className="ml-auto text-[11px] uppercase text-muted-text">{region}</span>
              </label>
            );
          })}
        </div>
      </div>

      <p className="px-2.5 pb-1 text-[11px] leading-4 text-muted-text">
        {t('home.marketRegionOneTimeHint')}
      </p>
    </div>
  );
};
