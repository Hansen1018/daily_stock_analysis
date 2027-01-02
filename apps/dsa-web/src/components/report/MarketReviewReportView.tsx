import type React from 'react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, Clipboard, FileText, Gauge, Layers, ShieldAlert, TriangleAlert, Workflow } from 'lucide-react';
import { historyApi } from '../../api/history';
import { formatUiText, UI_TEXT } from '../../i18n/uiText';
import { copyTextToClipboard } from '../../utils/clipboard';
import { markdownToPlainText } from '../../utils/markdown';
import { getReportText, normalizeReportLanguage } from '../../utils/reportLanguage';
import { Card } from '../common';
import { Tooltip } from '../common/Tooltip';
import { ReportMarkdownBody } from './ReportMarkdownBody';
import { ShareImageButton } from './ShareImageButton';
import { type MarketReviewReportViewProps, type CopyType, type CopyFeedback, type LoadedMarkdown, type LoadError, isMarketReviewPayload, stripTopHeading, splitMarketReviewSections, getPayloadSections, hasRankingRows, stripInvalidSavedRankingTables, getStructuredMarketData, formatMarketNumber, formatMarketCount, formatMarketAmount, formatMarketPercent, formatMarketHighLow, formatCatalystDirection, MARKET_REVIEW_TEXT, formatRankingChange } from './marketReviewReportViewParts';
export const MarketReviewReportView: React.FC<MarketReviewReportViewProps> = ({
  report,
  recordId,
  content: providedContent,
  payload: providedPayload,
  reportLanguage = 'zh',
  className = '',
  onOpenRunFlow,
}) => {
  const normalizedReportLanguage = normalizeReportLanguage(reportLanguage);
  const text = getReportText(normalizedReportLanguage);
  const runFlowText = UI_TEXT[normalizedReportLanguage === 'ko' ? 'en' : normalizedReportLanguage];
  const marketReviewText = MARKET_REVIEW_TEXT[normalizedReportLanguage];
  const [loadedMarkdown, setLoadedMarkdown] = useState<LoadedMarkdown | null>(null);
  const [loadError, setLoadError] = useState<LoadError | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<CopyFeedback | null>(null);
  const mountedRef = useRef(true);
  const copyTokenRef = useRef(0);
  const copyResetTimerRef = useRef<number | null>(null);
  const summary = report?.summary;
  const meta = report?.meta;
  const contextPayload = report?.details?.contextSnapshot?.marketReviewPayload;
  const marketReviewPayload = providedPayload ?? (isMarketReviewPayload(contextPayload) ? contextPayload : null);
  const loadedContent = loadedMarkdown && loadedMarkdown.recordId === recordId ? loadedMarkdown.content : '';
  const content = providedContent ?? marketReviewPayload?.markdownReport ?? loadedContent;
  const error = loadError && loadError.recordId === recordId ? loadError.message : null;
  const hasStructuredContent = Boolean(marketReviewPayload?.sections?.length || marketReviewPayload?.markets);
  const isLoading = Boolean(recordId && !providedContent && !hasStructuredContent && loadedMarkdown?.recordId !== recordId && !error);
  const displayTitle = marketReviewPayload?.rootTitle || marketReviewPayload?.title || meta?.stockName || 'Market Review';
  const structuredContent = useMemo(
    () => stripTopHeading(content, displayTitle),
    [content, displayTitle],
  );
  const sections = useMemo(
    () => {
      const payloadSections = getPayloadSections(marketReviewPayload);
      return payloadSections.length > 0
        ? payloadSections
        : splitMarketReviewSections(
          stripInvalidSavedRankingTables(
            structuredContent,
            marketReviewPayload?.markets?.cn?.concepts ?? marketReviewPayload?.concepts,
          ),
          marketReviewText,
        );
    },
    [marketReviewPayload, marketReviewText, structuredContent],
  );
  const structuredMarketData = useMemo(
    () => getStructuredMarketData(marketReviewPayload),
    [marketReviewPayload],
  );
  const showStructuredMarketTitles = Boolean(marketReviewPayload?.markets);
  const canOpenRunFlow = recordId !== undefined && onOpenRunFlow;

  useEffect(() => {
    if (!recordId || providedContent || hasStructuredContent) {
      return undefined;
    }

    let isMounted = true;

    historyApi.getMarkdown(recordId)
      .then((markdownContent) => {
        if (isMounted) {
          setLoadedMarkdown({ recordId, content: markdownContent });
          setLoadError(null);
        }
      })
      .catch((err: unknown) => {
        if (isMounted) {
          setLoadError({
            recordId,
            message: err instanceof Error ? err.message : text.loadReportFailed,
          });
        }
      });

    return () => {
      isMounted = false;
    };
  }, [hasStructuredContent, providedContent, recordId, text.loadReportFailed]);

  const contentKey = `${recordId ?? ''}\u0000${content}`;
  const [prevContentKey, setPrevContentKey] = useState(contentKey);
  if (prevContentKey !== contentKey) {
    setPrevContentKey(contentKey);
    setCopyFeedback(null);
  }

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      copyTokenRef.current += 1;
      if (copyResetTimerRef.current !== null) {
        window.clearTimeout(copyResetTimerRef.current);
        copyResetTimerRef.current = null;
      }
    };
  }, []);

  // Invalidate prior-content copy attempts synchronously on commit so a delayed
  // passive effect cannot cancel a click fired right after content renders.
  useLayoutEffect(() => {
    copyTokenRef.current += 1;
    if (copyResetTimerRef.current !== null) {
      window.clearTimeout(copyResetTimerRef.current);
      copyResetTimerRef.current = null;
    }
  }, [contentKey]);

  const handleCopy = useCallback(async (type: CopyType) => {
    if (!content) {
      return;
    }
    const token = ++copyTokenRef.current;
    if (copyResetTimerRef.current !== null) {
      window.clearTimeout(copyResetTimerRef.current);
      copyResetTimerRef.current = null;
    }
    setCopyFeedback(null);

    const isAttemptCurrent = () =>
      mountedRef.current && copyTokenRef.current === token;

    let ok = false;
    try {
      const value = type === 'markdown' ? content : markdownToPlainText(content);
      ok = await copyTextToClipboard(value, {
        shouldFallback: isAttemptCurrent,
      });
      if (!ok && isAttemptCurrent()) {
        console.error('Copy failed: clipboard unavailable');
      }
    } catch (err) {
      if (isAttemptCurrent()) {
        console.error('Copy failed:', err);
      }
      ok = false;
    }

    if (!isAttemptCurrent()) {
      return;
    }

    setCopyFeedback({
      type,
      status: ok ? 'copied' : 'failed',
      contentKey,
    });

    copyResetTimerRef.current = window.setTimeout(() => {
      copyResetTimerRef.current = null;
      if (!mountedRef.current || copyTokenRef.current !== token) {
        return;
      }
      setCopyFeedback(null);
    }, 2000);
  }, [content, contentKey]);

  const activeCopyFeedback =
    copyFeedback && copyFeedback.contentKey === contentKey ? copyFeedback : null;
  const markdownCopyStatus =
    activeCopyFeedback?.type === 'markdown' ? activeCopyFeedback.status : 'idle';
  const plainTextCopyStatus =
    activeCopyFeedback?.type === 'text' ? activeCopyFeedback.status : 'idle';
  const markdownButtonLabel =
    markdownCopyStatus === 'copied'
      ? text.copied
      : markdownCopyStatus === 'failed'
        ? text.copyFailed
        : text.copyMarkdownSource;
  const plainTextButtonLabel =
    plainTextCopyStatus === 'copied'
      ? text.copied
      : plainTextCopyStatus === 'failed'
        ? text.copyFailed
        : text.copyPlainText;

  const insightCards = useMemo(() => [
    {
      icon: FileText,
      label: marketReviewText.reviewSummary,
      value: summary?.analysisSummary || marketReviewText.noReviewSummary,
    },
    {
      icon: Gauge,
      label: text.marketSentiment,
      value: summary?.sentimentScore !== undefined
        ? `${summary.sentimentScore} / 100`
        : marketReviewText.noSentimentScore,
    },
    {
      icon: Layers,
      label: marketReviewText.rotationAndFunds,
      value: summary?.operationAdvice || marketReviewText.noRotationView,
    },
    {
      icon: ShieldAlert,
      label: marketReviewText.riskAndWatch,
      value: summary?.trendPrediction || marketReviewText.noRiskWatch,
    },
  ], [marketReviewText, summary, text.marketSentiment]);

  return (
    <div className={`animate-fade-in space-y-4 pb-8 ${className}`}>
      <Card variant="gradient" padding="md" className="home-report-hero text-left">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="mb-2 inline-flex items-center gap-2 text-xs font-semibold text-secondary-text">
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
              <span>MARKET REVIEW</span>
            </div>
            <h2 className="text-[26px] font-bold leading-tight text-foreground sm:text-[30px]">
              {displayTitle}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-text">
              {meta?.stockCode ? (
                <span className="home-accent-chip px-2 py-0.5 font-mono">{meta.stockCode}</span>
              ) : null}
              {meta?.createdAt ? <span>{new Date(meta.createdAt).toLocaleString()}</span> : null}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <ShareImageButton
              recordId={recordId}
              reportTitle={displayTitle}
              reportLanguage={reportLanguage}
            />
            {canOpenRunFlow ? (
              <Tooltip content={runFlowText['runFlow.open']}>
                <span className="inline-flex">
                  <button
                    type="button"
                    onClick={() => onOpenRunFlow(recordId)}
                    className="home-surface-button flex h-10 w-10 items-center justify-center rounded-lg text-secondary-text hover:text-foreground"
                    aria-label={formatUiText(runFlowText['runFlow.openHistoryAria'], { recordId })}
                  >
                    <Workflow className="h-5 w-5" aria-hidden="true" />
                  </button>
                </span>
              </Tooltip>
            ) : null}
            <Tooltip content={markdownButtonLabel}>
              <span className="inline-flex">
                <button
                  type="button"
                  onClick={() => void handleCopy('markdown')}
                  disabled={isLoading || !content}
                  className={`home-surface-button flex h-10 w-10 items-center justify-center rounded-lg disabled:opacity-50 ${
                    markdownCopyStatus === 'failed'
                      ? 'text-danger hover:text-danger'
                      : 'text-secondary-text hover:text-foreground'
                  }`}
                  aria-label={markdownButtonLabel}
                >
                  {markdownCopyStatus === 'copied' ? (
                    <svg className="h-5 w-5 text-success" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : markdownCopyStatus === 'failed' ? (
                    <TriangleAlert className="h-5 w-5 text-danger" aria-hidden="true" />
                  ) : (
                    <Clipboard className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
              </span>
            </Tooltip>
            <Tooltip content={plainTextButtonLabel}>
              <span className="inline-flex">
                <button
                  type="button"
                  onClick={() => void handleCopy('text')}
                  disabled={isLoading || !content}
                  className={`home-surface-button flex h-10 w-10 items-center justify-center rounded-lg disabled:opacity-50 ${
                    plainTextCopyStatus === 'failed'
                      ? 'text-danger hover:text-danger'
                      : 'text-secondary-text hover:text-foreground'
                  }`}
                  aria-label={plainTextButtonLabel}
                >
                  {plainTextCopyStatus === 'copied' ? (
                    <svg className="h-5 w-5 text-success" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : plainTextCopyStatus === 'failed' ? (
                    <TriangleAlert className="h-5 w-5 text-danger" aria-hidden="true" />
                  ) : (
                    <FileText className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
              </span>
            </Tooltip>
          </div>
        </div>
      </Card>

      {summary ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {insightCards.map(({ icon: Icon, label, value }) => (
            <Card key={label} variant="bordered" padding="sm" className="home-panel-card text-left">
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="label-uppercase">{label}</p>
                  <p className="mt-2 line-clamp-4 text-sm leading-6 text-foreground">{value}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : null}

      {structuredMarketData.length > 0 ? (
        <Card variant="bordered" padding="md" className="home-panel-card text-left">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
            </span>
            <h3 className="text-base font-semibold text-foreground">{marketReviewText.structuredMarketData}</h3>
          </div>
          <div className="space-y-4">
            {structuredMarketData.map((marketData) => (
              <div key={marketData.id} className="space-y-3">
                {showStructuredMarketTitles ? (
                  <h4 className="text-sm font-semibold text-foreground">{marketData.title}</h4>
                ) : null}
                {(() => {
                  // Issue #1584: optional market summary chips (all fields may be null).
                  const summary = marketData.summary;
                  if (!summary) {
                    return null;
                  }
                  const summaryChips = [
                    {
                      label: marketReviewText.temperature,
                      value: summary.temperature !== null && summary.temperature !== undefined
                        ? String(summary.temperature)
                        : null,
                    },
                    { label: marketReviewText.marketStatus, value: summary.marketStatus || null },
                    { label: marketReviewText.positionAdvice, value: summary.positionAdvice || null },
                    { label: marketReviewText.coreConclusion, value: summary.coreConclusion || null },
                  ].filter((chip) => chip.value);
                  if (summaryChips.length === 0) {
                    return null;
                  }
                  return (
                    <div className="grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
                      {summaryChips.map((chip) => (
                        <div key={chip.label} className="rounded-lg border border-subtle px-3 py-2.5">
                          <p className="label-uppercase">{chip.label}</p>
                          <p className="mt-0.5 break-words font-semibold leading-5 text-foreground">{chip.value}</p>
                        </div>
                      ))}
                    </div>
                  );
                })()}
                {marketData.breadth ? (
                  <div className="grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
                    <div className="rounded-lg border border-subtle px-3 py-2.5">
                      <p className="label-uppercase">{marketReviewText.advancers}</p>
                      <p className="mt-0.5 font-semibold leading-5 text-foreground">
                        {formatMarketCount(marketData.breadth.upCount)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-subtle px-3 py-2.5">
                      <p className="label-uppercase">{marketReviewText.decliners}</p>
                      <p className="mt-0.5 font-semibold leading-5 text-foreground">
                        {formatMarketCount(marketData.breadth.downCount)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-subtle px-3 py-2.5">
                      <p className="label-uppercase">{marketReviewText.limitUpDown}</p>
                      <p className="mt-0.5 font-semibold leading-5 text-foreground">
                        {formatMarketCount(marketData.breadth.limitUpCount)} /{' '}
                        {formatMarketCount(marketData.breadth.limitDownCount)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-subtle px-3 py-2.5">
                      <p className="label-uppercase">{marketReviewText.turnover}</p>
                      <p className="mt-0.5 font-semibold leading-5 text-foreground">
                        {formatMarketAmount(marketData.breadth.totalAmount, marketData.breadth.turnoverUnit)}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-secondary-text">{marketReviewText.noBreadthData}</p>
                )}
                {marketData.breadth?.divergenceDiagnosis ? (
                  <p className="rounded-lg border border-subtle bg-primary/5 px-3 py-2.5 text-sm leading-5 text-secondary-text">
                    <span className="font-semibold text-foreground">{marketReviewText.divergenceDiagnosis}</span>
                    {': '}
                    <span>{marketData.breadth.divergenceDiagnosis}</span>
                  </p>
                ) : null}
                {(() => {
                  if (marketData.indices.length === 0) {
                    return null;
                  }
                  return (
                    <div className="overflow-x-auto">
                      <table className="min-w-full text-sm">
                        <thead className="text-left text-xs uppercase text-muted-text">
                          <tr>
                            <th className="px-2 py-1.5">{marketReviewText.index}</th>
                            <th className="px-2 py-1.5">{marketReviewText.last}</th>
                            <th className="px-2 py-1.5">{marketReviewText.change}</th>
                            <th className="px-2 py-1.5">{marketReviewText.highLow}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-subtle">
                          {marketData.indices.map((index) => (
                            <tr key={index.code || index.name}>
                              <td className="px-2 py-1.5">
                                <div className="font-medium text-foreground">{index.name}</div>
                                {index.comment ? (
                                  <div className="mt-0.5 text-xs text-muted-text">{index.comment}</div>
                                ) : null}
                              </td>
                              <td className="px-2 py-1.5 text-secondary-text">{formatMarketNumber(index.current)}</td>
                              <td className="px-2 py-1.5 text-secondary-text">{formatMarketPercent(index.changePct)}</td>
                              <td className="px-2 py-1.5 text-secondary-text">{formatMarketHighLow(index.high, index.low)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}
                {(() => {
                  const hasThemes = hasRankingRows(marketData.concepts);
                  const rankings = hasThemes ? marketData.concepts : marketData.sectors;
                  if (!hasRankingRows(rankings)) {
                    return null;
                  }
                  const title = hasThemes ? marketReviewText.conceptBoards : marketReviewText.industryBoards;
                  const sampledThemes = hasThemes && [...(rankings?.top || []), ...(rankings?.bottom || [])]
                    .some((item) => item.source === 'eastmoney_board_movers_sample');
                  const panels = (['top', 'bottom'] as const).map((side) => {
                    const rows = rankings?.[side] || [];
                    if (rows.length === 0) {
                      return null;
                    }
                    return (
                      <div key={side} className="rounded-lg border border-subtle p-3">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <p className="label-uppercase">{title}</p>
                          <span className="text-xs text-secondary-text">
                            {side === 'top' ? marketReviewText.leading : marketReviewText.lagging}
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {rows.slice(0, 5).map((item, index) => (
                            <div key={`${item.name}-${index}`} className="flex items-center justify-between gap-3 text-sm">
                              <span className="min-w-0 truncate text-foreground">{item.name}</span>
                              <span className="shrink-0 font-mono text-secondary-text">
                                {formatRankingChange(item.changePct)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  });
                  return (
                    <div className="space-y-2">
                      {sampledThemes ? <p className="text-xs text-secondary-text">{marketReviewText.sampledThemes}</p> : null}
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        {panels}
                      </div>
                    </div>
                  );
                })()}
                {/* 叙述型板块：轮动/跨市场为通栏细条；催化与明日计划（两个高面板）并排，信息架构不变。 */}
                {(() => {
                  // Issue #1584: optional style rotation (slim bar, full width).
                  const rotation = marketData.styleRotation;
                  const rotationSignal = rotation?.signal || null;
                  const rotationComment = rotation?.comment || null;
                  if (!rotationSignal && !rotationComment) {
                    return null;
                  }
                  return (
                    <p className="break-words rounded-lg border border-subtle px-3 py-2.5 text-sm leading-5">
                      <span className="font-semibold text-foreground">{marketReviewText.styleRotation}</span>
                      {': '}
                      {rotationSignal ? <span className="font-semibold text-foreground">{rotationSignal}</span> : null}
                      {rotationSignal && rotationComment ? <span className="text-muted-text"> · </span> : null}
                      {rotationComment ? <span className="text-secondary-text">{rotationComment}</span> : null}
                    </p>
                  );
                })()}
                {(() => {
                  // Catalysts and the next-day plan are the two tall panels: side by side when both exist,
                  // full width when only one of them does.
                  const catalysts = (marketData.catalysts || []).filter((item) => item?.title);
                  const plan = marketData.nextDayPlan;
                  const watchlist = (plan?.watchlist || []).filter((item) => item);
                  const hasCatalysts = catalysts.length > 0;
                  const hasPlan = watchlist.length > 0 || Boolean(plan?.positionAdvice || plan?.invalidation || plan?.notes);
                  if (!hasCatalysts && !hasPlan) {
                    return null;
                  }
                  const panelClassName = [
                    'rounded-lg border border-subtle p-3',
                    hasCatalysts && hasPlan ? '' : 'md:col-span-2',
                  ].filter(Boolean).join(' ');
                  return (
                    <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-2">
                      {hasCatalysts ? (
                        <div className={panelClassName}>
                          <p className="label-uppercase">{marketReviewText.catalysts}</p>
                          <div className="mt-1.5 space-y-1.5">
                            {catalysts.slice(0, 8).map((catalyst, index) => {
                              const directionText = formatCatalystDirection(catalyst.direction, marketReviewText);
                              const directionTone = catalyst.direction === 'bullish'
                                ? 'text-success'
                                : catalyst.direction === 'bearish'
                                  ? 'text-danger'
                                  : 'text-secondary-text';
                              const catalystMeta = [catalyst.scope, catalyst.persistence].filter(Boolean).join(' · ');
                              return (
                                <div
                                  key={`${catalyst.title}-${index}`}
                                  className="flex items-start justify-between gap-3 text-sm"
                                >
                                  <div className="min-w-0">
                                    <span className="font-medium text-foreground">{catalyst.title}</span>
                                    {catalystMeta ? (
                                      <span className="ml-2 text-xs text-muted-text">{catalystMeta}</span>
                                    ) : null}
                                  </div>
                                  <div className="flex shrink-0 items-center gap-1.5 text-xs">
                                    {directionText ? (
                                      <span className={`font-medium ${directionTone}`}>{directionText}</span>
                                    ) : null}
                                    {catalyst.digested === true ? (
                                      <span className="rounded bg-primary/10 px-1.5 py-0.5 text-secondary-text">
                                        {marketReviewText.digestedLabel}
                                      </span>
                                    ) : null}
                                    {catalyst.digested === false ? (
                                      <span className="rounded bg-primary/10 px-1.5 py-0.5 text-muted-text">
                                        {marketReviewText.notDigestedLabel}
                                      </span>
                                    ) : null}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : null}
                      {hasPlan && plan ? (
                        <div className={`${panelClassName} text-sm`}>
                          <p className="label-uppercase">{marketReviewText.nextDayPlan}</p>
                          <div className="mt-1.5 space-y-1">
                            {watchlist.map((item, index) => (
                              <div key={`${item}-${index}`} className="flex items-start gap-2 text-secondary-text">
                                <span className="text-primary">·</span>
                                <span className="min-w-0 break-words">{item}</span>
                              </div>
                            ))}
                            {plan.positionAdvice ? (
                              <p className="break-words text-secondary-text">{plan.positionAdvice}</p>
                            ) : null}
                            {plan.invalidation ? (
                              <p className="break-words text-xs text-muted-text">
                                <span>{marketReviewText.invalidation}</span>
                                <span>{': '}</span>
                                <span>{plan.invalidation}</span>
                              </p>
                            ) : null}
                            {plan.notes ? (
                              <p className="break-words text-xs text-muted-text">
                                <span>{marketReviewText.notes}</span>
                                <span>{': '}</span>
                                <span>{plan.notes}</span>
                              </p>
                            ) : null}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })()}
                {marketData.crossMarketNote ? (
                  <p className="break-words rounded-lg border border-subtle px-3 py-2.5 text-sm leading-5 text-secondary-text">
                    <span className="font-semibold text-foreground">{marketReviewText.crossMarketNote}</span>
                    {': '}
                    <span>{marketData.crossMarketNote}</span>
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      {isLoading ? (
        <Card variant="bordered" padding="md" className="home-panel-card text-left">
          <div className="flex h-64 flex-col items-center justify-center">
            <div className="home-spinner h-10 w-10 animate-spin border-[3px]" />
            <p className="mt-4 text-sm text-secondary-text">{text.loadingReport}</p>
          </div>
        </Card>
      ) : error ? (
        <Card variant="bordered" padding="md" className="home-panel-card text-left">
          <div className="flex h-64 flex-col items-center justify-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-danger/10">
              <ShieldAlert className="h-6 w-6 text-danger" aria-hidden="true" />
            </div>
            <p className="text-sm text-danger">{error}</p>
          </div>
        </Card>
      ) : (
        <div data-testid="market-review-report" className="space-y-4">
          {sections.map(({ id, title, content: sectionContent, icon: Icon }) => (
            <Card key={id} variant="bordered" padding="md" className="home-panel-card text-left">
              <div className="mb-3 flex items-center gap-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <h3 className="text-base font-semibold text-foreground">{title}</h3>
              </div>
              <ReportMarkdownBody
                content={sectionContent}
                className="market-review-markdown"
              />
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
