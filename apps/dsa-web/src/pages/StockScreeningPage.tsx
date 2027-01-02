import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { screeningApi, type ScreeningCandidate, type ScreeningHotspotDetail, type ScreeningHotspot, type ScreeningRunSummary, type ScreeningScreenResponse, type ScreeningScreenTaskStatus, type ScreeningStrategy } from '../api/screening';
import { getParsedApiError } from '../api/error';
import { useUiLanguage } from '../contexts/UiLanguageContext';
import { SCREENING_TEXT, screeningText } from '../locales/screening';
import { SCREENING_QUANT_TEXT } from '../locales/screeningQuantText';
import { compareNullableDesc, getCandidateExplicitFactorScore, getCandidateFactorValue, normalizeFactorKey, type CandidateRiskFilter, type CandidateSortKey } from '../utils/screeningQuant';
import { AppPage } from '../components/common';
import { AnalysisFlowNav } from '../components/layout/AnalysisFlowNav';

import { MARKET_ORDER, getStrategyMarkets, pickStrategyForMarket, SCREEN_TASK_POLL_INTERVAL_MS, formatStrategyCategory, type PersistedScreenTask, readPersistedScreenTask, persistScreenTask, clearPersistedScreenTask, isUnrecoverableScreenTaskError, formatRecoverableScreenTaskPollingError, industryName, getScreenMessages, isRunningScreenTask, formatScreenTaskFailure, formatHotspotEmptyMessage, buildHotspotPreviewDetail, stripHotspotSearchAugmentation, stripHotspotSearchAugmentationByTopic, useScreeningMessage, formatScreeningApiError, formatScreenTaskMessage } from './screening/screeningPageUtils';
import { StockScreeningPageHeader } from './screening/StockScreeningPageHeader';
import { StockScreeningStatusSection } from './screening/StockScreeningStatusSection';
import { StockScreeningMarketSection } from './screening/StockScreeningMarketSection';
import { StockScreeningFormSection } from './screening/StockScreeningFormSection';
import { StockScreeningProgressSection } from './screening/StockScreeningProgressSection';
import { StockScreeningResultsSection } from './screening/StockScreeningResultsSection';
import { StockScreeningHistorySection } from './screening/StockScreeningHistorySection';


