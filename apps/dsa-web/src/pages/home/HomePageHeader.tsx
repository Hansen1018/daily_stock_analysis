import type React from 'react';
import { BarChart3, History, SlidersHorizontal } from 'lucide-react';
import type { SkillInfo } from '../../api/agent';
import type { UiLanguage, UiTextKey, UiTextParams } from '../../i18n/uiText';
import type { MarketReviewRegion } from '../../types/analysis';
import { Button } from '../../components/common';
import { Checkbox } from '../../components/ui/checkbox';
import { StockAutocomplete } from '../../components/StockAutocomplete';
import { MarketReviewRegionSelector } from '../../components/market-review/MarketReviewRegionSelector';
import { StrategyPickerMenu, type StrategyOptionItem } from '../../components/strategy';

export interface HomePageHeaderProps {
  analysisSkills: SkillInfo[];
  cancelPendingDeepLink: (options?: { keepEmptyScopeLock?: boolean }) => void;
  closeStrategyMenu: (restoreFocus?: boolean) => void;
  handleStrategyButtonClick: () => void;
  handleStrategyButtonKeyDown: (event: React.KeyboardEvent<HTMLButtonElement>) => void;
  handleSubmitAnalysis: (
    stockCode?: string,
    stockName?: string,
    selectionSource?: 'manual' | 'autocomplete' | 'import' | 'image',
    analysisSkills?: string[],
    originalQueryOverride?: string,
  ) => void;
  handleTriggerMarketReview: () => Promise<void>;
  isAnalyzing: boolean;
  isSubmittingMarketReview: boolean;
  localizedInputError: string | null | undefined;
  marketReviewRegionOverride: MarketReviewRegion[] | undefined;
  notify: boolean;
  query: string;
  selectStrategy: (strategyId: string) => void;
  selectedStrategy: Pick<StrategyOptionItem, 'name'> | undefined;
  selectedStrategyId: string;
  setMarketReviewRegionOverride: React.Dispatch<React.SetStateAction<MarketReviewRegion[] | undefined>>;
  setNotify: (notify: boolean) => void;
  setQuery: (query: string) => void;
  setSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setStrategyInitialFocus: React.Dispatch<React.SetStateAction<'selected' | 'first' | 'last' | null>>;
  setStrategyMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  strategyButtonRef: React.RefObject<HTMLButtonElement | null>;
  strategyInitialFocus: 'selected' | 'first' | 'last' | null;
  strategyMenuOpen: boolean;
  strategyMenuRef: React.RefObject<HTMLDivElement | null>;
  strategyOptions: StrategyOptionItem[];
  t: (key: UiTextKey, params?: UiTextParams) => string;
  uiLanguage: UiLanguage;
}

