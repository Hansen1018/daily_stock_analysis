import type React from 'react';
import type { ScreeningStrategy } from '../../api/screening';
import { Button, Select } from '../../components/common';
import { StrategyFactorBlueprint } from '../../components/screening/ScreeningQuantExplorer';
import type { UiLanguage } from '../../i18n/uiText';
import { CUSTOM_STRATEGY_OPTION_VALUE, formatHistoryMarketLabel } from './screeningPageUtils';
import type { ScreeningPageCopy } from './screeningPageUtils';
import { Play, SlidersHorizontal } from 'lucide-react';

export interface StockScreeningFormSectionProps {
  availableMarkets: string[];
  copy: ScreeningPageCopy;
  handleMarketChange: (nextMarket: string) => void;
  handleMaxResultsChange: (nextMaxResults: number) => void;
  handleStrategyChange: (nextStrategy: string) => void;
  handleSubmit: () => Promise<void>;
  isScreeningEnabled: boolean;
  knownIncompatibleStrategy: boolean;
  language: UiLanguage;
  loading: boolean;
  loadingStrategies: boolean;
  market: string;
  maxResults: number;
  selectedStrategy: ScreeningStrategy | undefined;
  selectedStrategyTag: string;
  strategy: string;
  strategyLoadError: string;
  visibleStrategies: ScreeningStrategy[];
}

export const StockScreeningFormSection: React.FC<StockScreeningFormSectionProps> = ({
  availableMarkets,
  copy,
  handleMarketChange,
  handleMaxResultsChange,
  handleStrategyChange,
  handleSubmit,
  isScreeningEnabled,
  knownIncompatibleStrategy,
  language,
  loading,
  loadingStrategies,
  market,
  maxResults,
  selectedStrategy,
  selectedStrategyTag,
  strategy,
  strategyLoadError,
  visibleStrategies,
}) => (
  <section className="rounded-2xl border border-cyan/35 bg-card/95 p-4 shadow-soft-card">
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <SlidersHorizontal className="h-4 w-4 text-cyan" />
        {copy.run}
      </div>
      <span className="rounded-full border border-cyan/30 bg-cyan/10 px-3 py-1 text-xs font-semibold text-cyan">
        {selectedStrategyTag}
      </span>
    </div>

    <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr_180px_auto] lg:items-end">
      <label className="space-y-2 text-xs font-medium text-secondary-text">
        {copy.market}<select
          className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground outline-none transition-colors focus:border-cyan"
          value={market}
          disabled={loading}
          onChange={(event) => handleMarketChange(event.target.value)}
        >
          {availableMarkets.map((id) => (
            <option key={id} value={id}>
              {formatHistoryMarketLabel(language, id)}
            </option>
          ))}
        </select>
      </label>

      <div className="space-y-2 text-xs font-medium text-secondary-text">
        <label htmlFor="screening-strategy">{copy.strategy}</label>
        <Select
          id="screening-strategy"
          value={selectedStrategy ? strategy : CUSTOM_STRATEGY_OPTION_VALUE}
          disabled={loading || loadingStrategies}
          placeholder=""
          options={[
            ...visibleStrategies.map((item) => ({
              value: item.id,
              label: item.name || item.title || item.id,
            })),
            { value: CUSTOM_STRATEGY_OPTION_VALUE, label: copy.customStrategyOption },
          ]}
          onChange={(value) =>
            handleStrategyChange(
              value === CUSTOM_STRATEGY_OPTION_VALUE ? '' : value,
            )
          }
        />
      </div>

      {!selectedStrategy && !loadingStrategies ? (
        <label className="space-y-2 text-xs font-medium text-secondary-text lg:col-start-2">
          {copy.customStrategyId}<input
            aria-label={copy.customStrategyId}
            className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground outline-none transition-colors focus:border-cyan"
            value={strategy}
            disabled={loading}
            placeholder={copy.strategyPlaceholder}
            onChange={(event) => handleStrategyChange(event.target.value)}
          />
        </label>
      ) : null}

      <label className="space-y-2 text-xs font-medium text-secondary-text">
        {copy.resultLimit}<input
          className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground outline-none transition-colors focus:border-cyan"
          type="number"
          min={1}
          max={100}
          value={maxResults}
          disabled={loading}
          onChange={(event) => handleMaxResultsChange(Number(event.target.value))}
        />
      </label>

      <Button
        className="h-11 min-w-40"
        isLoading={loading}
        loadingText={copy.screening}
        disabled={!isScreeningEnabled || loading || loadingStrategies || !strategy.trim() || knownIncompatibleStrategy}
        onClick={() => void handleSubmit()}
      >
        <Play className="h-4 w-4" />
        {copy.run}
      </Button>
    </div>

    <div className="mt-3 space-y-1 rounded-xl border border-border/75 bg-surface/55 px-3 py-2 text-xs leading-5 text-secondary-text">
      <p>
        {strategyLoadError
          ? strategyLoadError
          : knownIncompatibleStrategy
            ? copy.incompatibleStrategyHint
            : selectedStrategy?.description || copy.strategyHint}
      </p>
      {market === 'us' ? (
        <p className="text-[11px] text-secondary-text/90">{copy.usDataNotice}</p>
      ) : null}
    </div>
    {selectedStrategy ? (
      <StrategyFactorBlueprint strategy={selectedStrategy} language={language} />
    ) : null}
  </section>
);
