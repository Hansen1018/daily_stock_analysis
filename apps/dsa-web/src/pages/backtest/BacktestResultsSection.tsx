import type { ParsedApiError } from '../../api/error';
import { BacktestQuantInsights } from '../../components/backtest/BacktestQuantInsights';
import { ApiErrorAlert, EmptyState, Pagination, Tooltip } from '../../components/common';
import { formatUiText } from '../../i18n/uiText';
import type { UiLanguage } from '../../i18n/uiText';
import type { BacktestQuantText } from '../../locales/backtestQuantText';
import { BACKTEST_DIRECTION_EXPECTED_LABELS } from '../../locales/featureText';
import type { BacktestPhaseFilter, BacktestResultItem, PerformanceMetrics } from '../../types/backtest';
import { getDecisionActionLabel } from '../../utils/decisionAction';
import type { DecisionActionLabelMap } from '../../utils/decisionAction';
import { actualMovementBadge, boolIcon, outcomeBadge, statusBadge } from './backtestPageComponents';
import { BACKTEST_COMPACT_INPUT_CLASS, buildWorkspaceReportHref, fmtPrice, fmtSignedPct, labelFromMap, pct, phaseLabel } from './backtestPageUtils';
import type { AppliedBacktestFilters, BacktestText } from './backtestPageUtils';
import { ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';
import type React from 'react';
import { Fragment } from 'react';

export interface BacktestResultsSectionProps {
  actionLabels: DecisionActionLabelMap;
  appliedFilters: AppliedBacktestFilters;
  currentPage: number;
  effectiveWindowDays: number | undefined;
  expandedIds: Record<number, boolean>;
  filteredSortedResults: BacktestResultItem[];
  handlePageChange: (page: number) => void;
  isLoadingPerf: boolean;
  isLoadingResults: boolean;
  isNextDayValidation: boolean;
  language: UiLanguage;
  outcomeCounts: { all: number; win: number; loss: number; neutral: number; };
  outcomeFilter: "all" | "win" | "loss" | "neutral";
  overallPerf: PerformanceMetrics | null;
  pageError: ParsedApiError | null;
  phaseFilterOptions: { value: BacktestPhaseFilter; label: string; }[];
  qt: BacktestQuantText;
  results: BacktestResultItem[];
  setOutcomeFilter: React.Dispatch<React.SetStateAction<"all" | "win" | "loss" | "neutral">>;
  setSortBy: React.Dispatch<React.SetStateAction<"default" | "sim_desc" | "sim_asc" | "stock_desc">>;
  showNextDayActualColumns: boolean;
  sortBy: "default" | "sim_desc" | "sim_asc" | "stock_desc";
  stockPerf: PerformanceMetrics | null;
  text: BacktestText;
  toggleRowExpand: (historyId: number) => void;
  totalPages: number;
  totalResults: number;
}

export const BacktestResultsSection: React.FC<BacktestResultsSectionProps> = ({
  actionLabels,
  appliedFilters,
  currentPage,
  effectiveWindowDays,
  expandedIds,
  filteredSortedResults,
  handlePageChange,
  isLoadingPerf,
  isLoadingResults,
  isNextDayValidation,
  language,
  outcomeCounts,
  outcomeFilter,
  overallPerf,
  pageError,
  phaseFilterOptions,
  qt,
  results,
  setOutcomeFilter,
  setSortBy,
  showNextDayActualColumns,
  sortBy,
  stockPerf,
  text,
  toggleRowExpand,
  totalPages,
  totalResults,
}) => (
    <section className="min-h-0 flex-1 overflow-y-auto">
      {pageError ? (
        <ApiErrorAlert error={pageError} className="mb-3" />
      ) : null}
      {!isLoadingPerf && (overallPerf || stockPerf) ? (
        <BacktestQuantInsights
          overallPerf={overallPerf}
          stockPerf={stockPerf}
          language={language}
        />
      ) : null}
      {isLoadingResults ? (
        <div className="flex flex-col items-center justify-center h-64">
          <div className="backtest-spinner md" />
          <p className="mt-3 text-secondary-text text-sm">{text.loadingResults}</p>
        </div>
      ) : results.length === 0 ? (
        <EmptyState
          title={text.noResultsTitle}
          description={text.noResultsDescription}
          className="backtest-empty-state border-dashed"
          icon={(
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
          )}
        />
      ) : (
        <div className="animate-fade-in">
          <div className="backtest-table-toolbar">
            <div className="backtest-table-toolbar-meta">
              <span className="label-uppercase">{isNextDayValidation ? text.nextDayValidation : text.resultSet}</span>
              <span className="text-xs text-secondary-text">
                {appliedFilters.code ? formatUiText(text.filteredStock, { code: appliedFilters.code }) : text.allStocks}
                {effectiveWindowDays ? ` · ${formatUiText(text.dayWindow, { days: effectiveWindowDays })}` : ''}
                {appliedFilters.phase !== 'all' ? ` · ${phaseFilterOptions.find((item) => item.value === appliedFilters.phase)?.label ?? appliedFilters.phase}` : ''}
                {appliedFilters.analysisDateFrom ? ` · ${formatUiText(text.fromDate, { date: appliedFilters.analysisDateFrom })}` : ''}
                {appliedFilters.analysisDateTo ? ` · ${formatUiText(text.toDate, { date: appliedFilters.analysisDateTo })}` : ''}
              </span>
            </div>
            <span className="backtest-table-scroll-hint">{text.scrollHint}</span>
          </div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-surface-elevated/35 px-3 py-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] text-muted-text">{qt.outcomeFilterLabel}:</span>
              {(
                [
                  ['all', qt.filterAll],
                  ['win', qt.filterWin],
                  ['loss', qt.filterLoss],
                  ['neutral', qt.filterNeutral],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setOutcomeFilter(key)}
                  aria-pressed={outcomeFilter === key}
                  className={`rounded-lg border px-2 py-1 text-xs transition-colors ${
                    outcomeFilter === key
                      ? 'border-primary/50 bg-primary/15 text-primary font-medium'
                      : 'border-white/10 bg-transparent text-secondary-text hover:border-white/25'
                  }`}
                >
                  {label}
                </button>
              ))}
              <span className="ml-1 font-mono text-[11px] text-muted-text">
                ({outcomeCounts.win}/{outcomeCounts.loss}/{outcomeCounts.neutral})
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-muted-text">{qt.sortLabel}</span>
              <select
                aria-label={qt.sortLabel}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className={`${BACKTEST_COMPACT_INPUT_CLASS} h-8 w-36 py-1 text-xs`}
              >
                <option value="default">{qt.sortDefault}</option>
                <option value="sim_desc">{qt.sortSimDesc}</option>
                <option value="sim_asc">{qt.sortSimAsc}</option>
                <option value="stock_desc">{qt.sortStockDesc}</option>
              </select>
            </div>
          </div>
          {filteredSortedResults.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 bg-surface-elevated/30 py-10 text-xs text-muted-text">
              <span>{qt.noFilteredRows}</span>
              <button
                type="button"
                onClick={() => {
                  setOutcomeFilter('all');
                  setSortBy('default');
                }}
                className="btn-secondary px-3 py-1 text-xs"
              >
                {qt.resetLocalFilter}
              </button>
            </div>
          ) : (
            <div className="backtest-table-wrapper">
              <table className="backtest-table min-w-[900px] w-full text-sm">
                <thead className="backtest-table-head">
                  <tr className="text-left">
                    <th className="backtest-table-head-cell">{text.stock}</th>
                    <th className="backtest-table-head-cell">{text.analysisDate}</th>
                    <th className="backtest-table-head-cell">{text.phase}</th>
                    <th className="backtest-table-head-cell">{text.aiPrediction}</th>
                    <th className="backtest-table-head-cell">
                      {showNextDayActualColumns ? text.actualPerformance : text.windowReturn}
                    </th>
                    <th className="backtest-table-head-cell">
                      {showNextDayActualColumns ? text.accuracy : text.directionMatch}
                    </th>
                    <th className="backtest-table-head-cell">{text.result}</th>
                    <th className="backtest-table-head-cell">{text.status}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSortedResults.map((row) => {
                    const actionLabel = getDecisionActionLabel(row.action, row.actionLabel, null, null, actionLabels);
                    const predictionParts = [actionLabel, row.trendPrediction, row.operationAdvice]
                      .filter((part): part is string => Boolean(part));
                    const isExpanded = Boolean(expandedIds[row.analysisHistoryId]);
                    const entryBasis = row.simulatedEntryPrice && row.simulatedEntryPrice > 0
                      ? row.simulatedEntryPrice
                      : row.startPrice;
                    const mfePct = entryBasis && entryBasis > 0 && row.maxHigh != null
                      ? ((row.maxHigh - entryBasis) / entryBasis) * 100
                      : null;
                    const maePct = entryBasis && entryBasis > 0 && row.minLow != null
                      ? ((row.minLow - entryBasis) / entryBasis) * 100
                      : null;
                    const exitReasonLabel = row.simulatedExitReason
                      ? (qt.exitReasons[row.simulatedExitReason] ?? row.simulatedExitReason)
                      : '--';
                    const hitDetailParts = [
                      row.firstHit ? (qt.exitReasons[row.firstHit] ?? row.firstHit) : null,
                      row.firstHitDate || null,
                      row.firstHitTradingDays != null
                        ? formatUiText(qt.daysUnit, { days: row.firstHitTradingDays })
                        : null,
                    ].filter(Boolean);

                    return (
                      <Fragment key={row.analysisHistoryId}>
                        <tr className="backtest-table-row">
                          <td className="backtest-table-cell backtest-table-code">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => toggleRowExpand(row.analysisHistoryId)}
                                aria-expanded={isExpanded}
                                aria-label={isExpanded ? qt.collapseDetailAria : qt.expandDetailAria}
                                className="rounded-md p-1 text-muted-text transition-colors hover:bg-white/10 hover:text-foreground"
                              >
                                {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                              </button>
                              <div className="flex flex-col">
                                <span>{row.code}</span>
                                <span className="text-xs text-muted-text">{row.stockName || '--'}</span>
                              </div>
                            </div>
                          </td>
                          <td className="backtest-table-cell text-secondary-text">{row.analysisDate || '--'}</td>
                          <td className="backtest-table-cell text-secondary-text">{phaseLabel(row, language)}</td>
                          <td className="backtest-table-cell max-w-[220px] text-foreground">
                            {predictionParts.length ? (
                              <Tooltip
                                content={predictionParts.join(' / ')}
                                focusable
                              >
                                <div className="flex flex-col gap-1">
                                  <span className="block truncate">{actionLabel || row.trendPrediction || '--'}</span>
                                  {actionLabel && row.trendPrediction && (
                                    <span className="block truncate text-xs text-secondary-text">{row.trendPrediction}</span>
                                  )}
                                  {row.operationAdvice && (
                                    <span className="block truncate text-xs text-secondary-text">{row.operationAdvice}</span>
                                  )}
                                </div>
                              </Tooltip>
                            ) : (
                              '--'
                            )}
                          </td>
                          <td className="backtest-table-cell">
                            <div className="flex items-center gap-2">
                              {actualMovementBadge(row.actualMovement, language)}
                              <span className={
                                row.actualReturnPct != null
                                  ? row.actualReturnPct > 0 ? 'text-success' : row.actualReturnPct < 0 ? 'text-danger' : 'text-secondary-text'
                                  : 'text-muted-text'
                              }>
                                {pct(row.actualReturnPct)}
                              </span>
                            </div>
                          </td>
                          <td className="backtest-table-cell">
                            <span className="flex items-center gap-2">
                              {boolIcon(row.directionCorrect, text)}
                              <span className="text-muted-text">
                                {row.directionExpected ? labelFromMap(row.directionExpected, BACKTEST_DIRECTION_EXPECTED_LABELS[language]) : ''}
                              </span>
                            </span>
                          </td>
                          <td className="backtest-table-cell">{outcomeBadge(row.outcome, language)}</td>
                          <td className="backtest-table-cell">{statusBadge(row.evalStatus, language)}</td>
                        </tr>
                        {isExpanded && (
                          <tr className="bg-surface-elevated/45">
                            <td colSpan={8} className="border-b border-white/10 px-4 py-3 text-xs">
                              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                <span className="font-semibold text-foreground">{qt.replayTitle}</span>
                                <a
                                  href={buildWorkspaceReportHref(row)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-primary/35 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/20"
                                >
                                  {qt.openReportAction}
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              </div>
                              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                                <div>
                                  <div className="text-[11px] text-muted-text">{qt.simEntryExit}</div>
                                  <div className="mt-0.5 font-mono text-foreground">
                                    {row.simulatedEntryPrice == null && row.simulatedExitPrice == null
                                      ? '--'
                                      : `${fmtPrice(row.simulatedEntryPrice)} → ${fmtPrice(row.simulatedExitPrice)}`}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[11px] text-muted-text">{qt.exitReason}</div>
                                  <div className="mt-0.5 text-foreground">{exitReasonLabel}</div>
                                </div>
                                <div>
                                  <div className="text-[11px] text-muted-text">{qt.simReturn}</div>
                                  <div className={`mt-0.5 font-mono font-semibold ${
                                    (row.simulatedReturnPct ?? 0) > 0
                                      ? 'text-success'
                                      : (row.simulatedReturnPct ?? 0) < 0
                                        ? 'text-danger'
                                        : 'text-foreground'
                                  }`}>
                                    {fmtSignedPct(row.simulatedReturnPct)}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[11px] text-muted-text">{qt.riskTargets}</div>
                                  <div className="mt-0.5 font-mono text-foreground">
                                    {fmtPrice(row.stopLoss)} / {fmtPrice(row.takeProfit)}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[11px] text-muted-text">{qt.firstHitDetail}</div>
                                  <div className="mt-0.5 text-foreground">
                                    {hitDetailParts.length > 0 ? hitDetailParts.join(' · ') : '--'}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[11px] text-muted-text">{qt.excursionRange}</div>
                                  <div className="mt-0.5 font-mono text-foreground">
                                    {fmtPrice(row.maxHigh)} / {fmtPrice(row.minLow)}
                                    {(mfePct != null || maePct != null) && (
                                      <span className="ml-1 text-[11px] text-muted-text">
                                        ({fmtSignedPct(mfePct)} / {fmtSignedPct(maePct)})
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          <div className="mt-4">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={handlePageChange}
            />
          </div>

          <p className="text-xs text-muted-text text-center mt-2">
            {formatUiText(text.totalPage, { total: totalResults, page: currentPage, pages: Math.max(totalPages, 1) })}
          </p>
        </div>
      )}
    </section>
);
