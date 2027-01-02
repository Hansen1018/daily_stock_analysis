import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { getSentimentColor } from '../../types/analysis';
import { buildDecisionActionLabelMap, getDecisionActionTone } from '../../utils/decisionAction';
import { Badge, Button, Card } from '../common';
import { DashboardStateBlock } from '../dashboard';
import { useUiLanguage } from '../../contexts/UiLanguageContext';
import { type StockHistoryTrendDrawerProps, isPresent, formatNumber, formatChangePct, formatHistoryTime, getPriceChangeStyle, formatModelName, formatAdvice, getSortedValidEntries, getTargetEntries, resolveStandaloneInjectedId, computeLatestDelta, getScoreDeltaClassName, summarizeView, MetricCard, RangeControls } from './stockHistoryTrendDrawerParts';
export const StockHistoryTrendDrawer: React.FC<StockHistoryTrendDrawerProps> = ({
  report,
  items,
  deltaItems,
  total,
  hasMore,
  isLoading,
  isLoadingMore,
  error,
  filters,
  onClose,
  onRangeChange,
  onLoadMore,
  onSelectRecord,
  onRetry,
}) => {
  const { language, t } = useUiLanguage();
  const currentRecordId = report.meta.id;
  const [selectedRecordId, setSelectedRecordId] = useState(currentRecordId);
  const actionLabels = useMemo(() => buildDecisionActionLabelMap(t), [t]);
  const targetEntries = useMemo(
    () => getTargetEntries(getSortedValidEntries(items), report),
    [items, report],
  );
  // Compute delta strictly from the single atomic page-1 snapshot when provided
  // so cross-page OFFSET drift (including count()-vs-OFFSET deletes) can never pair
  // non-adjacent records.
  const deltaEntries = useMemo(() => {
    if (deltaItems !== undefined) {
      return getTargetEntries(getSortedValidEntries(deltaItems), report);
    }
    const injectedId = resolveStandaloneInjectedId(items, report, hasMore);
    return injectedId === null
      ? targetEntries
      : targetEntries.filter((entry) => entry.item.id !== injectedId);
  }, [deltaItems, hasMore, items, report, targetEntries]);
  const summary = useMemo(
    () => summarizeView(items, report, t, actionLabels, language, currentRecordId, targetEntries[0]?.item),
    [actionLabels, currentRecordId, items, language, report, t, targetEntries],
  );
  const latestDelta = useMemo(
    () => computeLatestDelta(deltaEntries, report, actionLabels),
    [actionLabels, deltaEntries, report],
  );

  useEffect(() => {
    setSelectedRecordId(currentRecordId);
  }, [currentRecordId]);

  return (
    <div className="space-y-4 animate-fade-in">
      <Card variant="gradient" padding="md" className="home-panel-card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 19V5m0 14h16M8 17V9m4 8V7m4 10v-5" />
              </svg>
            </div>
            <div>
              <h2 className="text-2xl font-bold text-foreground">{t('stockTrend.title')}</h2>
              <p className="mt-1 text-sm text-secondary-text">
                {report.meta.stockName || report.meta.stockCode} · {report.meta.stockCode}
              </p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={onClose}>
            {t('stockTrend.backToCurrentReport')}
          </Button>
        </div>
      </Card>

      {isLoading ? (
        <DashboardStateBlock loading title={t('stockTrend.loading')} />
      ) : error ? (
        <DashboardStateBlock
          title={t('stockTrend.loadFailed')}
          description={t('common.retry')}
          action={(
            <Button variant="secondary" size="sm" onClick={onRetry}>
              {t('stockTrend.reload')}
            </Button>
          )}
        />
      ) : items.length === 0 ? (
        <Card variant="bordered" padding="md" className="home-panel-card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-foreground">{t('stockTrend.moreEmptyTitle')}</h3>
              <p className="mt-1 text-sm text-secondary-text">
                {t('stockTrend.moreEmptyDescription')}
              </p>
            </div>
            <RangeControls filters={filters} onRangeChange={onRangeChange} />
          </div>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label={t('stockTrend.records')}
              value={t('stockTrend.modelCountSuffix', { count: total || items.length })}
              hint={t('stockTrend.latestTime', { time: summary.latestTime })}
            />
            <MetricCard label={t('stockTrend.currentAdvice')} value={summary.currentAdvice} />
            <MetricCard
              label={t('stockTrend.currentScore')}
              value={formatNumber(summary.currentScore, 0)}
              hint={t('stockTrend.averageScore', { score: formatNumber(summary.averageScore, 1) })}
            />
            <MetricCard
              label={t('stockTrend.model')}
              value={summary.currentModel}
              hint={t('stockTrend.historyModelCount', { count: summary.modelCount })}
              title={summary.modelSummary}
            />
          </div>

          {latestDelta ? (
            <div
              role="region"
              aria-label={t('stockTrend.deltaLabel')}
              data-testid="stock-history-delta-strip"
              className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-border/70 bg-background/45 px-4 py-2.5 text-xs text-secondary-text"
            >
              <span className="font-medium text-foreground">{t('stockTrend.deltaLabel')}</span>
              {latestDelta.scoreDelta !== null && latestDelta.scoreDeltaText !== null ? (
                <span className="inline-flex items-center gap-1.5">
                  <span>{t('stockTrend.deltaScore')}</span>
                  <span className={`font-mono text-sm font-semibold ${getScoreDeltaClassName(latestDelta.scoreDelta)}`}>
                    {latestDelta.scoreDeltaText}
                  </span>
                </span>
              ) : null}
              {latestDelta.actionDelta ? (
                <span className="inline-flex flex-wrap items-center gap-1.5">
                  {latestDelta.actionDelta.changed ? (
                    <>
                      <Badge variant={latestDelta.actionDelta.previousTone} size="sm" className="shadow-none">
                        {latestDelta.actionDelta.previousLabel}
                      </Badge>
                      <span aria-hidden="true" className="text-muted-text">→</span>
                      <Badge variant={latestDelta.actionDelta.latestTone} size="sm" className="shadow-none">
                        {latestDelta.actionDelta.latestLabel}
                      </Badge>
                    </>
                  ) : (
                    <>
                      <Badge variant={latestDelta.actionDelta.latestTone} size="sm" className="shadow-none">
                        {latestDelta.actionDelta.latestLabel}
                      </Badge>
                      <span className="text-muted-text">{t('stockTrend.deltaActionUnchanged')}</span>
                    </>
                  )}
                </span>
              ) : null}
              {latestDelta.elapsedDays !== null ? (
                <span className="font-mono text-muted-text">
                  {latestDelta.elapsedDays === 0
                    ? t('stockTrend.deltaLessThanOneDay')
                    : t('stockTrend.deltaDays', { days: latestDelta.elapsedDays })}
                </span>
              ) : null}
            </div>
          ) : null}

          <Card variant="bordered" padding="md" className="home-panel-card">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-foreground">{t('stockTrend.records')}</h3>
                <p className="mt-1 text-sm text-secondary-text">
                  {t('stockTrend.loadedSummary', { loaded: items.length, total: total || items.length })}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <RangeControls filters={filters} onRangeChange={onRangeChange} />
                {hasMore ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={onLoadMore}
                    isLoading={isLoadingMore}
                    loadingText={t('stockTrend.loadingMore')}
                  >
                    {t('stockTrend.loadMore')}
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border border-border/60 bg-card/30">
              <table className="w-full table-fixed text-left text-sm">
                <colgroup>
                  <col className="w-[15%]" />
                  <col className="w-[11%]" />
                  <col className="w-[7%]" />
                  <col className="w-[9%]" />
                  <col className="w-[9%]" />
                  <col className="w-[7%]" />
                  <col className="w-[9%]" />
                  <col className="w-[22%]" />
                  <col className="w-[11%]" />
                </colgroup>
                <thead className="border-b border-border/60 bg-background/35 text-xs text-secondary-text">
                  <tr>
                    <th className="whitespace-nowrap px-4 py-3 font-medium">{t('stockTrend.time')}</th>
                    <th className="whitespace-nowrap px-4 py-3 font-medium">{t('stockTrend.result')}</th>
                    <th className="whitespace-nowrap px-4 py-3 font-medium">{t('stockTrend.score')}</th>
                    <th className="whitespace-nowrap px-4 py-3 font-medium">{t('stockTrend.stockPrice')}</th>
                    <th className="whitespace-nowrap px-4 py-3 font-medium">{t('stockTrend.changePct')}</th>
                    <th className="whitespace-nowrap px-4 py-3 font-medium">{t('stockTrend.volumeRatio')}</th>
                    <th className="whitespace-nowrap px-4 py-3 font-medium">{t('stockTrend.turnoverRate')}</th>
                    <th className="whitespace-nowrap px-4 py-3 font-medium">{t('stockTrend.model')}</th>
                    <th className="whitespace-nowrap px-4 py-3 font-medium">{t('stockTrend.table.action')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/55">
                  {items.map((item) => {
                    const isSelected = item.id === selectedRecordId;
                    const sentimentColor = isPresent(item.sentimentScore)
                      ? getSentimentColor(item.sentimentScore)
                      : undefined;
                    return (
                      <tr
                        key={item.id}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-primary/10 ring-1 ring-inset ring-primary/35' : 'hover:bg-hover/35'
                        }`}
                        onClick={() => setSelectedRecordId(item.id)}
                      >
                        <td className="whitespace-nowrap px-3 py-3 font-mono text-sm text-secondary-text">
                          {formatHistoryTime(item.createdAt, language)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3">
                          <Badge
                            variant={getDecisionActionTone(item.action, item.actionLabel, item.operationAdvice)}
                            size="sm"
                            className="shadow-none"
                          >
                            {formatAdvice(item, actionLabels)}
                          </Badge>
                        </td>
                        <td
                          className="px-3 py-3 font-mono text-lg font-semibold"
                          style={sentimentColor ? { color: sentimentColor } : undefined}
                        >
                          {formatNumber(item.sentimentScore, 0)}
                        </td>
                        <td className="px-3 py-3 font-mono text-secondary-text">
                          {formatNumber(item.currentPrice, 2)}
                        </td>
                        <td className="px-3 py-3 font-mono font-semibold" style={getPriceChangeStyle(item.changePct)}>
                          {formatChangePct(item.changePct)}
                        </td>
                        <td className="px-3 py-3 font-mono text-secondary-text">
                          {formatNumber(item.volumeRatio, 2)}
                        </td>
                        <td className="px-3 py-3 font-mono text-secondary-text">
                          {formatNumber(item.turnoverRate, 2)}{isPresent(item.turnoverRate) ? '%' : ''}
                        </td>
                        <td className="truncate px-3 py-3 text-secondary-text" title={item.modelUsed || t('stockTrend.noModelTitle')}>
                          {formatModelName(item.modelUsed, t)}
                        </td>
                        <td className="px-3 py-3">
                          <button
                            type="button"
                            className="rounded-lg border border-primary/35 bg-primary/8 px-2.5 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary/14"
                            onClick={(event) => {
                              event.stopPropagation();
                              onSelectRecord(item.id);
                              onClose();
                            }}
                          >
                            {t('stockTrend.report')}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
};
