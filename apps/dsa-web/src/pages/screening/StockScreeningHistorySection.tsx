import type React from 'react';
import type { ScreeningRunSummary, ScreeningStrategy } from '../../api/screening';
import type { UiLanguage } from '../../i18n/uiText';
import { screeningText } from '../../locales/screening';
import { formatHistoryMarketLabel, formatHistoryStrategyName, formatRunCreatedAt } from './screeningPageUtils';
import type { ScreeningPageCopy } from './screeningPageUtils';
import { Clock3 } from 'lucide-react';

export interface StockScreeningHistorySectionProps {
  copy: ScreeningPageCopy;
  handleHistoryRunSelect: (runId: string) => Promise<void>;
  historyError: string;
  historyLoading: boolean;
  historyRuns: ScreeningRunSummary[];
  language: UiLanguage;
  loadHistory: () => Promise<void>;
  strategies: ScreeningStrategy[];
}

export const StockScreeningHistorySection: React.FC<StockScreeningHistorySectionProps> = ({
  copy,
  handleHistoryRunSelect,
  historyError,
  historyLoading,
  historyRuns,
  language,
  loadHistory,
  strategies,
}) => (
  <section className="rounded-2xl border border-border/80 bg-card/95 p-4 shadow-soft-card">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Clock3 className="h-4 w-4 text-cyan" />
        {copy.history}
      </div>
      <button
        type="button"
        className="text-xs font-medium text-cyan transition-colors hover:text-foreground"
        onClick={() => void loadHistory()}
        disabled={historyLoading}
      >
        {historyLoading ? copy.loading : copy.refresh}
      </button>
    </div>
    {historyError ? (
      <p className="mb-3 text-xs text-danger">{historyError}</p>
    ) : null}
    {historyRuns.length === 0 ? (
      <p className="py-3 text-center text-xs text-secondary-text">
        {historyLoading ? copy.loadingHistory : copy.emptyHistory}
      </p>
    ) : (
      <div className="divide-y divide-border/70">
        {historyRuns.map((run) => (
          <button
            key={run.runId}
            type="button"
            className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-hover/50"
            onClick={() => void handleHistoryRunSelect(run.runId)}
          >
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-foreground">
                {formatHistoryStrategyName(language, run.strategy, strategies)}
                <span className="ml-2 text-xs font-normal text-secondary-text">
                  {formatHistoryMarketLabel(language, run.market)}
                </span>
              </span>
              <span className="mt-0.5 block text-xs text-secondary-text">
                {screeningText(language, 'returnedCount', { count: run.candidateCount ?? 0 })}{run.snapshotCount != null ? screeningText(language, 'snapshotCount', { count: run.snapshotCount }) : ''}
                {run.llmRanked ? copy.rerankingSuffix : ''}
              </span>
            </span>
            <span className="shrink-0 text-xs text-secondary-text">
              {formatRunCreatedAt(language, run.createdAt)}
            </span>
          </button>
        ))}
      </div>
    )}
  </section>
);
