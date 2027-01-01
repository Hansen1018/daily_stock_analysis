import type { ScreeningCandidate, ScreeningScreenResponse } from '../../api/screening';
import { CandidateComparisonMatrix, ScreeningResultsToolbar } from '../../components/screening/ScreeningQuantExplorer';
import { formatUiText } from '../../i18n/uiText';
import type { UiLanguage } from '../../i18n/uiText';
import { screeningText } from '../../locales/screening';
import type { ScreeningQuantText } from '../../locales/screeningQuantText';
import { exportCandidatesCsv, factorBarColorClass, getCandidateExplicitFactorScore, getFactorLabel } from '../../utils/screeningQuant';
import type { CandidateRiskFilter, CandidateSortKey } from '../../utils/screeningQuant';
import { ExplanationItems } from './screeningPageComponents';
import { evidenceLabel, factorText, formatAmount, formatEnrichmentSummary, formatNumber, formatPercent, formatPrice, formatScore, getCandidateReason, getFactorEntries, getRiskClassName, getRiskLabel, getSelectionExplanations, getSignal, hasLlmInsight, industryName } from './screeningPageUtils';
import type { ScreeningPageCopy } from './screeningPageUtils';
import { Search } from 'lucide-react';
import type React from 'react';
import { Fragment } from 'react';

export interface StockScreeningResultsSectionProps {
  activeFactors: Set<string> | undefined;
  activeResultMarket: string;
  candidateQuery: string;
  candidateRiskFilter: CandidateRiskFilter;
  candidates: ScreeningCandidate[];
  candidateSortKey: CandidateSortKey;
  comparedCandidates: ScreeningCandidate[];
  comparedCodes: string[];
  copy: ScreeningPageCopy;
  expandedCode: string | null;
  factorRanking: boolean;
  filteredSortedCandidates: ScreeningCandidate[];
  handleAnalyzeCandidate: (candidate: ScreeningCandidate) => void;
  language: UiLanguage;
  qcopy: ScreeningQuantText;
  screenMeta: ScreeningScreenResponse | null;
  setCandidateQuery: React.Dispatch<React.SetStateAction<string>>;
  setCandidateRiskFilter: React.Dispatch<React.SetStateAction<CandidateRiskFilter>>;
  setCandidateSortKey: React.Dispatch<React.SetStateAction<CandidateSortKey>>;
  setComparedCodes: React.Dispatch<React.SetStateAction<string[]>>;
  setExpandedCode: React.Dispatch<React.SetStateAction<string | null>>;
  strategy: string;
  toggleCompareCandidate: (code: string) => void;
}