const StockScreeningPage: React.FC = () => {
  const { language } = useUiLanguage();
  const navigate = useNavigate();
  const [restoredTask] = useState<PersistedScreenTask | null>(() => readPersistedScreenTask());
  const [statusState, setStatusState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [statusError, setStatusError] = useScreeningMessage(language);
  const [statusAttempt, setStatusAttempt] = useState(0);
  const [enabled, setEnabled] = useState(false);
  const [available, setAvailable] = useState(false);
  const [market, setMarket] = useState(restoredTask?.market || 'cn');
  const marketRef = useRef(market);
  marketRef.current = market;
  const [supportedMarkets, setSupportedMarkets] = useState<string[] | null>(null);
  const [strategy, setStrategy] = useState(restoredTask?.strategy || 'dual_low');
  const [strategies, setStrategies] = useState<ScreeningStrategy[]>([]);
  const [maxResults, setMaxResults] = useState(restoredTask?.maxResults || 3);
  const [candidates, setCandidates] = useState<ScreeningCandidate[]>([]);
  const [hotspots, setHotspots] = useState<ScreeningHotspot[]>([]);
  const [hotspotsUpdatedAt, setHotspotsUpdatedAt] = useState<string | null>(null);
  const [hotspotsExpanded, setHotspotsExpanded] = useState(false);
  const [selectedHotspotTopic, setSelectedHotspotTopic] = useState<string | null>(null);
  const selectedHotspotTopicRef = useRef<string | null>(null);
  const hotspotListRequestIdRef = useRef(0);
  const hotspotDetailRequestIdRef = useRef(0);
  const hotspotDetailsByTopicRef = useRef<Record<string, ScreeningHotspotDetail>>({});
  const historyRunRequestIdRef = useRef(0);
  const hotspotsAutoLoadedRef = useRef(false);
  const [hotspotDetail, setHotspotDetail] = useState<ScreeningHotspotDetail | null>(null);
  const [loadingHotspotDetail, setLoadingHotspotDetail] = useState(false);
  const [searchingHotspotNews, setSearchingHotspotNews] = useState(false);
  const [hotspotDetailError, setHotspotDetailError] = useScreeningMessage(language);
  const [loadingHotspots, setLoadingHotspots] = useState(false);
  const [hotspotError, setHotspotError] = useScreeningMessage(language);
  const [screenMeta, setScreenMeta] = useState<ScreeningScreenResponse | null>(null);
  const [expandedCode, setExpandedCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(restoredTask?.taskId));
  const [enabling, setEnabling] = useState(false);
  const [historyRuns, setHistoryRuns] = useState<ScreeningRunSummary[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useScreeningMessage(language);
  const [restoreResolved, setRestoreResolved] = useState(() => !restoredTask?.runId);
  // 标记当前 strategy 是否来自历史 run（刷新自动恢复或手动历史选择）的上下文同步。
  // 为 true 时 loadStrategies 跳过“不在列表则回退第一项”的归一化，
  // 防止迟到的 /strategies 响应把历史上下文改写回默认策略。
  const historyContextStrategyRef = useRef(false);
  const [loadingStrategies, setLoadingStrategies] = useState(false);
  const [error, setError] = useScreeningMessage(language);
  const [strategyLoadError, setStrategyLoadError] = useScreeningMessage(language);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(restoredTask?.taskId ?? null);
  const [taskProgress, setTaskProgress] = useState(restoredTask?.taskId ? 10 : 0);
  const [taskMessage, setTaskMessage] = useScreeningMessage(language, (language) => restoredTask?.taskId ? SCREENING_TEXT[language].restoringTask : '');
  const [candidateQuery, setCandidateQuery] = useState('');
  const [candidateRiskFilter, setCandidateRiskFilter] = useState<CandidateRiskFilter>('all');
  const [candidateSortKey, setCandidateSortKey] = useState<CandidateSortKey>('default');
  const [comparedCodes, setComparedCodes] = useState<string[]>([]);

  const copy = SCREENING_TEXT[language];
  const qcopy = SCREENING_QUANT_TEXT[language];
  const availableMarkets = useMemo(() => {
    const discovered = new Set<string>();
    const hasExplicitSupported = Array.isArray(supportedMarkets) && supportedMarkets.length > 0;
    if (hasExplicitSupported) {
      supportedMarkets.forEach((entry) => {
        const cleaned = String(entry || '').trim().toLowerCase();
        if (cleaned) discovered.add(cleaned);
      });
    } else {
      strategies.forEach((item) => {
        getStrategyMarkets(item).forEach((entry) => discovered.add(entry));
      });
    }
    if (discovered.size === 0) {
      discovered.add('cn');
    }
    const ordered: string[] = [];
    MARKET_ORDER.forEach((id) => {
      if (discovered.has(id)) ordered.push(id);
    });
    discovered.forEach((id) => {
      if (!ordered.includes(id)) ordered.push(id);
    });
    const normalizedCurrent = market.trim().toLowerCase();
    if (normalizedCurrent && !ordered.includes(normalizedCurrent)) {
      ordered.push(normalizedCurrent);
    }
    return ordered;
  }, [supportedMarkets, strategies, market]);
  const visibleStrategies = useMemo(
    () => strategies.filter((item) => getStrategyMarkets(item).includes(market)),
    [strategies, market],
  );
  const selectedStrategy = useMemo(
    () => visibleStrategies.find((item) => item.id === strategy),
    [visibleStrategies, strategy],
  );
  const catalogMatchedStrategy = useMemo(
    () => strategies.find((item) => item.id === strategy),
    [strategies, strategy],
  );
  const knownIncompatibleStrategy = useMemo(
    () => Boolean(!selectedStrategy && strategy.trim() && strategies.some((item) => item.id === strategy.trim())),
    [selectedStrategy, strategy, strategies],
  );
  const activeResultMarket = screenMeta?.market || market;
  const selectedStrategyTag = formatStrategyCategory(language,
    selectedStrategy?.category || selectedStrategy?.tag || selectedStrategy?.tags?.[0],
  );
  const displayedStrategy = catalogMatchedStrategy
    ? (catalogMatchedStrategy.name || catalogMatchedStrategy.title || catalogMatchedStrategy.id)
    : screeningText(language, 'customStrategyValue', { strategy });
  const screenMessages = useMemo(() => getScreenMessages(language, screenMeta), [language, screenMeta]);
  const selectedHotspot = useMemo(
    () => hotspots.find((item) => item.topic === selectedHotspotTopic),
    [hotspots, selectedHotspotTopic],
  );
  // Only use the weights saved with this run. Older runs may not have recorded them.
  const activeFactors = useMemo(() => {
    const keys = Object.entries(screenMeta?.effectiveFactorWeights || {})
      .filter(([, weight]) => weight > 0).map(([key]) => normalizeFactorKey(key));
    return keys.length ? new Set(keys) : undefined;
  }, [screenMeta]);
  const factorRanking = Boolean(screenMeta && (screenMeta.rankingMode === 'factor' || screenMeta.llmRanked === false));
  const llmFailed = Boolean(factorRanking && screenMeta?.llmFailureReason);
  const alertMessages = llmFailed
    ? screenMessages.length > 0
      ? screenMessages
      : [copy.factorFallback]
    : screenMessages;
  const isScreeningEnabled = statusState === 'ready' && enabled && available;
  const statusText = statusState === 'loading'
    ? copy.checkingStatus
    : statusState === 'error'
      ? copy.unknownStatus
      : !enabled
        ? copy.disabled
        : available ? copy.enabled : copy.screeningUnavailable;

  const applyScreenResult = useCallback((result: ScreeningScreenResponse) => {
    const nextCandidates = result.candidates || [];
    setScreenMeta(result);
    setCandidates(nextCandidates);
    setExpandedCode(nextCandidates[0]?.code ?? null);
    setCandidateQuery('');
    setCandidateRiskFilter('all');
    setCandidateSortKey('default');
    setComparedCodes([]);
  }, []);

  const filteredSortedCandidates = useMemo(() => {
    const q = candidateQuery.trim().toLowerCase();
    const filtered = candidates.filter((item) => {
      if (candidateRiskFilter !== 'all' && item.riskLevel !== candidateRiskFilter) {
        return false;
      }
      if (q) {
        const hay = `${item.code} ${item.name} ${item.industry || ''} ${industryName(item.industry, activeResultMarket, language)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (candidateSortKey === 'default') return filtered;
    const copyList = [...filtered];
    copyList.sort((a, b) => {
      switch (candidateSortKey) {
        case 'score_desc':
          return compareNullableDesc(
            getCandidateExplicitFactorScore(a),
            getCandidateExplicitFactorScore(b),
          );
        case 'llm_desc':
          return compareNullableDesc(a.llmScore, b.llmScore);
        case 'change_desc':
          return compareNullableDesc(a.changePct, b.changePct);
        case 'momentum_desc':
          return compareNullableDesc(
            getCandidateFactorValue(a, 'momentum'),
            getCandidateFactorValue(b, 'momentum'),
          );
        case 'value_desc':
          return compareNullableDesc(
            getCandidateFactorValue(a, 'value'),
            getCandidateFactorValue(b, 'value'),
          );
        case 'stability_desc':
          return compareNullableDesc(
            getCandidateFactorValue(a, 'stability'),
            getCandidateFactorValue(b, 'stability'),
          );
        case 'liquidity_desc':
          return compareNullableDesc(
            getCandidateFactorValue(a, 'liquidity'),
            getCandidateFactorValue(b, 'liquidity'),
          );
        default:
          return 0;
      }
    });
    return copyList;
  }, [candidates, candidateQuery, candidateRiskFilter, candidateSortKey, activeResultMarket, language]);

  const comparedCandidates = useMemo(
    () => comparedCodes.map((code) => candidates.find((c) => c.code === code)).filter((c): c is ScreeningCandidate => Boolean(c)),
    [candidates, comparedCodes],
  );

  const toggleCompareCandidate = (code: string) => {
    setComparedCodes((prev) => {
      if (prev.includes(code)) return prev.filter((item) => item !== code);
      if (prev.length >= 3) return [...prev.slice(1), code];
      return [...prev, code];
    });
  };

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const result = await screeningApi.getHistory({ limit: 10 });
      setHistoryRuns(result.runs || []);
    } catch (err) {
      setHistoryError((language) => formatScreeningApiError(language, err, SCREENING_TEXT[language].historyLoadFailed));
    } finally {
      setHistoryLoading(false);
    }
  }, [setHistoryError]);

  const handleHistoryRunSelect = useCallback(async (runId: string) => {
    // 竞态防护：快速切换历史条目时，只应用最新一次请求的响应
    const requestId = historyRunRequestIdRef.current + 1;
    historyRunRequestIdRef.current = requestId;
    const isCurrentRequest = () => historyRunRequestIdRef.current === requestId;
    // 与运行中的选股任务互斥：手动选择历史记录后，暂停/取消后台任务轮询，
    // 避免任务完成后把当前任务的候选结果回写到历史上下文中。
    setActiveTaskId(null);
    setHistoryError(null);
    setLoading(true);
    try {
      const detail = await screeningApi.getRun(runId);
      if (!isCurrentRequest()) {
        return;
      }
      if (detail?.result) {
        applyScreenResult(detail.result);
        historyContextStrategyRef.current = true;
        // 同步持久化恢复指针：刷新后应恢复用户刚选中的历史 run，
        // 而不是停留在更早的 task/run。历史详情不携带 taskId，以 runId
        // 作为占位——正常路径刷新走 getRun(runId) 恢复、不会触发轮询；
        // 若该 run 恢复失败，占位轮询会命中不可恢复错误并清理过期指针。
        persistScreenTask({
          taskId: runId,
          runId,
          market: detail.market || market,
          strategy: detail.strategy || strategy,
          maxResults,
        });
        // 同步历史 run 的策略与市场上下文，确保结果区文案和后续深度分析
        // 使用该历史 run 对应的 strategy/market，而不是当前表单的选择
        if (detail.strategy) {
          setStrategy(detail.strategy);
        }
        if (detail.market) {
          marketRef.current = detail.market;
          setMarket(detail.market);
          if (detail.market !== 'cn') {
            hotspotListRequestIdRef.current += 1;
            hotspotDetailRequestIdRef.current += 1;
            setLoadingHotspots(false);
            setLoadingHotspotDetail(false);
            setSearchingHotspotNews(false);
          }
        }
        setError(null);
        setTaskProgress(100);
        setTaskMessage((language) => SCREENING_TEXT[language].historyLoaded);
      } else {
        setError((language) => SCREENING_TEXT[language].historyMissing);
      }
    } catch (err) {
      if (!isCurrentRequest()) {
        return;
      }
      setError((language) => formatScreeningApiError(language, err, SCREENING_TEXT[language].historyResultFailed));
    } finally {
      if (isCurrentRequest()) {
        setLoading(false);
      }
    }
  }, [setError, setHistoryError, setTaskMessage, applyScreenResult, market, maxResults, strategy]);

  const clearScreeningResults = useCallback(() => {
    setCandidates([]);
    setScreenMeta(null);
    setExpandedCode(null);
    setCandidateQuery('');
    setCandidateRiskFilter('all');
    setCandidateSortKey('default');
    setComparedCodes([]);
  }, []);

  const loadHotspotDetail = useCallback(async (
    topic: string,
    options: { refresh?: boolean; includeSearch?: boolean } = {},
  ) => {
    if (!topic) {
      return;
    }
    const cachedDetail = !options.refresh && !options.includeSearch
      ? hotspotDetailsByTopicRef.current[topic]
      : null;
    if (cachedDetail) {
      setHotspotDetail(cachedDetail);
      setHotspotDetailError(null);
      setLoadingHotspotDetail(false);
      return;
    }
    const requestId = hotspotDetailRequestIdRef.current + 1;
    hotspotDetailRequestIdRef.current = requestId;
    const isCurrentRequest = () => hotspotDetailRequestIdRef.current === requestId;
    const canApplyRequest = () => isCurrentRequest() && selectedHotspotTopicRef.current === topic;
    setLoadingHotspotDetail(!options.includeSearch);
    setSearchingHotspotNews(Boolean(options.includeSearch));
    setHotspotDetail((currentDetail) => (currentDetail?.topic === topic ? currentDetail : null));
    setHotspotDetailError(null);
    try {
      const detail = await screeningApi.getHotspotDetail({
        topic,
        provider: 'akshare',
        refresh: options.refresh ?? false,
        ...(options.includeSearch ? { includeSearch: true } : {}),
      });
      if (!canApplyRequest()) {
        return;
      }
      const cacheableDetail = options.includeSearch
        ? hotspotDetailsByTopicRef.current[topic] || stripHotspotSearchAugmentation(detail)
        : stripHotspotSearchAugmentation(detail);
      hotspotDetailsByTopicRef.current = {
        ...hotspotDetailsByTopicRef.current,
        [topic]: cacheableDetail,
      };
      setHotspotDetail(options.includeSearch ? detail : cacheableDetail);
      if (options.includeSearch && detail.newsSearchStatus === 'no_results') {
        setHotspotDetailError((language) => SCREENING_TEXT[language].noSearchResults);
      } else if (options.includeSearch && detail.newsSearchStatus !== 'available') {
        setHotspotDetailError((language) => SCREENING_TEXT[language].searchFailed);
      }
    } catch (err) {
      if (!canApplyRequest()) {
        return;
      }
      if (!options.includeSearch) {
        setHotspotDetail(null);
      }
      setHotspotDetailError((language) => formatScreeningApiError(language,
        err,
        options.includeSearch ? SCREENING_TEXT[language].searchFailed : SCREENING_TEXT[language].detailFailed,
      ));
    } finally {
      if (isCurrentRequest()) {
        setLoadingHotspotDetail(false);
        setSearchingHotspotNews(false);
      }
    }
  }, [setHotspotDetailError]);

  const loadStrategies = useCallback(async () => {
    setLoadingStrategies(true);
    try {
      setStrategyLoadError(null);
      const result = await screeningApi.getStrategies();
      const loadedStrategies = result.strategies || [];
      setStrategies(loadedStrategies);
      // 历史 run 的自定义/下线策略不在当前列表属预期行为，不做“回退第一项”的归一化，
      // 否则迟到的策略列表会把刚恢复好的上下文改写回默认策略。
      if (loadedStrategies.length > 0 && !historyContextStrategyRef.current) {
        const currentMarket = marketRef.current;
        const compatible = loadedStrategies.filter((item) =>
          getStrategyMarkets(item).includes(currentMarket),
        );
        if (compatible.length > 0) {
          setStrategy((currentStrategy) =>
            compatible.some((item) => item.id === currentStrategy)
              ? currentStrategy
              : pickStrategyForMarket(loadedStrategies, currentMarket, currentStrategy),
          );
        }
      }
    } catch (err) {
      setStrategies([]);
      setStrategyLoadError((language) => language === 'zh' && err instanceof Error ? err.message : formatScreeningApiError(language, err, SCREENING_TEXT[language].strategiesFailed));
    } finally {
      setLoadingStrategies(false);
    }
  }, [setStrategyLoadError]);

  const loadHotspots = useCallback(async (refresh = false) => {
    hotspotsAutoLoadedRef.current = true;
    if (marketRef.current !== 'cn') {
      return;
    }
    const requestId = hotspotListRequestIdRef.current + 1;
    hotspotListRequestIdRef.current = requestId;
    const isCurrentRequest = () =>
      hotspotListRequestIdRef.current === requestId && marketRef.current === 'cn';
    setLoadingHotspots(true);
    setHotspotError(null);
    try {
      const result = await screeningApi.getHotspots({ provider: 'akshare', top: 12, refresh });
      if (!isCurrentRequest()) {
        return;
      }
      const nextHotspots = result.hotspots || [];
      const nextDetails = stripHotspotSearchAugmentationByTopic(result.details || {});
      hotspotDetailsByTopicRef.current = {
        ...hotspotDetailsByTopicRef.current,
        ...nextDetails,
      };
      const currentTopic = selectedHotspotTopicRef.current;
      const retainedTopic = Boolean(currentTopic && nextHotspots.some((item) => item.topic === currentTopic));
      const nextTopic = retainedTopic ? currentTopic : null;
      setHotspots(nextHotspots);
      setHotspotsUpdatedAt(result.cachedAt || (nextHotspots.length > 0 ? new Date().toISOString() : null));
      setSelectedHotspotTopic(nextTopic);
      selectedHotspotTopicRef.current = nextTopic;
      setHotspotDetailError(null);
      if (nextTopic && nextDetails[nextTopic]) {
        setHotspotDetail(nextDetails[nextTopic]);
        setLoadingHotspotDetail(false);
      } else if (!retainedTopic) {
        setHotspotDetail(null);
      } else if (refresh && nextTopic) {
        // A refreshed list and a retained detail must describe the same source
        // snapshot. The list endpoint intentionally omits details by default,
        // so explicitly bypass the detail cache for the retained topic.
        await loadHotspotDetail(nextTopic, { refresh: true });
      }
      if (nextHotspots.length === 0) {
        setHotspotError((language) => formatHotspotEmptyMessage(language, result));
      }
    } catch (err) {
      if (!isCurrentRequest()) {
        return;
      }
      setHotspotError((language) => formatScreeningApiError(language, err, SCREENING_TEXT[language].hotspotsFailed));
    } finally {
      if (hotspotListRequestIdRef.current === requestId) {
        setLoadingHotspots(false);
      }
    }
  }, [setHotspotDetailError, setHotspotError, loadHotspotDetail]);

  const handleHotspotSelect = useCallback((topic: string) => {
    selectedHotspotTopicRef.current = topic;
    setSelectedHotspotTopic(topic);
    const cachedDetail = hotspotDetailsByTopicRef.current[topic];
    if (cachedDetail) {
      setHotspotDetail(cachedDetail);
      setHotspotDetailError(null);
      setLoadingHotspotDetail(false);
    } else {
      const preview = hotspots.find((item) => item.topic === topic);
      setHotspotDetail((currentDetail) => (
        currentDetail?.topic === topic ? currentDetail : preview ? buildHotspotPreviewDetail(preview) : null
      ));
    }
  }, [setHotspotDetailError, hotspots]);

  const toggleHotspotsExpanded = useCallback(() => {
    setHotspotsExpanded((expanded) => {
      const nextExpanded = !expanded;
      if (!nextExpanded) {
        selectedHotspotTopicRef.current = null;
        setSelectedHotspotTopic(null);
        setHotspotDetail(null);
        setHotspotDetailError(null);
      }
      return nextExpanded;
    });
  }, [setHotspotDetailError]);

  const handleAnalyzeHotspotStock = useCallback((stock: ScreeningHotspotDetail['stocks'][number]) => {
    const stockCode = String(stock.code || '').trim();
    if (!stockCode) {
      return;
    }
    const stockName = String(stock.name || stockCode).trim();
    navigate('/', {
      state: {
        stockCode,
        stockName,
        autoAnalyze: true,
        selectionSource: 'screening_hotspot',
        skills: ['hot_theme'],
      },
    });
  }, [navigate]);

  const handleAnalyzeCandidate = useCallback((candidate: ScreeningCandidate) => {
    const stockCode = String(candidate.code || '').trim();
    if (!stockCode) {
      return;
    }
    const stockName = String(candidate.name || stockCode).trim();
    const rawSkills = Array.isArray(screenMeta?.analysisSkills)
      ? screenMeta.analysisSkills
      : (selectedStrategy?.analysisSkills || []);
    const analysisSkills = Array.from(
      new Set(
        rawSkills
          .map((item) => String(item || '').trim())
          .filter((item) => Boolean(item) && item.toLowerCase() !== 'all'),
      ),
    );
    navigate('/', {
      state: {
        stockCode,
        stockName,
        autoAnalyze: true,
        selectionSource: 'screening_result',
        ...(analysisSkills.length > 0 ? { skills: analysisSkills } : {}),
      },
    });
  }, [navigate, screenMeta, selectedStrategy]);

  useEffect(() => {
    selectedHotspotTopicRef.current = selectedHotspotTopic;
  }, [selectedHotspotTopic]);

  useEffect(() => {
    if (!selectedHotspotTopic) {
      return;
    }
    void loadHotspotDetail(selectedHotspotTopic);
  }, [loadHotspotDetail, selectedHotspotTopic]);

  useEffect(() => {
    if (market === 'cn' && isScreeningEnabled && !hotspotsAutoLoadedRef.current && hotspots.length === 0 && !loadingHotspots) {
      void loadHotspots(false);
    }
  }, [hotspots.length, isScreeningEnabled, loadHotspots, loadingHotspots, market]);

  useEffect(() => {
    let active = true;
    screeningApi
      .getStatus()
      .then((status) => {
        if (!active) {
          return;
        }
        setEnabled(status.enabled);
        setAvailable(status.available);
        setSupportedMarkets(
          Array.isArray(status.supportedMarkets) && status.supportedMarkets.length > 0
            ? status.supportedMarkets
            : null,
        );
        setStatusState('ready');
        if (status.enabled && status.available) {
          void loadStrategies();
          if (marketRef.current === 'cn') {
            void loadHotspots(false);
          }
          void loadHistory();
        }
      })
      .catch((err) => {
        if (active) {
          setStatusError((language) => formatScreeningApiError(language, err, SCREENING_TEXT[language].statusFailed));
          setStatusState('error');
        }
      });
    return () => {
      active = false;
    };
  }, [loadHistory, loadHotspots, loadStrategies, setStatusError, statusAttempt]);

  // 刷新后优先从 history API 按 run_id 恢复结果；恢复失败再回退到 task 轮询
  useEffect(() => {
    const runId = restoredTask?.runId;
    if (!runId) {
      setRestoreResolved(true);
      return undefined;
    }
    let active = true;
    setLoading(true);
    // 记录自动恢复的请求基准：若在自动恢复返回前用户手动点开了历史记录
    // （historyRunRequestIdRef 被 handleHistoryRunSelect 递增），则放弃本次自动恢复响应，
    // 避免较晚返回的自动恢复把页面切回旧 run，覆盖用户最新一次的历史选择。
    const restoreRequestBase = historyRunRequestIdRef.current;
    screeningApi
      .getRun(runId)
      .then((detail) => {
        if (!active || historyRunRequestIdRef.current !== restoreRequestBase) {
          return;
        }
        if (detail?.result) {
          applyScreenResult(detail.result);
          historyContextStrategyRef.current = true;
          // 同步恢复该历史 run 的策略与市场上下文，避免结果区展示和
          // 深度分析沿用当前表单策略（与 handleHistoryRunSelect 一致）
          if (detail.strategy) {
            setStrategy(detail.strategy);
          }
          if (detail.market) {
            marketRef.current = detail.market;
            setMarket(detail.market);
          }
          setError(null);
          setTaskProgress(100);
          setTaskMessage((language) => SCREENING_TEXT[language].historyRestored);
          setActiveTaskId(null);
        }
      })
      .catch(() => {
        // 历史记录恢复失败（run 不存在或服务重启），回退到 task 轮询；
        // 若用户已手动选择了历史记录，则不再回退，保持用户的选择。
        if (active && historyRunRequestIdRef.current === restoreRequestBase) {
          setActiveTaskId(restoredTask?.taskId ?? null);
        }
      })
      .finally(() => {
        // 无论结果是否过期都要解除自动恢复门闩，否则新任务的轮询会被阻塞到旧请求超时。
        if (active) {
          setRestoreResolved(true);
        }
        // 过期的自动恢复不得触碰共享 loading：用户手动选择的历史详情请求可能仍在飞行，
        // 提前清掉会重新放开“运行选股”入口，随后迟到的历史响应会覆盖新任务状态。
        if (active && historyRunRequestIdRef.current === restoreRequestBase) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [applyScreenResult, restoredTask, setError, setTaskMessage]);

  useEffect(() => {
    if (!activeTaskId || !restoreResolved) {
      return undefined;
    }

    const pollingTaskId = activeTaskId;
    const pollGeneration = historyRunRequestIdRef.current;
    let active = true;
    let timer: ReturnType<typeof window.setTimeout> | undefined;
    const isCurrentPoll = () => active && historyRunRequestIdRef.current === pollGeneration;

    function finishTask() {
      setActiveTaskId(null);
      setLoading(false);
    }

    function applyTaskStatus(task: ScreeningScreenTaskStatus) {
      const nextProgress = Number(task.progress ?? 0);
      setTaskProgress(Number.isFinite(nextProgress) ? nextProgress : 0);
      setTaskMessage((language) => formatScreenTaskMessage(language, task.message, task.status));

      if (task.status === 'completed') {
        if (task.result) {
          applyScreenResult(task.result);
          setError(null);
          // 持久化 runId：刷新后优先从 history API 恢复结果，而非依赖内存 task
          const completedRunId = task.result.runId || screenMeta?.runId;
          if (completedRunId) {
            persistScreenTask({
              taskId: pollingTaskId,
              runId: completedRunId,
              market: task.result.market || market,
              strategy: task.result.strategy || strategy,
              maxResults,
            });
          }
        } else {
          setError((language) => SCREENING_TEXT[language].completedWithoutResult);
          clearScreeningResults();
        }
        finishTask();
        return;
      }

      if (task.status === 'failed') {
        clearScreeningResults();
        setError((language) => formatScreenTaskFailure(language, task.error || task.message));
        clearPersistedScreenTask();
        finishTask();
        return;
      }

      if (isRunningScreenTask(task.status)) {
        setLoading(true);
        timer = window.setTimeout(pollTask, SCREEN_TASK_POLL_INTERVAL_MS);
        return;
      }

      setError((language) => screeningText(language, 'unknownTaskStatus', { status: task.status || 'unknown' }));
      clearPersistedScreenTask();
      finishTask();
    }

    async function pollTask() {
      try {
        const task = await screeningApi.getScreenTask(pollingTaskId);
        if (!isCurrentPoll()) {
          return;
        }
        applyTaskStatus(task);
      } catch (err) {
        if (!isCurrentPoll()) {
          return;
        }
        const parsedError = getParsedApiError(err);
        if (isUnrecoverableScreenTaskError(parsedError)) {
          setError((language) => formatScreeningApiError(language, parsedError, SCREENING_TEXT[language].resubmitTask));
          clearScreeningResults();
          clearPersistedScreenTask();
          finishTask();
          return;
        }
        setError((language) => formatRecoverableScreenTaskPollingError(language, parsedError));
        setLoading(true);
        timer = window.setTimeout(pollTask, SCREEN_TASK_POLL_INTERVAL_MS);
      }
    }

    void pollTask();

    return () => {
      active = false;
      if (timer) {
        window.clearTimeout(timer);
      }
    };
  }, [activeTaskId, applyScreenResult, clearScreeningResults, restoreResolved, market, strategy, maxResults, screenMeta?.runId, setError, setTaskMessage]);

  const handleEnable = async () => {
    setEnabling(true);
    setError(null);
    try {
      await screeningApi.enable();
      setEnabled(true);
      setAvailable(true);
      await loadStrategies();
    } catch (err) {
      try {
        const status = await screeningApi.getStatus();
        setEnabled(status.enabled);
        setAvailable(status.available);
        setStatusState('ready');
      } catch (statusErr) {
        setStatusError((language) => formatScreeningApiError(language, statusErr, SCREENING_TEXT[language].statusFailed));
        setStatusState('error');
      }
      setError((language) => language === 'zh' && err instanceof Error ? err.message : formatScreeningApiError(language, err, SCREENING_TEXT[language].enableFailed));
    } finally {
      setEnabling(false);
    }
  };

  const handleStrategyChange = (nextStrategy: string) => {
    if (nextStrategy !== strategy) {
      clearScreeningResults();
    }
    setStrategy(nextStrategy);
  };

  const handleMarketChange = (nextMarket: string) => {
    if (nextMarket !== market) {
      historyContextStrategyRef.current = false;
      clearScreeningResults();
      const nextStrategy = pickStrategyForMarket(strategies, nextMarket, strategy);
      setStrategy(nextStrategy);
    }
    marketRef.current = nextMarket;
    setMarket(nextMarket);
    if (nextMarket !== 'cn') {
      hotspotListRequestIdRef.current += 1;
      hotspotDetailRequestIdRef.current += 1;
      setLoadingHotspots(false);
      setLoadingHotspotDetail(false);
      setSearchingHotspotNews(false);
    } else if (isScreeningEnabled) {
      if (hotspots.length === 0 && !loadingHotspots) {
        void loadHotspots(false);
      } else if (selectedHotspotTopic && !hotspotDetail && !loadingHotspotDetail) {
        void loadHotspotDetail(selectedHotspotTopic);
      }
    }
  };

  const handleMaxResultsChange = (nextMaxResults: number) => {
    if (nextMaxResults !== maxResults) {
      clearScreeningResults();
    }
    setMaxResults(nextMaxResults);
  };

  const handleSubmit = async () => {
    // 新任务提交即代表用户放弃当前历史/恢复上下文：
    // 递增请求代号作废飞行中的历史详情与自动恢复响应；
    // 解除自动恢复门闩，保证刚提交的任务轮询立即可启动。
    const submitRequestId = historyRunRequestIdRef.current + 1;
    historyRunRequestIdRef.current = submitRequestId;
    const isCurrentSubmit = () => historyRunRequestIdRef.current === submitRequestId;
    const submittedMarket = market;
    const submittedStrategy = strategy;
    const submittedMaxResults = maxResults;
    setRestoreResolved(true);
    setLoading(true);
    setError(null);
    setScreenMeta(null);
    setTaskProgress(0);
    setTaskMessage((language) => SCREENING_TEXT[language].submitting);
    try {
      const task = await screeningApi.startScreen({
        market: submittedMarket,
        strategy: submittedStrategy,
        maxResults: submittedMaxResults,
      });
      if (!isCurrentSubmit()) {
        return;
      }
      persistScreenTask({
        taskId: task.taskId,
        market: submittedMarket,
        strategy: submittedStrategy,
        maxResults: submittedMaxResults,
      });
      setActiveTaskId(task.taskId);
      setTaskProgress(0);
      setTaskMessage((language) => formatScreenTaskMessage(language, task.message, 'pending') || SCREENING_TEXT[language].submitted);
    } catch (err) {
      if (!isCurrentSubmit()) {
        return;
      }
      clearScreeningResults();
      setLoading(false);
      setError((language) => formatScreeningApiError(language, err, SCREENING_TEXT[language].submitFailed));
    }
  };

  return (
    <AppPage className="min-w-0 space-y-6 pb-12 pt-6">
      <AnalysisFlowNav />
      <StockScreeningPageHeader
        copy={copy}
        isScreeningEnabled={isScreeningEnabled}
        language={language}
        statusText={statusText}
      />

      <StockScreeningStatusSection
        available={available}
        copy={copy}
        enabled={enabled}
        enabling={enabling}
        error={error}
        handleEnable={handleEnable}
        setStatusAttempt={setStatusAttempt}
        setStatusError={setStatusError}
        setStatusState={setStatusState}
        statusError={statusError}
        statusState={statusState}
      />

      <StockScreeningMarketSection
        copy={copy}
        handleAnalyzeHotspotStock={handleAnalyzeHotspotStock}
        handleHotspotSelect={handleHotspotSelect}
        hotspotDetail={hotspotDetail}
        hotspotDetailError={hotspotDetailError}
        hotspotError={hotspotError}
        hotspots={hotspots}
        hotspotsExpanded={hotspotsExpanded}
        hotspotsUpdatedAt={hotspotsUpdatedAt}
        isScreeningEnabled={isScreeningEnabled}
        language={language}
        loadHotspotDetail={loadHotspotDetail}
        loadHotspots={loadHotspots}
        loadingHotspotDetail={loadingHotspotDetail}
        loadingHotspots={loadingHotspots}
        market={market}
        searchingHotspotNews={searchingHotspotNews}
        selectedHotspot={selectedHotspot}
        selectedHotspotTopic={selectedHotspotTopic}
        toggleHotspotsExpanded={toggleHotspotsExpanded}
      />

      <StockScreeningFormSection
        availableMarkets={availableMarkets}
        copy={copy}
        handleMarketChange={handleMarketChange}
        handleMaxResultsChange={handleMaxResultsChange}
        handleStrategyChange={handleStrategyChange}
        handleSubmit={handleSubmit}
        isScreeningEnabled={isScreeningEnabled}
        knownIncompatibleStrategy={knownIncompatibleStrategy}
        language={language}
        loading={loading}
        loadingStrategies={loadingStrategies}
        market={market}
        maxResults={maxResults}
        selectedStrategy={selectedStrategy}
        selectedStrategyTag={selectedStrategyTag}
        strategy={strategy}
        strategyLoadError={strategyLoadError}
        visibleStrategies={visibleStrategies}
      />

      <StockScreeningProgressSection
        activeResultMarket={activeResultMarket}
        activeTaskId={activeTaskId}
        alertMessages={alertMessages}
        candidates={candidates}
        copy={copy}
        displayedStrategy={displayedStrategy}
        language={language}
        llmFailed={llmFailed}
        loading={loading}
        screenMeta={screenMeta}
        taskMessage={taskMessage}
        taskProgress={taskProgress}
      />

      <StockScreeningResultsSection
        activeFactors={activeFactors}
        activeResultMarket={activeResultMarket}
        candidateQuery={candidateQuery}
        candidateRiskFilter={candidateRiskFilter}
        candidates={candidates}
        candidateSortKey={candidateSortKey}
        comparedCandidates={comparedCandidates}
        comparedCodes={comparedCodes}
        copy={copy}
        expandedCode={expandedCode}
        factorRanking={factorRanking}
        filteredSortedCandidates={filteredSortedCandidates}
        handleAnalyzeCandidate={handleAnalyzeCandidate}
        language={language}
        qcopy={qcopy}
        screenMeta={screenMeta}
        setCandidateQuery={setCandidateQuery}
        setCandidateRiskFilter={setCandidateRiskFilter}
        setCandidateSortKey={setCandidateSortKey}
        setComparedCodes={setComparedCodes}
        setExpandedCode={setExpandedCode}
        strategy={strategy}
        toggleCompareCandidate={toggleCompareCandidate}
      />

      <StockScreeningHistorySection
        copy={copy}
        handleHistoryRunSelect={handleHistoryRunSelect}
        historyError={historyError}
        historyLoading={historyLoading}
        historyRuns={historyRuns}
        language={language}
        loadHistory={loadHistory}
        strategies={strategies}
      />
    </AppPage>
  );
};

export default StockScreeningPage;
