import { getParsedApiError, toApiErrorMessage } from '../../api/error';
import type { ParsedApiError } from '../../api/error';
import type { ScreeningCandidate, ScreeningExplanationItem, ScreeningHotspot, ScreeningHotspotDetail, ScreeningHotspotsResponse, ScreeningScreenResponse, ScreeningStrategy } from '../../api/screening';
import type { UiLanguage } from '../../i18n/uiText';
import { SCREENING_TEXT, screeningText } from '../../locales/screening';
import type { ScreeningTextKey } from '../../locales/screening';
import { getFactorLabel, lookupOwnString, normalizeFactorKey } from '../../utils/screeningQuant';
import { Activity, Building2, Droplet, Factory, Gem, Landmark, Pickaxe, Plane, Shield, Stethoscope, Trees, Utensils, Wrench } from 'lucide-react';
import type React from 'react';
import { useCallback, useState } from 'react';

export type ScreeningPageCopy = (typeof SCREENING_TEXT)[keyof typeof SCREENING_TEXT];

export const MARKET_ORDER = ['cn', 'us'] as const;

export const DEFAULT_MARKET_STRATEGIES: Record<string, string> = {
  cn: 'dual_low',
  us: 'us_momentum_quality',
};

export const getStrategyMarkets = (item: ScreeningStrategy): string[] => {
  if (Array.isArray(item.marketScope) && item.marketScope.length > 0) {
    return item.marketScope
      .map((entry) => String(entry || '').trim().toLowerCase())
      .filter(Boolean);
  }
  if (item.market && item.market.trim()) {
    return [item.market.trim().toLowerCase()];
  }
  return ['cn'];
};

export const pickStrategyForMarket = (
  catalog: ScreeningStrategy[],
  targetMarket: string,
  currentStrategy: string,
): string => {
  const compatible = catalog.filter((item) => getStrategyMarkets(item).includes(targetMarket));
  if (compatible.some((item) => item.id === currentStrategy)) {
    return currentStrategy;
  }
  const preferred = DEFAULT_MARKET_STRATEGIES[targetMarket];
  if (preferred && compatible.some((item) => item.id === preferred)) {
    return preferred;
  }
  return compatible[0]?.id ?? '';
};

export const SCREEN_TASK_STORAGE_KEY = 'dsa.screening.activeScreenTask.v1';

export const SCREEN_TASK_POLL_INTERVAL_MS = 2000;

export const CUSTOM_STRATEGY_OPTION_VALUE = '__custom_strategy__';

export const STRATEGY_CATEGORY_LABELS: Record<string, ScreeningTextKey> = {
  framework: 'framework',
  income: 'income',
  momentum: 'momentum',
  quality: 'quality',
  reversal: 'reversal',
  trend: 'trend',
  value: 'value',
};

export const formatStrategyCategory = (language: UiLanguage, value?: string) => {
  const normalized = value?.trim();
  if (!normalized) {
    return SCREENING_TEXT[language].custom;
  }
  const labelKey = lookupOwnString(STRATEGY_CATEGORY_LABELS, normalized.toLowerCase());
  if (!labelKey) {
    return normalized;
  }
  return lookupOwnString(SCREENING_TEXT[language], labelKey) ?? normalized;
};

export type PersistedScreenTask = {
  taskId: string;
  runId?: string;
  market: string;
  strategy: string;
  maxResults: number;
};