export const StockScreeningResultsSection: React.FC<StockScreeningResultsSectionProps> = ({
  activeFactors,
  activeResultMarket,
  candidateQuery,
  candidateRiskFilter,
  candidates,
  candidateSortKey,
  comparedCandidates,
  comparedCodes,
  copy,
  expandedCode,
  factorRanking,
  filteredSortedCandidates,
  handleAnalyzeCandidate,
  language,
  qcopy,
  screenMeta,
  setCandidateQuery,
  setCandidateRiskFilter,
  setCandidateSortKey,
  setComparedCodes,
  setExpandedCode,
  strategy,
  toggleCompareCandidate,
}) => (
  screenMeta ? (
    <section className="rounded-2xl border border-border bg-card/95 p-4 shadow-soft-card">
      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <h2 className="text-base font-semibold text-foreground">{copy.results}</h2>
      <div className="flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-2 text-xs text-secondary-text">
        <Search className="h-4 w-4 text-cyan" />
        {candidateQuery.trim().length > 0 || candidateRiskFilter !== 'all'
          ? formatUiText(qcopy.filteredCandidateCount, {
              visible: filteredSortedCandidates.length,
              total: candidates.length,
            })
          : screeningText(language, 'candidateCount', { count: candidates.length })}</div>
      </div>

    {candidates.length === 0 ? (
      <div className="rounded-xl border border-dashed border-border bg-surface/70 px-5 py-10 text-center">
        <p className="text-sm font-medium text-foreground">{copy.emptyCandidates}</p>
      </div>
    ) : (
      <>
      <ScreeningResultsToolbar
        language={language}
        query={candidateQuery}
        onQueryChange={setCandidateQuery}
        riskFilter={candidateRiskFilter}
        onRiskFilterChange={setCandidateRiskFilter}
        sortKey={candidateSortKey}
        onSortKeyChange={setCandidateSortKey}
        onExportCsv={() => exportCandidatesCsv(filteredSortedCandidates, screenMeta.strategy || strategy, language, activeResultMarket)}
        canExport={filteredSortedCandidates.length > 0}
      />
      <CandidateComparisonMatrix
        activeFactors={activeFactors}
        candidates={comparedCandidates}
        language={language}
        onRemove={(code) => setComparedCodes((prev) => prev.filter((item) => item !== code))}
        onClear={() => setComparedCodes([])}
      />
      {filteredSortedCandidates.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-surface/70 px-5 py-10 text-center">
          <p className="text-sm font-medium text-foreground">{qcopy.noFilteredCandidates}</p>
          <button
            type="button"
            className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-cyan hover:border-cyan"
            onClick={() => {
              setCandidateQuery('');
              setCandidateRiskFilter('all');
              setCandidateSortKey('default');
            }}
          >
            {qcopy.resetCandidateFilters}
          </button>
        </div>
      ) : (
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[860px] border-collapse text-sm">
          <thead className="whitespace-nowrap bg-surface text-left text-xs text-secondary-text">
            <tr>
              <th className="w-14 px-4 py-3 font-semibold">#</th>
              <th className="px-4 py-3 font-semibold">{copy.code}</th>
              <th className="px-4 py-3 font-semibold">{copy.name}</th>
              <th className="px-4 py-3 font-semibold">{copy.industry}</th>
              <th className="px-4 py-3 font-semibold">{copy.price}</th>
              <th className="px-4 py-3 font-semibold">{copy.change}</th>
              <th className="px-4 py-3 font-semibold">{copy.score}</th>
              <th className="px-4 py-3 font-semibold">{copy.rankingBasis}</th>
              <th className="px-4 py-3 font-semibold">{copy.risk}</th>
              <th className="px-4 py-3 font-semibold">{copy.details}</th>
            </tr>
          </thead>
          <tbody>
            {filteredSortedCandidates.map((item) => {
              const expanded = expandedCode === item.code;
              const isCompared = comparedCodes.includes(item.code);
              const explicitFactorScore = getCandidateExplicitFactorScore(item);
              const factors = getFactorEntries(item, activeFactors);
              const timing = (item.whyNow || []).filter((row) => row.code !== 'awaiting_evidence' && row.text?.trim());
              const developments = timing.filter((row) => row.quality !== 'inferred' && row.source !== 'llm');
              const outlook = timing.filter((row) => row.quality === 'inferred' || row.source === 'llm');
              const summary = getCandidateReason(language, item);
              const showSummary = summary !== copy.noSummary && !item.whySelected?.some((row) => row.text === summary)
                && summary !== item.llmThesis && Boolean(item.whySelected?.length);
              const selectionExplanations = getSelectionExplanations(language, item);
              const selectionQuality = item.whySelected?.length
                ? item.explanationQuality?.whySelected || 'unknown'
                : 'unknown';
              const llmInsightAvailable = hasLlmInsight(item);
              const dsaWarnings = item.dsaContext?.warnings || [];
              const dsaNews = item.dsaNews || [];
              const dsaEvents = item.dsaEvents || [];
              return (
                <Fragment key={`${item.rank}-${item.code}`}>
                  <tr className="border-t border-border align-top transition-colors hover:bg-hover/50">
                    <td className="px-4 py-3 text-secondary-text">{item.rank}</td>
                    <td className="px-4 py-3 font-mono font-semibold text-foreground">{item.code}</td>
                    <td className="px-4 py-3 font-semibold text-foreground">{item.name || '-'}</td>
                    <td className="px-4 py-3 text-secondary-text">{industryName(item.industry, activeResultMarket, language)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-secondary-text">{formatPrice(language, item.price, activeResultMarket)}</td>
                    <td className="px-4 py-3 text-secondary-text">{formatNumber(item.changePct)}%</td>
                    <td className="px-4 py-3 font-bold text-cyan">
                      <div>{formatScore(item.score)}</div>
                      {explicitFactorScore != null ? (
                        <div className="mt-0.5 text-[11px] font-normal text-secondary-text">
                          {qcopy.compareFactorScore} {formatScore(explicitFactorScore)}
                        </div>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-secondary-text">{factorRanking ? copy.factorRanking : formatScore(item.llmScore)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${getRiskClassName(item.riskLevel)}`}>
                        {getRiskLabel(language, item.riskLevel)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          className="text-sm font-semibold text-cyan transition-colors hover:text-foreground"
                          type="button"
                          onClick={() => setExpandedCode(expanded ? null : item.code)}
                        >
                          {expanded ? copy.collapse : copy.expand}
                        </button>
                        <button
                          className={`rounded-md border px-2 py-0.5 text-xs transition-colors ${
                            isCompared
                              ? 'border-cyan/60 bg-cyan/15 font-semibold text-cyan'
                              : 'border-border text-secondary-text hover:border-cyan/50 hover:text-foreground'
                          }`}
                          type="button"
                          aria-pressed={isCompared}
                          onClick={() => toggleCompareCandidate(item.code)}
                        >
                          {isCompared ? qcopy.compareAdded : qcopy.compareAdd}
                        </button>
                      </div>
                    </td>
                  </tr>
                  {expanded ? (
                    <tr className="border-t border-border bg-surface/45">
                      <td colSpan={10} className="px-4 py-4">
                        <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
                          <div className="space-y-3">
                            <div className={timing.length ? "grid gap-3 md:grid-cols-2" : "grid gap-3"}>
                              <div className="rounded-xl border border-cyan/25 bg-cyan/5 px-3 py-2.5">
                                <p className="text-xs font-semibold text-cyan">{copy.whySelected}</p>
                                <ExplanationItems items={selectionExplanations} emptyText={copy.noSelectionEvidence} />
                                {selectionExplanations.length > 0 ? (
                                  <p className="mt-2 text-xs text-secondary-text">{copy.overallQuality}{evidenceLabel(language, selectionQuality)}</p>
                                ) : null}
                              </div>
                              {timing.length > 0 && (
                                <div className="space-y-3 rounded-xl border border-border bg-surface px-3 py-2.5">
                                  {[{ title: copy.whyNow, rows: developments }, { title: copy.outlook, rows: outlook }]
                                    .map(({ title, rows }) => rows.length > 0 && (
                                      <div key={title}>
                                        <p className="text-xs font-semibold text-foreground">{title}</p>
                                        <ExplanationItems items={rows} emptyText={copy.noTimingEvidence} />
                                      </div>
                                    ))}
                                </div>
                              )}
                            </div>
                            {showSummary && (
                              <div>
                                <p className="text-xs font-semibold text-secondary-text">{copy.summary}</p>
                                <p className="mt-1 text-sm leading-6 text-foreground">{factorText(language, summary)}</p>
                              </div>
                            )}
                            <div>
                              <p className="text-xs font-semibold text-secondary-text">{copy.signal}</p>
                              <p className="mt-1 text-sm text-foreground">{getSignal(language, item)}</p>
                              <button
                                className="mt-2 rounded-lg border border-cyan/40 px-3 py-1.5 text-xs font-semibold text-cyan transition-colors hover:bg-cyan/10"
                                type="button"
                                onClick={() => handleAnalyzeCandidate(item)}
                              >
                                {copy.deepAnalysis}
                              </button>
                            </div>
                            {item.dsaAnalysisSummary ? (
                              <div>
                                <p className="text-xs font-semibold text-secondary-text">{copy.enrichedSummary}</p>
                                <p className="mt-1 text-sm leading-6 text-foreground">
                                  {formatEnrichmentSummary(language, item.dsaAnalysisSummary)}
                                </p>
                              </div>
                            ) : null}
                            {llmInsightAvailable ? (
                              <div>
                                <p className="text-xs font-semibold text-secondary-text">{copy.llmInsights}</p>
                                <p className="mt-1 text-sm leading-6 text-foreground">{item.llmThesis || item.reason}</p>
                                <p className="mt-1 text-xs text-secondary-text">
                                  {copy.sector} {item.llmSector || '-'} {copy.themeLabel} {item.llmTheme || '-'} {copy.confidenceLabel} {formatPercent(item.llmConfidence)}
                                </p>
                              </div>
                            ) : null}
                            <div>
                              <p className="text-xs font-semibold text-secondary-text">{copy.riskFlags}</p>
                              <p className="mt-1 text-sm text-foreground">
                                {[...(item.riskFlags || []), ...(item.llmRisks || [])].length
                                  ? [...(item.riskFlags || []), ...(item.llmRisks || [])].join(language === 'en' ? ', ' : '，')
                                  : copy.none}
                              </p>
                            </div>
                            {item.riskSummary ? (
                              <div>
                                <p className="text-xs font-semibold text-secondary-text">{copy.riskSummary}</p>
                                <p className="mt-1 text-sm text-foreground">{item.riskSummary}</p>
                              </div>
                            ) : null}
                          </div>
                          <div className="space-y-3">
                            <div>
                              <p className="text-xs font-semibold text-secondary-text">{copy.factors}</p>
                              <div className="mt-2 grid grid-cols-2 gap-2">
                                {factors.length > 0 ? (
                                  factors.map(([key, value]) => {
                                    const pctWidth = Math.min(100, Math.max(4, Number(value) || 0));
                                    return (
                                      <div key={key} className="rounded-lg border border-border bg-card px-3 py-2">
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="block text-xs text-secondary-text">{getFactorLabel(language, key)}</span>
                                          <span className="font-mono text-sm font-semibold text-foreground">{formatNumber(value)}</span>
                                        </div>
                                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface">
                                          <div
                                            className={`h-full rounded-full ${factorBarColorClass(Number(value) || 0)}`}
                                            style={{ width: `${pctWidth}%` }}
                                          />
                                        </div>
                                      </div>
                                    );
                                  })
                                ) : (
                                  <span className="text-sm text-secondary-text">{copy.noFactors}</span>
                                )}
                              </div>
                            </div>
                            <div>
                              <p className="text-xs font-semibold text-secondary-text">
                                {activeResultMarket === 'us' ? copy.usEstimatedAmount : copy.amount}
                              </p>
                              <p className="mt-1 text-sm text-foreground">{formatAmount(language, item.amount, activeResultMarket)}</p>
                            </div>
                            {item.llmWatchItems?.length ? (
                              <div>
                                <p className="text-xs font-semibold text-secondary-text">{copy.watchItems}</p>
                                <p className="mt-1 text-sm text-foreground">{item.llmWatchItems.join(language === 'en' ? ', ' : '，')}</p>
                              </div>
                            ) : null}
                            {item.llmCatalysts?.length && !outlook.some((row) => row.code === 'llm_catalyst') ? (
                              <div>
                                <p className="text-xs font-semibold text-secondary-text">{copy.catalysts}</p>
                                <p className="mt-1 text-sm text-foreground">{item.llmCatalysts.join(language === 'en' ? ', ' : '，')}</p>
                              </div>
                            ) : null}
                            {dsaNews.length > 0 && (
                              <div>
                                <p className="text-xs font-semibold text-secondary-text">{copy.relatedNews}</p>
                                <ul className="mt-1 space-y-1 text-sm text-foreground">
                                  {dsaNews.slice(0, 3).map((newsItem, newsIndex) => (
                                    <li key={`${item.code}-dsa-news-${newsIndex}`}>
                                      {newsItem.title || newsItem.snippet || '-'}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                            {dsaEvents.length > 0 && (
                              <div>
                                <p className="text-xs font-semibold text-secondary-text">{copy.events}</p>
                                <ul className="mt-1 space-y-1 text-sm text-foreground">
                                  {dsaEvents.slice(0, 3).map((eventItem, eventIndex) => (
                                    <li key={`${item.code}-dsa-event-${eventIndex}`}>
                                      {eventItem.title || eventItem.snippet || '-'}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                            {dsaWarnings.length > 0 ? (
                              <div>
                                <p className="text-xs font-semibold text-secondary-text">{copy.enrichmentNotices}</p>
                                <p className="mt-1 text-sm text-secondary-text">{dsaWarnings.join(language === 'en' ? ', ' : '，')}</p>
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      )}
      </>
    )}
    </section>
  ) : null
);
