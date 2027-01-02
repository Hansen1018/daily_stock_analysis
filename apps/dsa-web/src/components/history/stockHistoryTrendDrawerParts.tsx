/* eslint-disable react-refresh/only-export-components -- shared helper module is co-located with its rendering components */
import { useUiLanguage } from '../../contexts/UiLanguageContext';
import type { UiLanguage, UiTextKey } from '../../i18n/uiText';
import type { AnalysisReport, DecisionAction, HistoryItem, StockHistoryFilters, StockHistoryRange } from '../../types/analysis';
import { getDecisionActionLabel, getDecisionActionTone } from '../../utils/decisionAction';
import type { DecisionActionLabelMap, DecisionActionTone } from '../../utils/decisionAction';
import { formatDateTime, formatShortDateTime } from '../../utils/format';
import { areAssetAwareCodesEquivalent } from '../../utils/stockCode';
import type React from 'react';



export interface StockHistoryTrendDrawerProps {
  report: AnalysisReport;
  items: HistoryItem[];
  deltaItems?: HistoryItem[];
  total: number;
  hasMore: boolean;
  isLoading: boolean;
  isLoadingMore: boolean;
  error?: unknown;
  filters: StockHistoryFilters;
  onClose: () => void;
  onRangeChange: (range: StockHistoryRange) => void;
  onLoadMore: () => void;
  onSelectRecord: (recordId: number) => void;
  onRetry: () => void;
}



export const RANGE_OPTIONS: Array<{ value: StockHistoryRange; labelKey: UiTextKey }> = [
  { value: 'all', labelKey: 'stockTrend.allHistory' },
  { value: '30d', labelKey: 'stockTrend.window30' },
  { value: '90d', labelKey: 'stockTrend.window90' },
];



export const isPresent = <T,>(value: T | null | undefined): value is T =>
  value !== undefined && value !== null && value !== '';



export const formatNumber = (value?: number, digits = 2): string =>
  typeof value === 'number' && Number.isFinite(value) ? value.toFixed(digits) : '--';



export const formatChangePct = (value?: number): string => {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '--';
  }
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
};



export const formatHistoryTime = (value?: string | null, language?: UiLanguage): string =>
  formatShortDateTime(value, language);



export const getPriceChangeStyle = (value?: number): React.CSSProperties | undefined => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value === 0) {
    return undefined;
  }
  return { color: value > 0 ? 'var(--home-price-up)' : 'var(--home-price-down)' };
};



export const formatModelName = (value: string | undefined, t: (key: UiTextKey, params?: Record<string, string | number>) => string): string => {
  const model = value?.trim();
  if (!model) {
    return t('stockTrend.neverRecorded');
  }
  const parts = model.split('/').filter(Boolean);
  return parts[parts.length - 1] || model;
};



export type AdviceSource = Pick<HistoryItem, 'operationAdvice' | 'trendPrediction' | 'action' | 'actionLabel'>;



export const formatAdviceParts = (item: AdviceSource, actionLabels: DecisionActionLabelMap): string[] => {
  const actionLabel = getDecisionActionLabel(item.action, item.actionLabel, null, null, actionLabels);
  const adviceText = actionLabel || item.operationAdvice?.trim();
  const parts = [actionLabel?.trim(), item.trendPrediction?.trim()]
    .filter((part): part is string => Boolean(part));
  if (!actionLabel && adviceText) {
    return [adviceText, ...(item.trendPrediction?.trim() ? [item.trendPrediction.trim()] : [])];
  }
  return parts.length ? parts : ['--'];
};



export const formatAdvice = (item: AdviceSource, actionLabels: DecisionActionLabelMap): string =>
  formatAdviceParts(item, actionLabels)[0];



export const MS_PER_DAY = 86_400_000;


export const MARKET_REVIEW_HISTORY_CODE = 'MARKET';


export const ISO_DATE_PREFIX_RE = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/;



export const isMarketReviewReport = (report: AnalysisReport): boolean =>
  report.meta.reportType === 'market_review' ||
  (report.meta.stockCode ?? '').trim().toUpperCase() === MARKET_REVIEW_HISTORY_CODE;



export const isMarketReviewItem = (item: HistoryItem): boolean =>
  item.reportType === 'market_review' ||
  (item.stockCode ?? '').trim().toUpperCase() === MARKET_REVIEW_HISTORY_CODE;



export interface DatedHistoryEntry {
  item: HistoryItem;
  timestampMs: number;
  subMsMicros: number;
}



export const getSortedValidEntries = (items: HistoryItem[]): DatedHistoryEntry[] => {
  const seenIds = new Set<number>();
  const validEntries: DatedHistoryEntry[] = [];

  for (const item of items) {
    if (seenIds.has(item.id)) {
      continue;
    }
    seenIds.add(item.id);
    const instant = parseCreatedAtInstant(item.createdAt);
    if (instant === null) {
      continue;
    }
    validEntries.push({
      item,
      timestampMs: instant.timestampMs,
      subMsMicros: instant.subMsMicros,
    });
  }

  validEntries.sort(
    (a, b) =>
      b.timestampMs - a.timestampMs ||
      b.subMsMicros - a.subMsMicros ||
      b.item.id - a.item.id,
  );
  return validEntries;
};



