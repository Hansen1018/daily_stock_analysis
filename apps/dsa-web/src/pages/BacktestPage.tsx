import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { backtestApi } from '../api/backtest';
import type { ParsedApiError } from '../api/error';
import { getParsedApiError } from '../api/error';
import { useUiLanguage } from '../contexts/UiLanguageContext';
import { BACKTEST_QUANT_TEXT } from '../locales/backtestQuantText';
import { BACKTEST_PHASE_FILTER_OPTIONS, BACKTEST_TEXT } from '../locales/featureText';
import type {
  BacktestResultItem,
  BacktestRunResponse,
  PerformanceMetrics,
  BacktestPhaseFilter,
} from '../types/backtest';
import { buildDecisionActionLabelMap } from '../utils/decisionAction';
import { type AppliedBacktestFilters, normalizeBacktestCode, parseEvalWindowDays, classifySimulatedPnl } from './backtest/backtestPageUtils';
import { BacktestPageHeader } from './backtest/BacktestPageHeader';
import { BacktestPerformanceSidebar } from './backtest/BacktestPerformanceSidebar';
import { BacktestResultsSection } from './backtest/BacktestResultsSection';


const BacktestPage: React.FC = () => {
  const { language, t } = useUiLanguage();
  const text = BACKTEST_TEXT[language];
  const qt = BACKTEST_QUANT_TEXT[language];
  const phaseFilterOptions = BACKTEST_PHASE_FILTER_OPTIONS[language];
  const actionLabels = buildDecisionActionLabelMap(t);

  // Set page title
  useEffect(() => {
    document.title = text.documentTitle;
  }, [text.documentTitle]);

  // Input state
  const [codeFilter, setCodeFilter] = useState('');
  const [analysisDateFrom, setAnalysisDateFrom] = useState('');
  const [analysisDateTo, setAnalysisDateTo] = useState('');
  const [phaseFilter, setPhaseFilter] = useState<BacktestPhaseFilter>('all');
  const [evalDays, setEvalDays] = useState('');
  const [forceRerun, setForceRerun] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [runResult, setRunResult] = useState<BacktestRunResponse | null>(null);
  const [runError, setRunError] = useState<ParsedApiError | null>(null);
  const [resultsRefreshError, setResultsRefreshError] = useState<ParsedApiError | null>(null);
  const [paginationError, setPaginationError] = useState<ParsedApiError | null>(null);
  const [perfError, setPerfError] = useState<ParsedApiError | null>(null);
  const pageError = paginationError ?? resultsRefreshError ?? perfError;

  // Results state
  const [results, setResults] = useState<BacktestResultItem[]>([]);
  const [totalResults, setTotalResults] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoadingResults, setIsLoadingResults] = useState(false);
  const [outcomeFilter, setOutcomeFilter] = useState<'all' | 'win' | 'loss' | 'neutral'>('all');
  const [sortBy, setSortBy] = useState<'default' | 'sim_desc' | 'sim_asc' | 'stock_desc'>('default');
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});
  const pageSize = 20;

  // Performance state
  const [overallPerf, setOverallPerf] = useState<PerformanceMetrics | null>(null);
  const [stockPerf, setStockPerf] = useState<PerformanceMetrics | null>(null);
  const [isLoadingPerf, setIsLoadingPerf] = useState(false);
  const [appliedFilters, setAppliedFilters] = useState<AppliedBacktestFilters>({ phase: 'all' });
  const mountedRef = useRef(true);
  const resultsRequestIdRef = useRef(0);
  const perfRequestIdRef = useRef(0);
  const evalDaysEditedRef = useRef(false);
  const effectiveWindowDays = appliedFilters.windowDays;
  const isNextDayValidation = effectiveWindowDays === 1;
  const showNextDayActualColumns = isNextDayValidation;

  const outcomeCounts = useMemo(() => {
    const counts = { all: results.length, win: 0, loss: 0, neutral: 0 };
    for (const row of results) {
      const bucket = classifySimulatedPnl(row);
      if (bucket === 'win') counts.win += 1;
      else if (bucket === 'loss') counts.loss += 1;
      else if (bucket === 'neutral') counts.neutral += 1;
    }
    return counts;
  }, [results]);

  const filteredSortedResults = useMemo(() => {
    const filtered = outcomeFilter === 'all'
      ? results
      : results.filter((row) => classifySimulatedPnl(row) === outcomeFilter);
    if (sortBy === 'default') return filtered;
    const copy = [...filtered];
    copy.sort((a, b) => {
      if (sortBy === 'sim_desc') {
        return (b.simulatedReturnPct ?? Number.NEGATIVE_INFINITY) - (a.simulatedReturnPct ?? Number.NEGATIVE_INFINITY);
      }
      if (sortBy === 'sim_asc') {
        return (a.simulatedReturnPct ?? Number.POSITIVE_INFINITY) - (b.simulatedReturnPct ?? Number.POSITIVE_INFINITY);
      }
      return (b.actualReturnPct ?? Number.NEGATIVE_INFINITY) - (a.actualReturnPct ?? Number.NEGATIVE_INFINITY);
    });
    return copy;
  }, [results, outcomeFilter, sortBy]);

  const toggleRowExpand = (historyId: number) => {
    setExpandedIds((prev) => ({ ...prev, [historyId]: !prev[historyId] }));
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      resultsRequestIdRef.current += 1;
      perfRequestIdRef.current += 1;
    };
  }, []);

  // Fetch results
  const fetchResults = useCallback(async (
    page = 1,
    code?: string,
    windowDays?: number,
    startDate?: string,
    endDate?: string,
    phase?: BacktestPhaseFilter,
    options?: { isPagination?: boolean },
  ) => {
    const requestId = ++resultsRequestIdRef.current;
    const isPagination = Boolean(options?.isPagination);
    setIsLoadingResults(true);
    try {
      const response = await backtestApi.getResults({
        code: code || undefined,
        evalWindowDays: windowDays,
        analysisDateFrom: startDate || undefined,
        analysisDateTo: endDate || undefined,
        analysisPhase: phase && phase !== 'all' ? phase : undefined,
        page,
        limit: pageSize,
      });
      if (!mountedRef.current || requestId !== resultsRequestIdRef.current) {
        return;
      }
      setResults(response.items);
      setExpandedIds({});
      setTotalResults(response.total);
      setCurrentPage(response.page);
      setAppliedFilters({
        code,
        windowDays,
        analysisDateFrom: startDate || undefined,
        analysisDateTo: endDate || undefined,
        phase: phase ?? 'all',
      });
      if (isPagination) {
        setPaginationError(null);
      } else {
        setOutcomeFilter('all');
        setResultsRefreshError(null);
        setPaginationError(null);
      }
    } catch (err) {
      if (!mountedRef.current || requestId !== resultsRequestIdRef.current) {
        return;
      }
      console.error('Failed to fetch backtest results:', err);
      const parsedErr = getParsedApiError(err);
      if (isPagination) {
        setPaginationError(parsedErr);
      } else {
        setResultsRefreshError(parsedErr);
        setPaginationError(null);
      }
    } finally {
      if (mountedRef.current && requestId === resultsRequestIdRef.current) {
        setIsLoadingResults(false);
      }
    }
  }, []);

  // Fetch performance
  const fetchPerformance = useCallback((
    code?: string,
    windowDays?: number,
    startDate?: string,
    endDate?: string,
    phase?: BacktestPhaseFilter,
  ) => {
    const requestId = ++perfRequestIdRef.current;
    const params = {
      evalWindowDays: windowDays,
      analysisDateFrom: startDate || undefined,
      analysisDateTo: endDate || undefined,
      analysisPhase: phase && phase !== 'all' ? phase : undefined,
    };
    setIsLoadingPerf(true);
    let pending = code ? 2 : 1;
    let overallError: ParsedApiError | null = null;
    let stockError: ParsedApiError | null = null;
    if (!code) {
      setStockPerf(null);
    }

    const markSettled = () => {
      if (!mountedRef.current || requestId !== perfRequestIdRef.current) {
        return;
      }
      setPerfError(overallError ?? stockError);
      pending -= 1;
      if (pending === 0) {
        setIsLoadingPerf(false);
      }
    };

    void backtestApi.getOverallPerformance(params).then(
      (overallValue) => {
        if (!mountedRef.current || requestId !== perfRequestIdRef.current) {
          return;
        }
        setOverallPerf(overallValue);
        overallError = null;
        markSettled();
      },
      (reason) => {
        if (!mountedRef.current || requestId !== perfRequestIdRef.current) {
          return;
        }
        console.error('Failed to fetch overall performance:', reason);
        overallError = getParsedApiError(reason);
        markSettled();
      },
    );

    if (code) {
      void backtestApi.getStockPerformance(code, params).then(
        (stockValue) => {
          if (!mountedRef.current || requestId !== perfRequestIdRef.current) {
            return;
          }
          setStockPerf(stockValue);
          stockError = null;
          markSettled();
        },
        (reason) => {
          if (!mountedRef.current || requestId !== perfRequestIdRef.current) {
            return;
          }
          console.error('Failed to fetch stock performance:', reason);
          setStockPerf(null);
          stockError = getParsedApiError(reason);
          markSettled();
        },
      );
    }
  }, []);

  // Initial load — fetch performance first, then filter results by its window
  useEffect(() => {
    const initRequestId = ++perfRequestIdRef.current;
    const init = async () => {
      setIsLoadingPerf(true);
      let windowDays: number | undefined;
      try {
        // Get latest performance (unfiltered returns most recent summary)
        const overall = await backtestApi.getOverallPerformance();
        if (!mountedRef.current || initRequestId !== perfRequestIdRef.current) {
          return;
        }
        setOverallPerf(overall);
        setPerfError(null);
        // Use the summary's eval_window_days to filter results consistently
        windowDays = overall?.evalWindowDays;
        if (windowDays && !evalDaysEditedRef.current) {
          setEvalDays((current) => current || String(windowDays));
        }
      } catch (err) {
        if (!mountedRef.current || initRequestId !== perfRequestIdRef.current) {
          return;
        }
        console.error('Failed to fetch initial performance:', err);
        setPerfError(getParsedApiError(err));
      } finally {
        if (mountedRef.current && initRequestId === perfRequestIdRef.current) {
          setIsLoadingPerf(false);
        }
      }

      if (!mountedRef.current || initRequestId !== perfRequestIdRef.current) {
        return;
      }
      await fetchResults(1, undefined, windowDays, undefined, undefined, 'all');
    };
    void init();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Run backtest
  const handleRun = async () => {
    setIsRunning(true);
    setRunResult(null);
    setRunError(null);
    try {
      const code = normalizeBacktestCode(codeFilter);
      const requestedEvalWindowDays = parseEvalWindowDays(evalDays);
      const dateFrom = analysisDateFrom || undefined;
      const dateTo = analysisDateTo || undefined;
      const response = await backtestApi.run({
        code,
        force: forceRerun || undefined,
        minAgeDays: forceRerun ? 0 : undefined,
        evalWindowDays: requestedEvalWindowDays,
        analysisDateFrom: dateFrom,
        analysisDateTo: dateTo,
      });
      if (!mountedRef.current) {
        return;
      }
      setRunResult(response);
      const effectiveEvalWindowDays =
        response.appliedEvalWindowDays
        ?? requestedEvalWindowDays
        ?? parseEvalWindowDays(evalDays)
        ?? overallPerf?.evalWindowDays;
      if (effectiveEvalWindowDays != null) {
        evalDaysEditedRef.current = true;
        setEvalDays(String(effectiveEvalWindowDays));
      }
      // Refresh data with same eval_window_days; currentPage and appliedFilters commit when results resolve.
      void fetchResults(1, code, effectiveEvalWindowDays, dateFrom, dateTo, phaseFilter);
      void fetchPerformance(code, effectiveEvalWindowDays, dateFrom, dateTo, phaseFilter);
    } catch (err) {
      if (!mountedRef.current) {
        return;
      }
      setRunError(getParsedApiError(err));
    } finally {
      if (mountedRef.current) {
        setIsRunning(false);
      }
    }
  };

  // Filter by code
  const handleFilter = () => {
    const code = normalizeBacktestCode(codeFilter);
    const requestedWindowDays = parseEvalWindowDays(evalDays);
    const dateFrom = analysisDateFrom || undefined;
    const dateTo = analysisDateTo || undefined;
    const phase = phaseFilter;
    void fetchResults(1, code, requestedWindowDays, dateFrom, dateTo, phase);
    void fetchPerformance(code, requestedWindowDays, dateFrom, dateTo, phase);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleFilter();
    }
  };

  const handleShowNextDay = () => {
    const code = normalizeBacktestCode(codeFilter);
    const dateFrom = analysisDateFrom || undefined;
    const dateTo = analysisDateTo || undefined;
    evalDaysEditedRef.current = true;
    setEvalDays('1');
    void fetchResults(1, code, 1, dateFrom, dateTo, phaseFilter);
    void fetchPerformance(code, 1, dateFrom, dateTo, phaseFilter);
  };

  // Pagination
  const totalPages = Math.ceil(totalResults / pageSize);
  const handlePageChange = (page: number) => {
    const windowDays = appliedFilters.windowDays;
    void fetchResults(
      page,
      appliedFilters.code,
      windowDays,
      appliedFilters.analysisDateFrom,
      appliedFilters.analysisDateTo,
      appliedFilters.phase,
      { isPagination: true },
    );
  };

  return (
    <div className="mx-auto flex min-h-full w-full max-w-7xl flex-col rounded-[1.5rem] bg-transparent px-4 pb-8 pt-4 md:px-6 lg:px-8">
      <h1 className="sr-only">{t('layout.route.backtest.title')}</h1>
      {/* Header */}
      <BacktestPageHeader
        analysisDateFrom={analysisDateFrom}
        analysisDateTo={analysisDateTo}
        codeFilter={codeFilter}
        evalDays={evalDays}
        evalDaysEditedRef={evalDaysEditedRef}
        forceRerun={forceRerun}
        handleFilter={handleFilter}
        handleKeyDown={handleKeyDown}
        handleRun={handleRun}
        handleShowNextDay={handleShowNextDay}
        isLoadingPerf={isLoadingPerf}
        isLoadingResults={isLoadingResults}
        isNextDayValidation={isNextDayValidation}
        isRunning={isRunning}
        language={language}
        phaseFilter={phaseFilter}
        phaseFilterOptions={phaseFilterOptions}
        runError={runError}
        runResult={runResult}
        setAnalysisDateFrom={setAnalysisDateFrom}
        setAnalysisDateTo={setAnalysisDateTo}
        setCodeFilter={setCodeFilter}
        setEvalDays={setEvalDays}
        setForceRerun={setForceRerun}
        setPhaseFilter={setPhaseFilter}
        text={text}
      />

      {/* Main content */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden p-3 lg:flex-row">
        {/* Left sidebar - Performance */}
        <BacktestPerformanceSidebar
          codeFilter={codeFilter}
          isLoadingPerf={isLoadingPerf}
          language={language}
          overallPerf={overallPerf}
          stockPerf={stockPerf}
          text={text}
        />

        {/* Right content - Results table */}
        <BacktestResultsSection
          actionLabels={actionLabels}
          appliedFilters={appliedFilters}
          currentPage={currentPage}
          effectiveWindowDays={effectiveWindowDays}
          expandedIds={expandedIds}
          filteredSortedResults={filteredSortedResults}
          handlePageChange={handlePageChange}
          isLoadingPerf={isLoadingPerf}
          isLoadingResults={isLoadingResults}
          isNextDayValidation={isNextDayValidation}
          language={language}
          outcomeCounts={outcomeCounts}
          outcomeFilter={outcomeFilter}
          overallPerf={overallPerf}
          pageError={pageError}
          phaseFilterOptions={phaseFilterOptions}
          qt={qt}
          results={results}
          setOutcomeFilter={setOutcomeFilter}
          setSortBy={setSortBy}
          showNextDayActualColumns={showNextDayActualColumns}
          sortBy={sortBy}
          stockPerf={stockPerf}
          text={text}
          toggleRowExpand={toggleRowExpand}
          totalPages={totalPages}
          totalResults={totalResults}
        />
      </div>
    </div>
  );
};

export default BacktestPage;