export const formatRunCreatedAt = (language: UiLanguage, value: string | null | undefined) => {
  if (!value) {
    return SCREENING_TEXT[language].unknownTime;
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toLocaleString(language === 'en' ? 'en-US' : 'zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
};

// Retain the stored strategy ID when a strategy is no longer in the catalog.
export const formatHistoryStrategyName = (language: UiLanguage, strategyId: string, strategies: ScreeningStrategy[]): string => {
  const matched = strategies.find((item) => item.id === strategyId);
  return matched?.name || matched?.title || strategyId || SCREENING_TEXT[language].unknownStrategy;
};

export const formatHistoryMarketLabel = (language: UiLanguage, marketId: string | null | undefined): string => {
  const normalized = (marketId || 'cn').trim().toLowerCase();
  if (normalized === 'cn') return SCREENING_TEXT[language].marketA;
  if (normalized === 'us') return SCREENING_TEXT[language].marketUS;
  return marketId || 'cn';
};

export const readPersistedScreenTask = (): PersistedScreenTask | null => {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(SCREEN_TASK_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<PersistedScreenTask>;
    if (typeof parsed.taskId !== 'string' || !parsed.taskId.trim()) {
      return null;
    }
    const restoredMaxResults = Number(parsed.maxResults);
    return {
      taskId: parsed.taskId,
      runId: typeof parsed.runId === 'string' && parsed.runId.trim() ? parsed.runId : undefined,
      market: typeof parsed.market === 'string' && parsed.market.trim() ? parsed.market : 'cn',
      strategy: typeof parsed.strategy === 'string' && parsed.strategy.trim() ? parsed.strategy : 'dual_low',
      maxResults: Number.isFinite(restoredMaxResults) ? Math.min(100, Math.max(1, restoredMaxResults)) : 3,
    };
  } catch {
    return null;
  }
};

export const persistScreenTask = (task: PersistedScreenTask) => {
  try {
    window.sessionStorage.setItem(SCREEN_TASK_STORAGE_KEY, JSON.stringify(task));
  } catch {
    // Session storage is best-effort; polling still works while the page stays mounted.
  }
};

export const clearPersistedScreenTask = () => {
  try {
    window.sessionStorage.removeItem(SCREEN_TASK_STORAGE_KEY);
  } catch {
    // Ignore storage cleanup failures.
  }
};

export const isUnrecoverableScreenTaskError = (error: ParsedApiError) =>
  error.code === 'screening_screen_task_not_found';

export const formatRecoverableScreenTaskPollingError = (language: UiLanguage, error: ParsedApiError) => {
  if (error.category === 'upstream_timeout') {
    return SCREENING_TEXT[language].pollTimeout;
  }
  if (error.category === 'upstream_network' || error.category === 'local_connection_failed') {
    return SCREENING_TEXT[language].pollNetwork;
  }
  return formatScreeningApiError(language, error, SCREENING_TEXT[language].pollRetry);
};

export const formatScore = (score: ScreeningCandidate['score']) => {
  if (score == null || Number.isNaN(Number(score))) {
    return '-';
  }
  return Number(score).toFixed(2);
};

export const formatNumber = (value: unknown, digits = 2) => {
  if (value == null || value === '' || Number.isNaN(Number(value))) {
    return '-';
  }
  return Number(value).toFixed(digits);
};

export const formatPrice = (language: UiLanguage, value: unknown, marketId = 'cn') => {
  const formatted = formatNumber(value);
  if (formatted === '-') return formatted;
  if (marketId === 'us') {
    return language === 'en' ? `USD ${formatted}` : `${formatted} USD`;
  }
  return formatted;
};

export const formatAmount = (language: UiLanguage, value: unknown, marketId = 'cn') => {
  if (value == null || value === '' || Number.isNaN(Number(value))) {
    return '-';
  }
  const amount = Number(value);
  if (marketId === 'us') {
    if (language === 'en') {
      for (const [divisor, suffix] of [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']] as const) {
        if (Math.abs(amount) >= divisor) return `USD ${(amount / divisor).toFixed(2)} ${suffix}`;
      }
      return `USD ${amount.toFixed(2)}`;
    }
    if (Math.abs(amount) >= 100_000_000) {
      return `${(amount / 100_000_000).toFixed(2)} 亿美元`;
    }
    if (Math.abs(amount) >= 10_000) {
      return `${(amount / 10_000).toFixed(2)} 万美元`;
    }
    return `${amount.toFixed(2)} 美元`;
  }
  if (language === 'en') {
    for (const [divisor, suffix] of [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']] as const) {
      if (Math.abs(amount) >= divisor) return `${(amount / divisor).toFixed(2)} ${suffix}`;
    }
    return amount.toFixed(2);
  }
  if (Math.abs(amount) >= 100_000_000) {
    return `${(amount / 100_000_000).toFixed(2)} 亿`;
  }
  if (Math.abs(amount) >= 10_000) {
    return `${(amount / 10_000).toFixed(2)} 万`;
  }
  return amount.toFixed(2);
};

export const formatPercent = (value: unknown) => {
  if (value == null || value === '' || Number.isNaN(Number(value))) {
    return '-';
  }
  return `${(Number(value) * 100).toFixed(0)}%`;
};

export const HOTSPOT_QUALITY_LABELS: Record<string, ScreeningTextKey> = {
  available: 'available',
  failed: 'unavailable',
  partial: 'partial',
  stale: 'cached',
};

export const HOTSPOT_STAGE_LABELS: Record<string, ScreeningTextKey> = {
  accelerating: 'accelerating',
  cooling: 'cooling',
  diverging: 'diverging',
  initial: 'initial',
  persistent_hot: 'warming',
  warming: 'warming',
  weakening: 'cooling',
};

export const HOTSPOT_ROLE_LABELS: Record<string, ScreeningTextKey> = {
  core_leader: 'leader',
  follower: 'follower',
  laggard: 'laggard',
  leader: 'leader',
  secondary: 'secondary',
};

export const HOTSPOT_MISSING_FIELD_LABELS: Record<string, ScreeningTextKey> = {
  canonical_topic: 'canonicalTopic',
  hotspot_constituents: 'constituents',
  leader_stocks: 'leaders',
  live_stocks: 'liveStocks',
  route: 'route',
  source: 'dataSource',
  stocks: 'constituents',
  timeline: 'timeline',
};

export const getHotspotStageLabel = (language: UiLanguage, value: unknown) => {
  const text = String(value || '').trim();
  if (!text) {
    return '';
  }
  return SCREENING_TEXT[language][HOTSPOT_STAGE_LABELS[text.toLowerCase()]] || text;
};

export const getHotspotRoleLabel = (language: UiLanguage, value: unknown) => {
  const text = String(value || '').trim();
  if (!text) {
    return SCREENING_TEXT[language].themeStocks;
  }
  return SCREENING_TEXT[language][HOTSPOT_ROLE_LABELS[text.toLowerCase()]] || text;
};

export const getHotspotQualityLabel = (language: UiLanguage, value: unknown) => {
  const text = String(value || '').trim();
  return SCREENING_TEXT[language][HOTSPOT_QUALITY_LABELS[text.toLowerCase()]] || SCREENING_TEXT[language].unconfirmed;
};

export const getCandidateReason = (language: UiLanguage, item: ScreeningCandidate) => {
  if (item.llmThesis || item.llmScore != null) {
    return item.reason || item.llmThesis || SCREENING_TEXT[language].llmDone;
  }
  if (item.reason) {
    return item.reason;
  }
  const summaries = item.postAnalysisSummaries || {};
  const summary = Object.values(summaries).find((value) => typeof value === 'string' && value.trim());
  if (typeof summary === 'string') {
    return summary;
  }
  return SCREENING_TEXT[language].noSummary;
};

export const getSignal = (language: UiLanguage, item: ScreeningCandidate) => {
  const rawSignal = item.raw.action ?? item.raw.signal ?? item.raw.recommendation;
  return typeof rawSignal === 'string' && rawSignal.trim() ? rawSignal : SCREENING_TEXT[language].watch;
};

export const sectorNames: Record<string, string> = {
  Industrials: '工业', Technology: '科技', Healthcare: '医疗健康', Energy: '能源',
  Utilities: '公用事业', 'Financial Services': '金融服务', 'Basic Materials': '基础材料',
  'Consumer Cyclical': '可选消费', 'Consumer Defensive': '必需消费',
  'Real Estate': '房地产', 'Communication Services': '通信服务',
};

export const industryName = (industry: string | undefined | null, market: string, language: UiLanguage) =>
  (industry && market === 'us' && language === 'zh' && lookupOwnString(sectorNames, industry)) || industry || '-';

export const evidenceNames: Record<string, string> = {
  screening: '选股引擎', realtime_quote: '实时行情', llm: '模型', legacy_result: '历史记录',
  observed: '已观测', inferred: '推测', unknown: '未知', ok: '完整', partial: '部分可用',
};

export const evidenceLabel = (language: UiLanguage, key = 'unknown') =>
  (language === 'zh' && lookupOwnString(evidenceNames, key)) || key;

export const factorText = (language: UiLanguage, text: string) =>
  /^(主要因子|核心因子)：/.test(text)
    ? text.replace(/[a-zA-Z_]+(?= \d)/g, (key) => getFactorLabel(language, key))
    : text;

export const getFactorEntries = (item: ScreeningCandidate, activeFactors?: ReadonlySet<string>) =>
  Object.entries(item.factorScores || {})
    .filter(([key, value]) => typeof value === 'number' && (!activeFactors || activeFactors.has(normalizeFactorKey(key))))
    .sort((a, b) => Number(b[1]) - Number(a[1]))
    .slice(0, 6);

export const getSelectionExplanations = (language: UiLanguage, item: ScreeningCandidate): ScreeningExplanationItem[] => {
  if (item.whySelected?.length) {
    const evidence = item.whySelected;
    return evidence.filter((row) => !(row.code === 'selection_reason' && row.text.startsWith('主要因子：')
      && evidence.some((other) => other.code === 'top_factors' && other.source === row.source
        && other.quality === row.quality && other.text === row.text.replace(/^主要因子：/, '核心因子：'))));
  }
  // Legacy runs lack provenance. Retain every stored summary as unknown rather
  // than re-scoring historical factors or asserting it was observed.
  const summaries = Array.from(new Set(
    [item.reason, item.llmThesis, ...Object.values(item.postAnalysisSummaries || {})]
      .filter((value): value is string => typeof value === 'string' && Boolean(value.trim()))
      .map((value) => value.trim()),
  ));
  return summaries.map((summary) => ({
    code: 'legacy_summary',
    text: screeningText(language, 'legacySummary', { summary }),
    source: 'legacy_result',
    quality: 'unknown',
  }));
};

export const toMessageList = (values: string[] | undefined) =>
  Array.isArray(values) ? values.map((value) => String(value).trim()).filter(Boolean) : [];

export const KNOWN_SNAPSHOT_SOURCES = new Set([
  'tushare',
  'sina',
  'efinance',
  'akshare_em',
  'em_datacenter',
  'baostock',
  'yfinance',
  'last_good_cache',
]);

export const MAX_MESSAGE_DETAIL_LENGTH = 96;

export const truncateMessageDetail = (value: string, maxLength = MAX_MESSAGE_DETAIL_LENGTH) => {
  const text = value.replace(/\s+/g, ' ').trim();
  if (text.length <= maxLength) {
    return text;
  }
  return `${text.slice(0, maxLength - 1)}…`;
};

export const summarizeScreeningDiagnostic = (language: UiLanguage, detail: string) => {
  if (/no_json_found|invalid_response|coverage below threshold/i.test(detail)) {
    return SCREENING_TEXT[language].invalidRanking;
  }
  if (/call_failed/i.test(detail)) {
    return SCREENING_TEXT[language].modelFailed;
  }
  if (/trade_cal returned no open trading days/i.test(detail)) {
    return SCREENING_TEXT[language].calendarEmpty;
  }
  if (/too many requests|rate limit|http\s*429/i.test(detail)) {
    return SCREENING_TEXT[language].rateLimited;
  }
  if (/403 forbidden|forbidden|access denied/i.test(detail)) {
    return SCREENING_TEXT[language].accessDenied;
  }
  if (/timeout|timed out/i.test(detail)) {
    return SCREENING_TEXT[language].timeout;
  }
  if (/RemoteDisconnected|Connection aborted|ProtocolError|ConnectionPool|Max retries exceeded|ProxyError|NameResolutionError/i.test(detail)) {
    return SCREENING_TEXT[language].networkInterrupted;
  }
  if (/missing .*api key|GEMINI_API_KEY|GOOGLE_API_KEY|gemini_api_key/i.test(detail)) {
    return SCREENING_TEXT[language].missingLlmKey;
  }
  if (/returned no data|empty/i.test(detail)) {
    return SCREENING_TEXT[language].noData;
  }

  const withoutUrl = detail
    .replace(/https?:\/\/\S+/gi, 'URL')
    .replace(/\bwith url:\s*\S+/gi, 'with url: URL')
    .replace(/\burl:\s*\S+/gi, 'url: URL');
  return truncateMessageDetail(withoutUrl);
};

export const parseSourceDiagnostic = (value: string) => {
  const match = value.match(/^([a-zA-Z0-9_-]+)\s*[:：]\s*(.+)$/);
  if (!match) {
    return null;
  }
  return {
    source: match[1],
    detail: match[2],
  };
};

export const normalizeScreenMessageKey = (language: UiLanguage, value: string) => {
  const formatted = formatScreenMessage(language, value);
  return formatted ? formatted.trim().toLowerCase() : value.trim().toLowerCase();
};

export const formatEnrichmentSummary = (language: UiLanguage, value: string) =>
  value
    .replace(/DSA行情\s*[:：]\s*/gi, SCREENING_TEXT[language].quotePrefix)
    .replace(/DSA新闻\s*[:：]\s*/gi, SCREENING_TEXT[language].newsPrefix)
    .replace(/DSA事件\s*[:：]\s*/gi, SCREENING_TEXT[language].eventPrefix);

export const formatScreenMessage = (language: UiLanguage, value: string) => {
  if (/^DSA provider context applied \d+ of \d+ candidates/i.test(value)) {
    return '';
  }
  if (/^LLM ranking skipped:\s*no LLM config/i.test(value)) {
    return SCREENING_TEXT[language].llmNotConfigured;
  }
  if (/^LLM ranking failed/i.test(value)) {
    return screeningText(language, 'rankingFailed', { detail: summarizeScreeningDiagnostic(language, value) });
  }
  if (/no_json_found|invalid_response|coverage below threshold|call_failed/i.test(value)) {
    return screeningText(language, 'rankingFailed', { detail: summarizeScreeningDiagnostic(language, value) });
  }
  if (/^(?:LLM ranking prompt|LLM context) truncated:/i.test(value)) {
    return '';
  }
  if (/^(?:Remote post-analysis cap|Risk veto excluded|Snapshot hard-filter waterfall|Daily hard-filter waterfall|Daily hard-filter rejections|Candidate context collected rows=)/i.test(value)) {
    return '';
  }
  if (/^Daily K-line (?:enrichment attempted|sources|quality flags|source ordering|source health):?/i.test(value)) {
    return '';
  }
  if (/^Daily K-line enrichment row errors:/i.test(value)) {
    return SCREENING_TEXT[language].dailyPartial;
  }
  if (/^Daily K-line enrichment skipped:/i.test(value)) {
    return SCREENING_TEXT[language].dailySkipped;
  }
  if (/^Candidate context row errors:/i.test(value)) {
    return SCREENING_TEXT[language].contextPartial;
  }
  if (/^Industry\/concepts enrichment:/i.test(value)) {
    return SCREENING_TEXT[language].industryPartial;
  }
  if (/^DSA deep analysis failed for /i.test(value)) {
    return SCREENING_TEXT[language].analysisPartial;
  }

  const snapshotFallback = value.match(/^Snapshot source fallback:\s*(.+)$/i);
  if (snapshotFallback) {
    const parsed = parseSourceDiagnostic(snapshotFallback[1]);
    if (parsed) {
      return screeningText(language, 'sourceFallback', { source: parsed.source, detail: summarizeScreeningDiagnostic(language, parsed.detail) });
    }
    return screeningText(language, 'sourceFallbackDetail', { detail: summarizeScreeningDiagnostic(language, snapshotFallback[1]) });
  }

  const parsed = parseSourceDiagnostic(value);
  if (parsed && KNOWN_SNAPSHOT_SOURCES.has(parsed.source.toLowerCase())) {
    return screeningText(language, 'sourceFallback', { source: parsed.source, detail: summarizeScreeningDiagnostic(language, parsed.detail) });
  }
  return truncateMessageDetail(value);
};

export const getScreenMessages = (language: UiLanguage, meta: ScreeningScreenResponse | null) => {
  if (!meta) {
    return [];
  }
  const messages: string[] = [];
  const seen = new Set<string>();
  [...toMessageList(meta.warnings), ...toMessageList(meta.sourceErrors), ...toMessageList(meta.llmParseErrors)].forEach(
    (value) => {
      const key = normalizeScreenMessageKey(language, value);
      if (seen.has(key)) {
        return;
      }
      const message = formatScreenMessage(language, value);
      if (!message) {
        return;
      }
      seen.add(key);
      messages.push(message);
    },
  );
  return messages;
};

export const isRunningScreenTask = (status: string | undefined | null) => status === 'pending' || status === 'processing';

export const formatScreenTaskFailure = (language: UiLanguage, value: string | null | undefined) => {
  const text = String(value || '').trim();
  if (!text) {
    return SCREENING_TEXT[language].taskFailed;
  }
  return screeningText(language, 'taskFailureDetail', { detail: summarizeScreeningDiagnostic(language, text) });
};

export const SCREENING_HOTSPOT_NO_CACHE_HINT = 'No cached Screening hotspot snapshot. Click refresh to fetch live hotspots.';

export const SCREENING_HOTSPOT_UNAVAILABLE_CODE = 'eastmoney_hotspot_unavailable';

export const formatHotspotEmptyMessage = (language: UiLanguage, result: ScreeningHotspotsResponse) => {
  const message = String(result.message || '').trim();
  const sourceErrors = result.sourceErrors || [];
  if (message && sourceErrors.includes(SCREENING_HOTSPOT_UNAVAILABLE_CODE)) {
    return language === 'en' && message === '热点源连接中断，暂无可用缓存。'
      ? SCREENING_TEXT.en.hotspotOffline : message;
  }
  if (message === SCREENING_HOTSPOT_NO_CACHE_HINT) {
    return SCREENING_TEXT[language].noHotspotCache;
  }
  const sourceError = sourceErrors[0];
  if (sourceError) {
    return screeningText(language, 'hotspotEmptyDetail', { detail: summarizeScreeningDiagnostic(language, sourceError) });
  }
  return SCREENING_TEXT[language].noHotspots;
};

export const hasLlmInsight = (item: ScreeningCandidate) =>
  Boolean(
    item.llmThesis ||
      item.llmSector ||
      item.llmTheme ||
      item.llmConfidence != null ||
      item.llmWatchItems?.length ||
      item.llmCatalysts?.length,
  );

export const getRiskClassName = (riskLevel: string | undefined) => {
  if (riskLevel === 'high') {
    return 'bg-danger/10 text-danger';
  }
  if (riskLevel === 'medium') {
    return 'bg-warning/10 text-warning';
  }
  if (riskLevel === 'low') {
    return 'bg-success/10 text-success';
  }
  return 'bg-surface text-secondary-text';
};

export const getRiskLabel = (language: UiLanguage, riskLevel: string | undefined) => {
  if (riskLevel === 'high') return SCREENING_TEXT[language].highRisk;
  if (riskLevel === 'medium') return SCREENING_TEXT[language].mediumRisk;
  if (riskLevel === 'low') return SCREENING_TEXT[language].lowRisk;
  return SCREENING_TEXT[language].riskUnknown;
};

export const getRouteTimeLabel = (language: UiLanguage, item: ScreeningHotspotDetail['route'][number]) => {
  const rawTime = item.publishedAt || item.date || item.time || '';
  if (!rawTime) {
    return SCREENING_TEXT[language].timeUnconfirmed;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(rawTime)) {
    return rawTime;
  }
  const parsed = new Date(rawTime);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleString(language === 'en' ? 'en-US' : 'zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  }
  return rawTime;
};

export const formatHotspotRouteTitle = (language: UiLanguage, value: string) => {
  const text = String(value || '').trim();
  const normalized = text.toLowerCase();
  if (normalized === 'current fermentation') {
    return SCREENING_TEXT[language].currentActivity;
  }
  if (normalized === 'news catalyst') {
    return SCREENING_TEXT[language].newsCatalyst;
  }
  return text || SCREENING_TEXT[language].hotspotChange;
};

export const formatHotspotRouteDescription = (language: UiLanguage, value: string) => {
  const text = String(value || '').trim();
  if (!text) {
    return SCREENING_TEXT[language].noDescription;
  }
  const parts = text.split(/\s*;\s*/).map((part) => part.trim()).filter(Boolean);
  if (parts.some((part) => /\b(?:heat|stage|leaders?)\b/i.test(part))) {
    const localized = parts.map((part) => {
      const heat = part.match(/^(.*?)\s+heat\s+(-?\d+(?:\.\d+)?)$/i);
      if (heat) {
        return screeningText(language, 'topicHeat', { topic: heat[1], heat: formatNumber(heat[2], 1) });
      }
      const stage = part.match(/^stage\s+(.+)$/i);
      if (stage) {
        return screeningText(language, 'stageValue', { stage: getHotspotStageLabel(language, stage[1]) });
      }
      const leaders = part.match(/^leaders?\s+(.+)$/i);
      if (leaders) {
        return screeningText(language, 'leadersValue', { leaders: leaders[1].split(/\s*,\s*/).filter(Boolean).join(language === 'en' ? ', ' : '、') });
      }
      return part;
    });
    return language === 'en' ? `${localized.join(', ')}.` : `${localized.join('，')}。`;
  }
  if (/Dsa[A-Z]|Provider\b|stock_board_|concept_constituents|leader_stocks|last_good_cache/i.test(text)) {
    return SCREENING_TEXT[language].hotspotUpdated;
  }
  return text;
};

export const getHotspotMissingFieldLabels = (language: UiLanguage, values: string[] | undefined) => {
  const labels = (values || []).map((value) => SCREENING_TEXT[language][HOTSPOT_MISSING_FIELD_LABELS[String(value).trim().toLowerCase()]] || SCREENING_TEXT[language].partialDetails);
  return [...new Set(labels)];
};

export const formatHotspotDiagnostic = (language: UiLanguage, value: string) => {
  const text = String(value || '').trim();
  const timeoutSeconds = text.match(/timed out after\s*(\d+(?:\.\d+)?)s/i);
  if (timeoutSeconds) {
    return screeningText(language, 'hotspotTimeoutSeconds', { seconds: timeoutSeconds[1] });
  }
  if (/timeout|timed out/i.test(text)) {
    return SCREENING_TEXT[language].hotspotTimeout;
  }
  if (/RemoteDisconnected|Connection aborted|ProtocolError|ConnectionPool|Max retries exceeded|ProxyError|NameResolutionError/i.test(text)) {
    return SCREENING_TEXT[language].hotspotConnection;
  }
  if (/eastmoney_hotspot_unavailable|returned no data|no live hotspot rows|\bempty\b/i.test(text)) {
    return SCREENING_TEXT[language].hotspotSourceEmpty;
  }
  if (/rate limit|too many requests|http\s*429/i.test(text)) {
    return SCREENING_TEXT[language].hotspotRateLimit;
  }
  if (/Dsa[A-Z]|Provider\b|stock_board_|concept_constituents|leader_stocks|last_good_cache|^[a-z0-9_.:-]+$/i.test(text)) {
    return SCREENING_TEXT[language].hotspotPartial;
  }
  if (/[\u0080-\uFFFF]/.test(text)) {
    return truncateMessageDetail(text);
  }
  return SCREENING_TEXT[language].hotspotPartial;
};

export const getHotspotDiagnosticMessages = (language: UiLanguage, values: string[] | undefined) =>
  [...new Set((values || []).map((value) => formatHotspotDiagnostic(language, value)).filter(Boolean))].slice(0, 4);

export const hasHotspotDetailDegradation = (detail: ScreeningHotspotDetail) => {
  if ((detail.missingFields || []).length > 0) {
    return true;
  }
  const qualityStatus = String(detail.qualityStatus || '').trim().toLowerCase();
  if (qualityStatus) {
    return qualityStatus !== 'available';
  }
  return (detail.sourceErrors || []).length > 0;
};

export const getHotspotFallbackLabel = (language: UiLanguage, detail: ScreeningHotspotDetail) => {
  if (detail.stale || detail.cacheUsed) {
    return detail.staleAgeHours != null
      ? screeningText(language, 'cacheAge', { hours: formatNumber(detail.staleAgeHours, 1) })
      : SCREENING_TEXT[language].cacheFallback;
  }
  return SCREENING_TEXT[language].backupSource;
};

export const getHotspotSummaryText = (language: UiLanguage, detail: ScreeningHotspotDetail, hotspot?: ScreeningHotspot) => {
  const summaryDetail = detail.summaryDetail || {};
  const heatScore = summaryDetail.heatScore ?? summaryDetail.heat_score ?? hotspot?.heatScore;
  const stage = summaryDetail.stage ?? hotspot?.stage ?? hotspot?.state;
  const rawLeaders = summaryDetail.leaders ?? hotspot?.leaders;
  const leaders = Array.isArray(rawLeaders)
    ? rawLeaders.map((value) => String(value).trim()).filter(Boolean).slice(0, 3)
    : [];
  const parts: string[] = [];
  if (heatScore != null && !Number.isNaN(Number(heatScore))) {
    parts.push(screeningText(language, 'heatValue', { heat: formatNumber(heatScore, 1) }));
  }
  if (stage) {
    parts.push(screeningText(language, 'stageValue', { stage: getHotspotStageLabel(language, stage) }));
  }
  if (leaders.length > 0) {
    parts.push(screeningText(language, 'leadersValue', { leaders: leaders.join(language === 'en' ? ', ' : '、') }));
  }
  if (parts.length > 0) {
    const topic = detail.name || detail.canonicalTopic || detail.topic;
    return language === 'en' ? `${topic}: ${parts.join(', ')}.` : `${topic}：${parts.join('，')}。`;
  }
  const summary = String(detail.summary || '').trim();
  if (summary && !/\b(?:heat|stage|leaders?|quality status|available|partial|stale|failed)\b|Dsa[A-Z]|Provider\b|stock_board_/i.test(summary)) {
    return summary;
  }
  return SCREENING_TEXT[language].hotspotLoaded;
};

export const buildHotspotPreviewDetail = (hotspot: ScreeningHotspot): ScreeningHotspotDetail => {
  const leaders = (hotspot.leaders || []).map((value) => String(value).trim()).filter(Boolean);
  const stage = hotspot.stage || hotspot.state || '';
  const heat = formatNumber(hotspot.heatScore, 1);
  const descriptionParts = heat === '-' ? [] : [`${hotspot.name || hotspot.topic} heat ${heat}`];
  if (stage) {
    descriptionParts.push(`stage ${stage}`);
  }
  if (leaders.length > 0) {
    descriptionParts.push(`leaders ${leaders.slice(0, 3).join(', ')}`);
  }
  const stocks = (hotspot.leaderStocks || []).slice(0, 10);
  return {
    enabled: true,
    provider: 'akshare',
    topic: hotspot.topic,
    name: hotspot.name || hotspot.topic,
    canonicalTopic: hotspot.topic,
    summaryDetail: {
      heatScore: hotspot.heatScore,
      stage: hotspot.stage || hotspot.state,
      leaders,
    },
    route: [{ title: 'current fermentation', description: descriptionParts.join('; ') }],
    stocks,
    stockCount: hotspot.sampleStockCount ?? stocks.length,
    sourceErrors: hotspot.sourceErrors,
    qualityStatus: hotspot.qualityStatus,
    missingFields: hotspot.missingFields,
    fallbackUsed: hotspot.fallbackUsed,
    stale: hotspot.stale,
    staleAgeHours: hotspot.staleAgeHours,
    cacheUsed: hotspot.cacheUsed,
    cachedAt: hotspot.cachedAt,
  };
};

export const stripHotspotSearchAugmentation = (detail: ScreeningHotspotDetail): ScreeningHotspotDetail => {
  const baseDetail: ScreeningHotspotDetail = {
    ...detail,
    route: (detail.route || []).filter((item) => !item.searchResult),
    ...(detail.timeline
      ? { timeline: detail.timeline.filter((item) => !item.searchResult) }
      : {}),
  };
  delete baseDetail.newsSearchRequested;
  delete baseDetail.newsSearchStatus;
  return baseDetail;
};

export const stripHotspotSearchAugmentationByTopic = (
  details: Record<string, ScreeningHotspotDetail>,
) => Object.fromEntries(
  Object.entries(details).map(([topic, detail]) => [topic, stripHotspotSearchAugmentation(detail)]),
) as Record<string, ScreeningHotspotDetail>;

export const getHotspotRouteItems = (detail: ScreeningHotspotDetail) => {
  const route = detail.route || [];
  if (route.length > 0) {
    return route;
  }
  return detail.timeline || [];
};

export const formatHotspotMetric = (language: UiLanguage, value: unknown, digits = 1) => {
  const formatted = formatNumber(value, digits);
  return formatted === '-' ? SCREENING_TEXT[language].watching : formatted;
};

export const getHotspotLeadersText = (language: UiLanguage, item: ScreeningHotspot) => {
  const leaders = (item.leaders || []).map((value) => String(value).trim()).filter(Boolean);
  if (leaders.length > 0) {
    return leaders.slice(0, 2).join(language === 'en' ? ', ' : '、');
  }
  return SCREENING_TEXT[language].watching;
};

export const getHotspotSampleText = (language: UiLanguage, item: ScreeningHotspot) => {
  if (item.sampleStockCount == null || Number.isNaN(Number(item.sampleStockCount))) {
    return SCREENING_TEXT[language].watchingStocks;
  }
  return screeningText(language, 'coveredStocks', { count: item.sampleStockCount });
};

export const formatStockChangeText = (language: UiLanguage, value: unknown) => {
  const formatted = formatNumber(value);
  return formatted === '-' ? SCREENING_TEXT[language].noQuote : `${formatted}%`;
};

export const formatHotspotUpdatedAt = (language: UiLanguage, value: string | null) => {
  if (!value) {
    return SCREENING_TEXT[language].needsRefresh;
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toLocaleString(language === 'en' ? 'en-US' : 'zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
};

export const getHotspotStrength = (language: UiLanguage, item: ScreeningHotspot, index: number) => {
  const heat = Number(item.heatScore ?? 0);
  const changePct = Number(item.changePct ?? 0);
  if (index === 0 || heat >= 90 || changePct >= 8) {
    return { label: SCREENING_TEXT[language].leadingStrength, className: 'bg-red-500/10 text-red-500' };
  }
  if (heat >= 80 || changePct >= 5) {
    return { label: SCREENING_TEXT[language].strong, className: 'bg-blue-500/10 text-blue-500' };
  }
  return { label: SCREENING_TEXT[language].moderateStrength, className: 'bg-cyan/10 text-cyan' };
};

export const HOTSPOT_ICON_RULES: Array<{
  pattern: RegExp;
  icon: React.ComponentType<{ className?: string }>;
  className: string;
}> = [
  { pattern: /金|银|铜|铝|铅|锌|钼|钴|镍|贵金属|矿|有色/, icon: Pickaxe, className: 'bg-orange-500/10 text-orange-500' },
  { pattern: /黄金|珠宝/, icon: Gem, className: 'bg-amber-500/10 text-amber-500' },
  { pattern: /油|气|能源|煤/, icon: Droplet, className: 'bg-yellow-700/10 text-yellow-700' },
  { pattern: /金融|券商|银行|保险|资本/, icon: Landmark, className: 'bg-orange-500/10 text-orange-500' },
  { pattern: /航空|机场|航天|运输/, icon: Plane, className: 'bg-blue-500/10 text-blue-500' },
  { pattern: /林业|农业|种植/, icon: Trees, className: 'bg-emerald-500/10 text-emerald-500' },
  { pattern: /医疗|诊断|卫生|医药/, icon: Stethoscope, className: 'bg-teal-500/10 text-teal-500' },
  { pattern: /食品|餐饮|酒/, icon: Utensils, className: 'bg-violet-500/10 text-violet-500' },
  { pattern: /工业|制造|修理|机械|设备/, icon: Wrench, className: 'bg-blue-500/10 text-blue-500' },
  { pattern: /租赁|地产|建筑/, icon: Building2, className: 'bg-emerald-500/10 text-emerald-500' },
  { pattern: /电|芯片|算力|AI|机器人/, icon: Factory, className: 'bg-indigo-500/10 text-indigo-500' },
  { pattern: /保险|安全/, icon: Shield, className: 'bg-blue-500/10 text-blue-500' },
];

export const getHotspotIcon = (topic: string) => {
  const match = HOTSPOT_ICON_RULES.find((rule) => rule.pattern.test(topic));
  return match || { icon: Activity, className: 'bg-cyan/10 text-cyan' };
};

// Store message renderers rather than translated strings. Async callbacks remain
// independent of UI language, so toggling it never restarts requests or polling.
export type ScreeningMessage = (language: UiLanguage) => string;

export const useScreeningMessage = (language: UiLanguage, initial?: ScreeningMessage) => {
  const [message, setMessage] = useState<{ render: ScreeningMessage } | null>(() => initial ? { render: initial } : null);
  const update = useCallback((next: ScreeningMessage | null) => {
    setMessage(next ? { render: next } : null);
  }, []);
  return [message?.render(language) || '', update] as const;
};

export const formatScreeningApiError = (language: UiLanguage, error: unknown, fallback: string): string => {
  if (language === 'zh') return toApiErrorMessage(error, fallback);
  const parsed = getParsedApiError(error);
  if (parsed.code === 'screening_screen_task_not_found') return SCREENING_TEXT[language].taskMissing;
  if (parsed.code === 'screening_unavailable') return SCREENING_TEXT[language].screeningNotReady;
  if (parsed.code === 'screening_screen_failed') return SCREENING_TEXT[language].screeningRequestFailed;
  if (parsed.category === 'upstream_timeout') return SCREENING_TEXT[language].requestTimeout;
  if (parsed.category === 'upstream_network' || parsed.category === 'local_connection_failed') {
    return SCREENING_TEXT[language].requestNetwork;
  }
  // Unknown server details are data, not translation keys. Preserve them.
  return parsed.rawMessage ? `${fallback}: ${parsed.rawMessage}` : fallback;
};

export const formatScreenTaskMessage = (language: UiLanguage, message: string | null | undefined, status: string) => {
  if (language === 'zh') return message || '';
  // Built-in task progress strings have no language field in the API. Match only
  // known messages; provider-written messages remain untouched.
  const progress: Record<string, string> = {
    '选股任务已提交': 'Screening task submitted',
    '任务执行中': 'Screening is in progress',
    '正在执行选股，外部数据源较慢时会持续后台运行': 'Screening will continue in the background while data sources respond',
    '正在补充入选股票的新闻与事件': 'Loading news and events for selected stocks',
    '任务执行完成': 'Task completed',
    '正在读取全市场快照': 'Loading the market snapshot',
    '正在读取美股样本快照': 'Loading the US stock sample',
    '正在补充候选行情与基本面': 'Enriching candidate quotes and fundamentals',
    '正在执行 LLM 候选重排': 'Reranking candidates with the LLM',
    '正在执行最终评分与风险校验': 'Applying final scores and risk checks',
    '选股核心流程完成': 'Core screening completed',
  };
  if (message && Object.hasOwn(progress, message)) return progress[message];
  const filtered = message?.match(/^快照筛选完成，保留 (\d+) 条候选$/);
  if (filtered) return `Snapshot filtering completed; ${filtered[1]} candidates retained`;
  const preparing = message?.match(/^选股已完成，正在整理 (\d+) 条候选$/);
  if (preparing) return `Screening complete. Preparing ${preparing[1]} candidates.`;
  if (message) return message;
  return screeningText(language, status === 'pending' ? 'taskPending' : status === 'processing' ? 'taskProcessing' : 'completed');
};