export const getTargetEntries = (
  sortedEntries: DatedHistoryEntry[],
  report: AnalysisReport,
): DatedHistoryEntry[] => {
  if (isMarketReviewReport(report)) {
    return sortedEntries.filter((entry) => isMarketReviewItem(entry.item));
  }
  return sortedEntries.filter(
    (entry) =>
      !isMarketReviewItem(entry.item) &&
      areAssetAwareCodesEquivalent(
        entry.item.stockCode,
        entry.item.assetType,
        report.meta.stockCode,
        report.meta.assetType,
      ),
  );
};



export interface ParsedInstant {
  timestampMs: number;
  subMsMicros: number;
}



export const FRACTIONAL_SECONDS_RE = /[T ]\d{2}:\d{2}:\d{2}\.(\d+)/;



export const parseCreatedAtInstant = (value?: string | null): ParsedInstant | null => {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const datePrefix = ISO_DATE_PREFIX_RE.exec(trimmed);
  if (datePrefix) {
    const year = Number(datePrefix[1]);
    const month = Number(datePrefix[2]);
    const day = Number(datePrefix[3]);
    const check = new Date(Date.UTC(year, month - 1, day));
    if (
      check.getUTCFullYear() !== year ||
      check.getUTCMonth() !== month - 1 ||
      check.getUTCDate() !== day
    ) {
      return null;
    }
  }
  const fracMatch = FRACTIONAL_SECONDS_RE.exec(trimmed);
  const micros = fracMatch ? Number(fracMatch[1].slice(0, 6).padEnd(6, '0')) : 0;
  // Normalize fractional digits to 3-digit ms before Date.parse so engines never round >= .xxx500 up by 1ms.
  const normalizedForParse = fracMatch
    ? trimmed.replace(
        /\.\d+/,
        `.${String(Math.floor(micros / 1000)).padStart(3, '0')}`,
      )
    : trimmed;
  const ms = Date.parse(normalizedForParse);
  if (!Number.isFinite(ms)) {
    return null;
  }
  return {
    timestampMs: ms,
    subMsMicros: micros % 1000,
  };
};



export interface ComparableAdvice {
  action: DecisionAction | null;
  label: string;
  tone: DecisionActionTone;
}



export const resolveStandaloneInjectedId = (
  items: HistoryItem[],
  report: AnalysisReport,
  hasMore: boolean,
): number | null => {
  if (!hasMore) {
    return null;
  }
  // Standalone fallback when caller omits `deltaItems`: detect the prepended
  // older selected report pattern produced by `includeSelectedReport`.
  if (items.length >= 2 && items[0].id === report.meta.id) {
    const first = parseCreatedAtInstant(items[0].createdAt);
    const second = parseCreatedAtInstant(items[1].createdAt);
    if (
      first !== null &&
      second !== null &&
      (first.timestampMs < second.timestampMs ||
        (first.timestampMs === second.timestampMs && first.subMsMicros < second.subMsMicros))
    ) {
      return items[0].id;
    }
  }
  return null;
};



export const resolveComparableAdvice = (
  item: AdviceSource,
  actionLabels: DecisionActionLabelMap,
): ComparableAdvice | null => {
  // Only compare structured `action` or explicit `actionLabel`; raw `operationAdvice`
  // can be ambiguous/unparsed across languages (e.g. "buy or sell" vs "买入或卖出").
  const structuredLabel = getDecisionActionLabel(item.action, item.actionLabel, null, null, actionLabels);
  const label = (structuredLabel || '').trim();
  if (!label) {
    return null;
  }
  return {
    action: item.action ?? null,
    label,
    tone: getDecisionActionTone(item.action, item.actionLabel, item.operationAdvice),
  };
};



export interface LatestDelta {
  scoreDelta: number | null;
  scoreDeltaText: string | null;
  actionDelta: {
    changed: boolean;
    previousLabel: string;
    previousTone: DecisionActionTone;
    latestLabel: string;
    latestTone: DecisionActionTone;
  } | null;
  elapsedDays: number | null;
}



export const normalizeScoreDelta = (latestScore?: number, previousScore?: number): number | null => {
  if (
    typeof latestScore !== 'number' ||
    !Number.isFinite(latestScore) ||
    typeof previousScore !== 'number' ||
    !Number.isFinite(previousScore)
  ) {
    return null;
  }
  const raw = latestScore - previousScore;
  const rounded = Number.isInteger(raw) ? raw : Number(raw.toFixed(1));
  return rounded === 0 ? 0 : rounded;
};