export const HomePageHeader: React.FC<HomePageHeaderProps> = ({
  analysisSkills,
  cancelPendingDeepLink,
  closeStrategyMenu,
  handleStrategyButtonClick,
  handleStrategyButtonKeyDown,
  handleSubmitAnalysis,
  handleTriggerMarketReview,
  isAnalyzing,
  isSubmittingMarketReview,
  localizedInputError,
  marketReviewRegionOverride,
  notify,
  query,
  selectStrategy,
  selectedStrategy,
  selectedStrategyId,
  setMarketReviewRegionOverride,
  setNotify,
  setQuery,
  setSidebarOpen,
  setStrategyInitialFocus,
  setStrategyMenuOpen,
  strategyButtonRef,
  strategyInitialFocus,
  strategyMenuOpen,
  strategyMenuRef,
  strategyOptions,
  t,
  uiLanguage,
}) => (
          <header className="relative z-30 flex min-w-0 flex-shrink-0 items-center overflow-visible px-3 py-3 md:px-4 md:py-4">
            <div className="flex min-w-0 flex-1 flex-col gap-2.5 md:flex-row md:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <button
                  onClick={() => setSidebarOpen(true)}
                  className="md:hidden -ml-1 inline-flex flex-shrink-0 items-center gap-1 rounded-lg px-1.5 py-1 text-xs text-secondary-text transition-colors hover:bg-hover hover:text-foreground"
                  aria-label={t('home.historyButton')}
                >
                  <History className="h-4 w-4" aria-hidden="true" />
                  <span aria-hidden="true">{t('home.historyButton')}</span>
                </button>
                <div className="relative min-w-0 flex-1">
                  <StockAutocomplete
                    value={query}
                    onChange={(nextQuery) => {
                      cancelPendingDeepLink({ keepEmptyScopeLock: true });
                      setQuery(nextQuery);
                    }}
                    onSubmit={(stockCode, stockName, selectionSource) => {
                      handleSubmitAnalysis(stockCode, stockName, selectionSource);
                    }}
                    placeholder={t('home.placeholder')}
                    disabled={isAnalyzing}
                    className={localizedInputError ? 'border-danger/50' : undefined}
                  />
                </div>
                {analysisSkills.length > 0 ? (
                  <div ref={strategyMenuRef} className="relative flex-shrink-0">
                    <button
                      ref={strategyButtonRef}
                      id="strategy-menu-button"
                      type="button"
                      aria-haspopup="menu"
                      aria-expanded={strategyMenuOpen}
                      aria-controls={strategyMenuOpen ? 'strategy-menu' : undefined}
                      onClick={handleStrategyButtonClick}
                      onKeyDown={handleStrategyButtonKeyDown}
                      disabled={isAnalyzing}
                      className="home-surface-button flex h-10 max-w-[8.5rem] items-center gap-1.5 rounded-xl px-3 text-xs text-foreground disabled:cursor-not-allowed disabled:opacity-60 sm:max-w-[11rem]"
                    >
                      <SlidersHorizontal className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
                      <span className="truncate">{selectedStrategy?.name || t('home.strategy')}</span>
                    </button>
                    {strategyMenuOpen ? (
                      <StrategyPickerMenu
                        options={strategyOptions}
                        selectedId={selectedStrategyId}
                        language={uiLanguage}
                        onSelect={selectStrategy}
                        onClose={() => closeStrategyMenu(true)}
                        onTabClose={() => {
                          setStrategyMenuOpen(false);
                          setStrategyInitialFocus(null);
                        }}
                        initialFocusTarget={strategyInitialFocus}
                        menuId="strategy-menu"
                        labelledBy="strategy-menu-button"
                        className="absolute right-0 top-11 z-[120]"
                      />
                    ) : null}
                  </div>
                ) : null}
              </div>
              <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                <MarketReviewRegionSelector
                  value={marketReviewRegionOverride}
                  disabled={isSubmittingMarketReview}
                  onChange={setMarketReviewRegionOverride}
                />
                <label className="flex h-10 flex-shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-subtle bg-surface/60 px-3 text-xs text-secondary-text select-none transition-colors hover:border-subtle-hover hover:text-foreground has-disabled:cursor-not-allowed has-disabled:opacity-50">
                  <Checkbox
                    checked={notify}
                    disabled={isSubmittingMarketReview}
                    onCheckedChange={(checked) => setNotify(checked === true)}
                    aria-label={t('home.notify')}
                    className="h-3.5 w-3.5 border-border"
                  />
                  {t('home.notify')}
                </label>
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  isLoading={isSubmittingMarketReview}
                  loadingText={t('home.submitMarketReview')}
                  onClick={() => void handleTriggerMarketReview()}
                  className="h-10 flex-1 whitespace-nowrap md:flex-none"
                >
                  <BarChart3 className="h-4 w-4" aria-hidden="true" />
                  {t('home.marketReview')}
                </Button>
                <button
                  type="button"
                  onClick={() => handleSubmitAnalysis()}
                  disabled={!query || isAnalyzing}
                  className="btn-primary flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap md:flex-none"
                >
                  {isAnalyzing ? (
                    <>
                      <svg className="h-3.5 w-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      {t('home.analyzing')}
                    </>
                  ) : (
                    t('home.analyze')
                  )}
                </button>
              </div>
            </div>
          </header>
);
