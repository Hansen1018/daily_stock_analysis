import type React from 'react';
import type { NavigateFunction } from 'react-router-dom';
import { BarChart3 } from 'lucide-react';
import type { ParsedApiError } from '../../api/error';
import type { UseWatchlistReturn } from '../../hooks/useWatchlist';
import type { UiTextKey, UiTextParams } from '../../i18n/uiText';
import type { AnalysisReport, HistoryItem, StockHistoryFilters, StockHistoryRange } from '../../types/analysis';
import { Button, InlineAlert } from '../../components/common';
import { DashboardStateBlock } from '../../components/dashboard';
import { StockHistoryTrendDrawer } from '../../components/history';
import { ReportSummary } from '../../components/report/ReportSummary';
import { HomeEmptyState } from './HomeEmptyState';

export interface HomeDashboardContentProps {
  marketReviewReport: string | null;
  isLoadingReport: boolean;
  selectedReport: AnalysisReport | null;
  isHistoryTrendOpen: boolean;
  isHistoryTrendUnavailable: boolean;
  isLoadingStockHistory: boolean;
  isLoadingMoreStockHistory: boolean;
  stockHistoryError: ParsedApiError | null;
  stockHistoryFilters: StockHistoryFilters;
  stockHistoryHasMore: boolean;
  stockHistoryItems: HistoryItem[];
  stockHistoryPage1Items: HistoryItem[];
  stockHistoryTotal: number;
  isMarketReviewHistoryReport: boolean;
  isSubmittingMarketReview: boolean;
  isAnalyzing: boolean;
  showSamplePreview: boolean;
  setupNeedsAction: boolean;
  hasLegacyHistoryEntries: boolean;
  sampleReport: AnalysisReport;
  handleReanalyze: () => void;
  handleAskFollowUp: () => void;
  handleTriggerMarketReview: () => Promise<void>;
  openHistoryTrend: () => Promise<void>;
  closeHistoryTrend: () => void;
  openMarkdownDrawer: () => void;
  handleHistoryItemClick: (recordId: number) => void;
  setStockHistoryRange: (range: StockHistoryRange) => Promise<void>;
  loadMoreStockHistory: () => Promise<void>;
  openHistoryRunFlow: (recordId: number) => void;
  setSamplePreviewOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setQuery: (query: string) => void;
  handleSubmitAnalysis: (
    stockCode?: string,
    stockName?: string,
    selectionSource?: 'manual' | 'autocomplete' | 'import' | 'image',
    analysisSkills?: string[],
    originalQueryOverride?: string,
  ) => void;
  navigate: NavigateFunction;
  watchlistState: UseWatchlistReturn;
  t: (key: UiTextKey, params?: UiTextParams) => string;
}

