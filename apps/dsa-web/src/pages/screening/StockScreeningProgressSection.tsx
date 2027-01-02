import type React from 'react';
import type { ScreeningCandidate, ScreeningScreenResponse } from '../../api/screening';
import { InlineAlert } from '../../components/common';
import type { UiLanguage } from '../../i18n/uiText';
import { screeningText } from '../../locales/screening';
import { ScreenAlertMessage } from './screeningPageComponents';
import { formatHistoryMarketLabel, formatNumber, formatPercent } from './screeningPageUtils';
import type { ScreeningPageCopy } from './screeningPageUtils';
import { CheckCircle2, CircleAlert } from 'lucide-react';

export interface StockScreeningProgressSectionProps {
  activeResultMarket: string;
  activeTaskId: string | null;
  alertMessages: string[];
  candidates: ScreeningCandidate[];
  copy: ScreeningPageCopy;
  displayedStrategy: string;
  language: UiLanguage;
  llmFailed: boolean;
  loading: boolean;
  screenMeta: ScreeningScreenResponse | null;
  taskMessage: string;
  taskProgress: number;
}

export const StockScreeningProgressSection: React.FC<StockScreeningProgressSectionProps> = ({
  activeResultMarket,
  activeTaskId,
  alertMessages,
  candidates,
  copy,
  displayedStrategy,
  language,
  llmFailed,
  loading,
  screenMeta,
  taskMessage,
  taskProgress,
}) => (
  <>
  {loading || screenMeta ? (
    <section className="rounded-2xl border border-border bg-card/95 p-4 shadow-soft-card">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-3">
          <span className={`grid h-7 w-7 place-items-center rounded-full ${loading ? 'text-cyan' : 'text-success'}`}>
            {loading ? <CircleAlert className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" />}
          </span>
          <div>
            <h2 className="text-sm font-semibold text-foreground">{loading ? copy.running : copy.completed}</h2>
            <p className="mt-1 text-xs text-secondary-text">
              {loading
                ? `${taskMessage || copy.executing} · ${taskProgress}%`
                : `${screenMeta?.snapshotMeta?.strategyFallback ? copy.usLiquidStrategy : displayedStrategy} · ${formatHistoryMarketLabel(language, activeResultMarket)}`}
            </p>
          </div>
        </div>
      </div>

      {!loading && screenMeta?.snapshotMeta?.asOf ? (
        <div className="mt-3 rounded-lg bg-primary/5 px-3 py-2 text-sm font-medium tabular-nums text-foreground">
          {screeningText(language, 'usSnapshotSummary', {
            source:
              screenMeta.snapshotMeta.universeSource === 'yahoo_sectors'
                ? copy.usSectorPool
                : screenMeta.snapshotMeta.universeSource === 'env'
                  ? copy.usUniverseEnv
                  : screenMeta.snapshotMeta.universeSource === 'sp500'
                    ? copy.usUniverseSp500
                    : copy.usUniverseDefault,
            received: screenMeta.snapshotMeta.receivedCount ?? screenMeta.snapshotCount ?? '-',
            requested: screenMeta.snapshotMeta.requestedCount ?? '-',
            asOf: screenMeta.snapshotMeta.asOf,
          })}
          {screenMeta.snapshotMeta.stale && screenMeta.snapshotMeta.staleAgeHours != null
            ? ` · ${screeningText(language, 'usCacheNotice', { hours: formatNumber(screenMeta.snapshotMeta.staleAgeHours, 1) })}`
            : ''}
          {screenMeta.snapshotMeta.strategyFallback ? (
            <p className="mt-1 text-xs text-secondary-text">{copy.usStrategyFallback}</p>
          ) : null}
        </div>
      ) : null}
      <details className="mt-3 border-t border-border/70 pt-3 text-xs text-secondary-text">
        <summary className="w-fit cursor-pointer font-medium text-secondary-text">{copy.runDetails}</summary>
        <div className="mt-2 grid gap-1">
          <span>{copy.taskLabel}{activeTaskId ? activeTaskId.slice(0, 12) : '-'}</span>
          <span>{language === 'en' ? 'Run ID: ' : 'Run ID：'}{screenMeta?.runId || '-'}</span>
          <span>
            {copy.snapshot} {screenMeta?.snapshotCount ?? '-'} {copy.filteredLabel} {screenMeta?.afterFilterCount ?? '-'} {copy.candidatesLabel} {screenMeta?.candidateCount ?? candidates.length}
          </span>
          <span>
            {copy.rankingLabel}{screenMeta?.llmRanked ? copy.reranking : screenMeta ? copy.deterministicFactors : '-'}
            {screenMeta?.llmModelUsed ? ` · ${screenMeta.llmModelUsed}` : ''}
            {screenMeta?.llmCoverage != null ? screeningText(language, 'coverage', { percent: formatPercent(screenMeta.llmCoverage) }) : ''}
          </span>
          {screenMeta?.resultVariantPoolSize ? (
            <span>
              {copy.variantPool} {screenMeta.resultVariantPoolSize} ·{' '}
              {screenMeta.resultVariantApplied
                ? screeningText(language, 'rotatedSlots', { count: screenMeta.resultVariantRotatedSlots ?? 0 })
                : copy.baselineRetained}
            </span>
          ) : null}
          <span>
            {copy.enrichmentLabel}{screenMeta?.dsaEnrichment?.enrichedCount ?? '-'} / {screenMeta?.dsaEnrichment?.requestedCount ?? '-'}
          </span>
        </div>
      </details>
    </section>
  ) : null}

  {screenMeta && alertMessages.length > 0 ? (
    <InlineAlert
      variant={llmFailed ? 'warning' : 'info'}
      title={llmFailed ? copy.usingFactors : copy.screeningNotice}
      message={<ScreenAlertMessage messages={alertMessages} />}
    />
  ) : null}
  </>
);