export const computeLatestDelta = (
  targetEntries: DatedHistoryEntry[],
  report: AnalysisReport,
  actionLabels: DecisionActionLabelMap,
): LatestDelta | null => {
  // Market review history shares `MARKET` across regions/languages and stores a
  // placeholder score (50) plus localized "view review" copy, never a trading signal delta.
  if (isMarketReviewReport(report) || targetEntries.length < 2) {
    return null;
  }

  // `targetEntries` is already deduped by id, sorted newest-first by valid timestamp
  // (id desc tie-break), and filtered to records asset-aware equivalent to `report.meta`.
  const latest = targetEntries[0];
  const previous = targetEntries[1];

  const scoreDelta = normalizeScoreDelta(latest.item.sentimentScore, previous.item.sentimentScore);
  const scoreDeltaText = scoreDelta === null
    ? null
    : scoreDelta > 0
      ? `+${scoreDelta}`
      : `${scoreDelta}`;

  const latestAdvice = resolveComparableAdvice(latest.item, actionLabels);
  const previousAdvice = resolveComparableAdvice(previous.item, actionLabels);
  const actionDelta = latestAdvice && previousAdvice
    ? {
        changed:
          latestAdvice.action && previousAdvice.action
            ? latestAdvice.action !== previousAdvice.action
            : latestAdvice.label !== previousAdvice.label,
        previousLabel: previousAdvice.label,
        previousTone: previousAdvice.tone,
        latestLabel: latestAdvice.label,
        latestTone: latestAdvice.tone,
      }
    : null;

  if (scoreDelta === null && actionDelta === null) {
    return null;
  }

  const elapsedDays = latest.timestampMs >= previous.timestampMs
    ? Math.floor((latest.timestampMs - previous.timestampMs) / MS_PER_DAY)
    : null;

  return {
    scoreDelta,
    scoreDeltaText,
    actionDelta,
    elapsedDays,
  };
};



export const getScoreDeltaClassName = (delta: number): string => {
  if (delta > 0) return 'text-success';
  if (delta < 0) return 'text-danger';
  return 'text-secondary-text';
};



export const summarizeView = (
  items: HistoryItem[],
  report: AnalysisReport,
  t: (key: UiTextKey, params?: Record<string, string | number>) => string,
  actionLabels: DecisionActionLabelMap,
  language: UiLanguage,
  currentId?: number,
  latestItem?: HistoryItem,
) => {
  const scores = items
    .map((item) => item.sentimentScore)
    .filter((score): score is number => typeof score === 'number' && Number.isFinite(score));
  const current = items.find((item) => item.id === currentId) || items[0];
  const models = new Map<string, number>();
  items.forEach((item) => {
    const model = formatModelName(item.modelUsed, t);
    models.set(model, (models.get(model) || 0) + 1);
  });

  const averageScore = scores.length
    ? scores.reduce((sum, score) => sum + score, 0) / scores.length
    : undefined;
  const modelEntries = Array.from(models.entries()).sort((a, b) => b[1] - a[1]);
  const currentModel = formatModelName(current?.modelUsed || report.meta.modelUsed, t);

  return {
    currentScore: current?.sentimentScore ?? report.summary.sentimentScore,
    currentAdvice: current
      ? formatAdvice(current, actionLabels)
      : formatAdvice({
          operationAdvice: report.summary.operationAdvice,
          action: report.summary.action,
          actionLabel: report.summary.actionLabel,
          trendPrediction: report.summary.trendPrediction,
        }, actionLabels),
    averageScore,
    latestTime: formatDateTime(latestItem?.createdAt || report.meta.createdAt, language),
    modelSummary: modelEntries
      .map(([model, count]) => `${model} ${t('stockTrend.modelCountSuffix', { count })}`)
      .join(' / ') || t('stockTrend.neverRecorded'),
    currentModel,
    modelCount: modelEntries.length,
  };
};



export const MetricCard: React.FC<{ label: string; value: React.ReactNode; hint?: string; title?: string }> = ({
  label,
  value,
  hint,
  title,
}) => (
  <div className="rounded-xl border border-border/70 bg-background/45 px-4 py-3">
    <p className="text-xs text-secondary-text">{label}</p>
    <p className="mt-1 truncate text-lg font-semibold text-foreground" title={title}>
      {value}
    </p>
    {hint ? <p className="mt-1 text-xs text-muted-text">{hint}</p> : null}
  </div>
);



export const RangeControls: React.FC<{
  filters: StockHistoryFilters;
  onRangeChange: (range: StockHistoryRange) => void;
}> = ({ filters, onRangeChange }) => {
  const { t } = useUiLanguage();

  return (
    <div className="flex flex-wrap items-center gap-2">
      {RANGE_OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onRangeChange(option.value)}
          className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
            filters.range === option.value
              ? 'border-primary/50 bg-primary/10 text-primary'
              : 'border-border/70 bg-background/50 text-secondary-text hover:bg-hover hover:text-foreground'
          }`}
        >
          {t(option.labelKey)}
        </button>
      ))}
    </div>
  );
};