export const HomeDashboardContent: React.FC<HomeDashboardContentProps> = ({
  marketReviewReport,
  isLoadingReport,
  selectedReport,
  isHistoryTrendOpen,
  isHistoryTrendUnavailable,
  isLoadingStockHistory,
  isLoadingMoreStockHistory,
  stockHistoryError,
  stockHistoryFilters,
  stockHistoryHasMore,
  stockHistoryItems,
  stockHistoryPage1Items,
  stockHistoryTotal,
  isMarketReviewHistoryReport,
  isSubmittingMarketReview,
  isAnalyzing,
  showSamplePreview,
  setupNeedsAction,
  hasLegacyHistoryEntries,
  sampleReport,
  handleReanalyze,
  handleAskFollowUp,
  handleTriggerMarketReview,
  openHistoryTrend,
  closeHistoryTrend,
  openMarkdownDrawer,
  handleHistoryItemClick,
  setStockHistoryRange,
  loadMoreStockHistory,
  openHistoryRunFlow,
  setSamplePreviewOpen,
  setQuery,
  handleSubmitAnalysis,
  navigate,
  watchlistState,
  t,
}) => (
  <>
            {!marketReviewReport && isLoadingReport ? (
              <div className="flex h-full flex-col items-center justify-center">
                <DashboardStateBlock title={t('home.loadingReport')} loading />
              </div>
            ) : !marketReviewReport && selectedReport ? (
              <div className={isHistoryTrendOpen ? 'max-w-6xl space-y-4 pb-8' : 'max-w-4xl space-y-4 pb-8'}>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {!isMarketReviewHistoryReport ? (
                    <>
                      <Button
                        variant="home-action-ai"
                        size="sm"
                        disabled={isAnalyzing || selectedReport.meta.id === undefined}
                        onClick={handleReanalyze}
                      >
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                        {t('home.reanalyze')}
                      </Button>
                      <Button
                        variant="home-action-ai"
                        size="sm"
                        disabled={selectedReport.meta.id === undefined}
                        onClick={handleAskFollowUp}
                      >
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                        </svg>
                        {t('home.askAi')}
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="home-action-ai"
                      size="sm"
                      disabled={isSubmittingMarketReview}
                      isLoading={isSubmittingMarketReview}
                      loadingText={t('home.submitMarketReview')}
                      onClick={() => void handleTriggerMarketReview()}
                    >
                      <BarChart3 className="h-4 w-4" />
                      {t('home.rerunMarketReview')}
                    </Button>
                  )}
                  <Button
                    variant="home-action-ai"
                    size="sm"
                    disabled={selectedReport.meta.id === undefined || isHistoryTrendUnavailable}
                    className={isHistoryTrendOpen ? 'border-primary/70 bg-primary/15 text-primary shadow-glow-cyan' : undefined}
                    onClick={() => {
                      if (isHistoryTrendOpen) {
                        closeHistoryTrend();
                        return;
                      }
                      void openHistoryTrend();
                    }}
                  >
                    <BarChart3 className="h-4 w-4" />
                    {t('home.historyTrend')}
                  </Button>
                  <Button
                    variant="home-action-ai"
                    size="sm"
                    disabled={selectedReport.meta.id === undefined}
                    onClick={openMarkdownDrawer}
                  >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    {t('home.fullReport')}
                  </Button>
                </div>
                {isHistoryTrendOpen ? (
                  <StockHistoryTrendDrawer
                    key={`stock-history-${selectedReport.meta.id}`}
                    report={selectedReport}
                    items={stockHistoryItems}
                    deltaItems={stockHistoryPage1Items}
                    total={stockHistoryTotal}
                    hasMore={stockHistoryHasMore}
                    isLoading={isLoadingStockHistory}
                    isLoadingMore={isLoadingMoreStockHistory}
                    error={stockHistoryError}
                    filters={stockHistoryFilters}
                    onClose={closeHistoryTrend}
                    onRangeChange={(range) => void setStockHistoryRange(range)}
                    onLoadMore={() => void loadMoreStockHistory()}
                    onSelectRecord={handleHistoryItemClick}
                    onRetry={() => void openHistoryTrend()}
                  />
                ) : (
                  <ReportSummary
                    data={selectedReport}
                    isHistory
                    onOpenRunFlow={openHistoryRunFlow}
                    watchlist={{
                      isInWatchlist: watchlistState.isInWatchlist,
                      onToggle: watchlistState.toggleWatchlist,
                      isActioning: watchlistState.isActioning,
                      actionMessage: watchlistState.actionMessage,
                    }}
                  />
                )}
              </div>
            ) : !marketReviewReport && showSamplePreview ? (
              <div className="max-w-4xl space-y-4 pb-8">
                <InlineAlert
                  variant="info"
                  title={t('home.sampleBannerTitle')}
                  message={t('home.sampleBannerMessage')}
                  action={(
                    <div className="flex flex-wrap items-center gap-2">
                      {setupNeedsAction ? (
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          onClick={() => navigate('/settings')}
                        >
                          {t('home.openSettings')}
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setSamplePreviewOpen(false)}
                      >
                        {t('home.closeSamplePreview')}
                      </Button>
                    </div>
                  )}
                  className="rounded-xl px-3 py-2 text-xs shadow-none"
                />
                <ReportSummary data={sampleReport} />
              </div>
            ) : !marketReviewReport ? (
              <HomeEmptyState
                t={t}
                setupNeedsAction={setupNeedsAction}
                hasLegacyHistoryEntries={hasLegacyHistoryEntries}
                isAnalyzing={isAnalyzing}
                onOpenSettings={() => navigate('/settings')}
                onPreviewSample={() => setSamplePreviewOpen(true)}
                onQuickTry={(code, label) => {
                  setQuery(code);
                  handleSubmitAnalysis(code, label, 'manual', undefined, code);
                }}
              />
            ) : null}
  </>
);
