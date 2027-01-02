import type { ParsedApiError } from '../../api/error';
import { Card, EmptyState } from '../../components/common';
import { DecisionSignalTimeline } from '../../components/decision-signals/DecisionSignalTimeline';
import type { UiTextKey, UiTextParams } from '../../i18n/uiText';
import type { DecisionSignalItem } from '../../types/decisionSignals';
import { getDecisionSignalMarketLabel } from '../../utils/decisionSignalLabels';
import { MARKET_OPTIONS, REASSESS_PROFILES } from './decisionSignalsPageUtils';
import type { SelectedSignal, StockContext, TimelineFilters, TimelineMarketSource, TimelineRange, TimelineStatusFilter } from './decisionSignalsPageUtils';
import { Activity, Search } from 'lucide-react';
import type React from 'react';

export interface DecisionSignalsTimelineCardProps {
  activeStockContext: StockContext | null;
  handleTimelineSearch: (event: React.FormEvent) => void;
  selected: SelectedSignal | null;
  setSelected: React.Dispatch<React.SetStateAction<SelectedSignal | null>>;
  setTimelineFilters: React.Dispatch<React.SetStateAction<TimelineFilters>>;
  t: (key: UiTextKey, params?: UiTextParams) => string;
  timelineError: ParsedApiError | null;
  timelineFilters: TimelineFilters;
  timelineItems: DecisionSignalItem[];
  timelineLoading: boolean;
  timelineMarketSourceRef: React.RefObject<TimelineMarketSource>;
  timelineSearched: boolean;
  timelineTruncated: boolean;
}

export const DecisionSignalsTimelineCard: React.FC<DecisionSignalsTimelineCardProps> = ({
  activeStockContext,
  handleTimelineSearch,
  selected,
  setSelected,
  setTimelineFilters,
  t,
  timelineError,
  timelineFilters,
  timelineItems,
  timelineLoading,
  timelineMarketSourceRef,
  timelineSearched,
  timelineTruncated,
}) => (
    <Card title={t('decisionSignals.timelineTitle')} subtitle={t('decisionSignals.timelineDescription')} padding="md">
      <form className="grid gap-3 md:grid-cols-5" onSubmit={handleTimelineSearch}>
        <select
          className="input-surface input-focus-glow h-11 rounded-xl border bg-transparent px-3 text-sm"
          value={timelineFilters.market}
          onChange={(event) => {
            const market = event.target.value as TimelineFilters['market'];
            timelineMarketSourceRef.current = market ? 'user' : null;
            setTimelineFilters((current) => ({ ...current, market }));
          }}
          aria-label={t('decisionSignals.timelineMarket')}
        >
          <option value="">{t('decisionSignals.allMarkets')}</option>
          {MARKET_OPTIONS.map((market) => (
            <option key={market} value={market}>{getDecisionSignalMarketLabel(market, t)}</option>
          ))}
        </select>
        <select
          className="input-surface input-focus-glow h-11 rounded-xl border bg-transparent px-3 text-sm"
          value={timelineFilters.range}
          onChange={(event) => setTimelineFilters((current) => ({ ...current, range: event.target.value as TimelineRange }))}
          aria-label={t('decisionSignals.timelineRange')}
        >
          <option value="30d">{t('decisionSignals.timelineRange.30d')}</option>
          <option value="90d">{t('decisionSignals.timelineRange.90d')}</option>
          <option value="180d">{t('decisionSignals.timelineRange.180d')}</option>
        </select>
        <select
          className="input-surface input-focus-glow h-11 rounded-xl border bg-transparent px-3 text-sm"
          value={timelineFilters.status}
          onChange={(event) => setTimelineFilters((current) => ({ ...current, status: event.target.value as TimelineStatusFilter }))}
          aria-label={t('decisionSignals.timelineStatus')}
        >
          <option value="all">{t('decisionSignals.timelineStatus.all')}</option>
          <option value="active">{t('decisionSignals.timelineStatus.active')}</option>
        </select>
        <select
          className="input-surface input-focus-glow h-11 rounded-xl border bg-transparent px-3 text-sm"
          value={timelineFilters.decisionProfile}
          onChange={(event) => setTimelineFilters((current) => ({
            ...current,
            decisionProfile: event.target.value as TimelineFilters['decisionProfile'],
          }))}
          aria-label={t('decisionSignals.timelineProfile')}
        >
          <option value="">{t('decisionSignals.allProfiles')}</option>
          {REASSESS_PROFILES.map((profile) => (
            <option key={profile} value={profile}>
              {t(`decisionSignals.profile.${profile}` as UiTextKey)}
            </option>
          ))}
          <option value="unknown">{t('decisionSignals.profile.unknown')}</option>
        </select>
        <button
          type="submit"
          className="btn-secondary inline-flex h-11 items-center justify-center gap-2"
          disabled={timelineLoading || !activeStockContext?.code}
        >
          <Search className="h-4 w-4" />
          {t('decisionSignals.timelineSearch')}
        </button>
      </form>
      <div className="mt-4">
        {!timelineSearched ? (
          <EmptyState
            className="border-none bg-transparent py-6 shadow-none"
            title={activeStockContext ? t('decisionSignals.timelineGuideTitle') : t('decisionSignals.stockContextGuideTitle')}
            description={activeStockContext ? t('decisionSignals.timelineGuideDescription') : t('decisionSignals.stockContextGuideDescription')}
            icon={<Activity className="h-6 w-6" />}
          />
        ) : (
          <DecisionSignalTimeline
            items={timelineItems}
            selectedId={selected?.item.id ?? null}
            loading={timelineLoading}
            error={timelineError?.message ?? null}
            truncated={timelineTruncated}
            onSelect={(selectedItem) => setSelected({ source: 'timeline', item: selectedItem })}
          />
        )}
      </div>
    </Card>
);
