import { historyApi } from '../../api/history';
import type { AnalysisReport, AnalyzeAsyncResponse, HistoryItem, StockBarItem } from '../../types/analysis';
import type { RunFlowSnapshotSource } from '../../types/runFlow';
import {
  FALLBACK_UNAMBIGUOUS_BARE_JPKR_CODES,
  normalizeStockCode,
  resolveUnambiguousBareJpKrStockCode,
  toAssetAwareCodeKey,
  type AssetAwareAssetType,
  type RegisteredStockCodeLookupItem,
} from '../../utils/stockCode';
import { shiftDateKey } from '../../utils/format';

export type MarketReviewNotice = {
  variant: 'success' | 'warning' | 'danger';
  title: string;
  message: string;
} | null;

export type RunFlowDrawerState =
  | { open: false }
  | { open: true; source: RunFlowSnapshotSource; title: string };

export type StockAnalysisNavigationState = {
  stockCode?: string;
  stockName?: string;
  autoAnalyze?: boolean;
  selectionSource?: string;
  skills?: string[];
};

export const DUPLICATE_BANNER_AUTO_DISMISS_MS = 5000;
export const BATCH_ANALYSIS_CHUNK_SIZE = 50;
export const TODAY_ANALYSIS_PAGE_SIZE = 100;
export const WATCHLIST_HISTORY_LOOKUP_CONCURRENCY = 4;
export const TASK_PANEL_COLLAPSED_STORAGE_KEY = 'dsa.home.taskPanelCollapsed';
export const SERVER_LOCAL_DATE_TIME_PATTERN = /^\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/;
export const FALLBACK_EXCHANGE_QUALIFIED_CODE_RE = /^(?:(?:sh|sz)\.?\d{5,6}|ss\.\d{6}|\d{5,6}\.(?:sh|ss|sz)|(?:sh\d{6}\.sh|ss\d{6}\.ss|sz\d{6}\.sz)|(?:csi\d{6}|\d{6}\.csi))$/i;
export const FALLBACK_INDEX_ONLY_CODE_RE = /^(?:(?:sh\.?000\d{3}|ss\.000\d{3}|000\d{3}\.(?:sh|ss)|sh000\d{3}\.sh|ss000\d{3}\.ss)|(?:sz\.?(?:399|980)\d{3}|(?:399|980)\d{3}\.sz|sz(?:399|980)\d{3}\.sz)|(?:csi\d{6}|\d{6}\.csi))$/i;
export const POSITIVE_RECORD_ID_RE = /^[1-9]\d*$/;
export const ISO_OFFSET_TIMESTAMP_RE = /^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|[+-]\d{2}:?\d{2})$/i;

export type DeepLinkSnapshotExpectation = {
  expectedQueryId?: string;
  expectedCreatedAt?: string;
};

export type PendingDeepLinkState = {
  code: string;
  recordId?: number;
  resolvedStockRecordId?: number;
  resolvedAllowSingleBackendMatch?: boolean;
  expectedQueryId?: string;
  expectedCreatedAt?: string;
  fallbackFromRecordId?: boolean;
  excludedRecordIds?: ReadonlyArray<number>;
  token: number;
};

export type DeepLinkFallbackResolution = 'none' | 'loading' | 'resolved' | 'empty';

export type DeepLinkFallbackNotice =
  | { kind: 'unavailable'; recordId: number; stockCode?: string; resolution: DeepLinkFallbackResolution }
  | { kind: 'stock_mismatch'; recordId: number; stockCode: string; resolution: DeepLinkFallbackResolution }
  | { kind: 'snapshot_mismatch'; recordId: number; stockCode?: string; resolution: DeepLinkFallbackResolution };

export function parseDeepLinkRecordId(value: string | null): number | undefined {
  if (!value || !POSITIVE_RECORD_ID_RE.test(value)) {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
}

export function parseIsoInstantMicroseconds(value: string): bigint | null {
  const match = ISO_OFFSET_TIMESTAMP_RE.exec(value.trim());
  if (!match) {
    return null;
  }
  const [, year, month, day, hour, minute, second, fraction = '', rawOffset] = match;
  const yearNum = Number(year);
  const monthNum = Number(month);
  const dayNum = Number(day);
  const hourNum = Number(hour);
  const minuteNum = Number(minute);
  const secondNum = Number(second);
  if (
    monthNum < 1
    || monthNum > 12
    || dayNum < 1
    || dayNum > 31
    || hourNum > 23
    || minuteNum > 59
    || secondNum > 59
  ) {
    return null;
  }
  const utcSecondsMs = Date.UTC(yearNum, monthNum - 1, dayNum, hourNum, minuteNum, secondNum);
  if (Number.isNaN(utcSecondsMs)) {
    return null;
  }
  const utcDate = new Date(utcSecondsMs);
  if (
    utcDate.getUTCFullYear() !== yearNum
    || utcDate.getUTCMonth() !== monthNum - 1
    || utcDate.getUTCDate() !== dayNum
  ) {
    return null;
  }
  const microsFraction = BigInt(fraction.slice(0, 6).padEnd(6, '0'));
  let offsetMinutes = 0;
  if (rawOffset.toUpperCase() !== 'Z') {
    const sign = rawOffset.startsWith('-') ? -1 : 1;
    const digits = rawOffset.slice(1).replace(':', '');
    const offsetHours = Number(digits.slice(0, 2));
    const offsetMins = Number(digits.slice(2, 4));
    if (offsetHours > 23 || offsetMins > 59) {
      return null;
    }
    offsetMinutes = sign * (offsetHours * 60 + offsetMins);
  }
  return BigInt(utcSecondsMs) * 1000n + microsFraction - BigInt(offsetMinutes) * 60_000_000n;
}

export function areSnapshotTimestampsEquivalent(expected: string, actual: string): boolean {
  const trimmedExpected = expected.trim();
  const trimmedActual = actual.trim();
  if (!trimmedExpected || !trimmedActual) {
    return false;
  }
  const expectedMicros = parseIsoInstantMicroseconds(trimmedExpected);
  const actualMicros = parseIsoInstantMicroseconds(trimmedActual);
  if (expectedMicros !== null && actualMicros !== null) {
    return expectedMicros === actualMicros;
  }
  return trimmedExpected === trimmedActual;
}

export function doesReportMatchDeepLinkSnapshot(
  expectation: DeepLinkSnapshotExpectation,
  report: AnalysisReport,
): boolean {
  if (expectation.expectedQueryId !== undefined) {
    const actualQueryId = (report.meta.queryId ?? '').trim();
    if (actualQueryId !== expectation.expectedQueryId) {
      return false;
    }
  }
  if (expectation.expectedCreatedAt !== undefined) {
    const actualCreatedAt = (report.meta.createdAt ?? '').trim();
    if (!areSnapshotTimestampsEquivalent(expectation.expectedCreatedAt, actualCreatedAt)) {
      return false;
    }
  }
  return true;
}

export function resolveBareJpKrStockCodeForDeepLink(
  code: string,
  stockIndex: ReadonlyArray<RegisteredStockCodeLookupItem>,
  useFallbackSnapshot: boolean,
): string | null {
  const fromLoadedIndex = resolveUnambiguousBareJpKrStockCode(stockIndex, code);
  if (fromLoadedIndex) {
    return fromLoadedIndex;
  }
  if (useFallbackSnapshot && stockIndex.length === 0) {
    return FALLBACK_UNAMBIGUOUS_BARE_JPKR_CODES[code.trim().toUpperCase()] ?? null;
  }
  return null;
}

export function normalizeLegacyStockAliasForDeepLink(
  code: string,
  stockIndex: ReadonlyArray<RegisteredStockCodeLookupItem>,
  useFallbackSnapshot = false,
): string {
  const trimmed = code.trim();
  if (!trimmed) return '';
  const ssPrefixMatch = /^SS\.?(\d{5,6})$/i.exec(trimmed);
  if (ssPrefixMatch) {
    return ssPrefixMatch[1];
  }
  const dottedHkMatch = /^HK\.(\d{1,5})$/i.exec(trimmed);
  if (dottedHkMatch) {
    return `HK${dottedHkMatch[1].padStart(5, '0')}`;
  }
  const usSuffixMatch = /^([A-Z]{1,5}(?:[.-][A-Z]{1,2})?)\.US$/i.exec(trimmed);
  if (usSuffixMatch) {
    return usSuffixMatch[1].toUpperCase();
  }
  const usLowerPrefixMatch = /^us([A-Z]{1,5}(?:[.-][A-Z]{1,2})?)$/.exec(trimmed);
  if (usLowerPrefixMatch) {
    return usLowerPrefixMatch[1].toUpperCase();
  }
  const usDottedPrefixMatch = /^US\.([A-Za-z]{1,5}(?:[.-][A-Za-z]{1,2})?)$/i.exec(trimmed);
  if (usDottedPrefixMatch) {
    return usDottedPrefixMatch[1].toUpperCase();
  }
  const bareJpKr = resolveBareJpKrStockCodeForDeepLink(trimmed, stockIndex, useFallbackSnapshot);
  if (bareJpKr) {
    return bareJpKr;
  }
  return trimmed;
}

export function canonicalizeStockLookupForDeepLink(
  code: string,
  stockIndex: ReadonlyArray<RegisteredStockCodeLookupItem>,
  useFallbackSnapshot = false,
): string {
  const normalizedAlias = normalizeLegacyStockAliasForDeepLink(code, stockIndex, useFallbackSnapshot);
  if (!normalizedAlias) return '';
  const normalized = normalizeStockCode(normalizedAlias);
  if (/^[a-z]{1,5}(?:[.-][a-z]{1,2})?$/i.test(normalized)) {
    return normalized.toUpperCase();
  }
  return normalized;
}

export function parseCandidateTimestampMs(value?: string): number {
  if (!value) {
    return Number.NaN;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return Number.NaN;
  }
  const normalized = SERVER_LOCAL_DATE_TIME_PATTERN.test(trimmed)
    ? `${trimmed.replace(' ', 'T')}+08:00`
    : trimmed;
  return Date.parse(normalized);
}

export function compareLocalCandidatesRecency(
  left: { id: number; timestamp?: string },
  right: { id: number; timestamp?: string },
): number {
  const leftMicros = left.timestamp ? parseIsoInstantMicroseconds(left.timestamp) : null;
  const rightMicros = right.timestamp ? parseIsoInstantMicroseconds(right.timestamp) : null;
  if (leftMicros !== null && rightMicros !== null && leftMicros !== rightMicros) {
    return rightMicros > leftMicros ? 1 : -1;
  }
  const leftMs = parseCandidateTimestampMs(left.timestamp);
  const rightMs = parseCandidateTimestampMs(right.timestamp);
  if (!Number.isNaN(leftMs) && !Number.isNaN(rightMs) && leftMs !== rightMs) {
    return rightMs - leftMs;
  }
  return right.id - left.id;
}

export function buildDeepLinkHistoryQueryCodes(
  rawCode: string,
  lookupCode: string,
  options: { isIndex: boolean; includeCommonLegacyAliases?: boolean },
): string[] {
  const codes: string[] = [];
  const addCode = (candidate: string) => {
    const trimmed = candidate.trim();
    if (trimmed && !codes.includes(trimmed)) {
      codes.push(trimmed);
    }
  };

  addCode(lookupCode);
  if (rawCode !== lookupCode) {
    addCode(rawCode);
  }

  if (options.includeCommonLegacyAliases && !options.isIndex) {
    if (/^[A-Z]{1,5}(?:\.[A-Z]{1,2})?$/.test(lookupCode)) {
      addCode(`${lookupCode}.US`);
      addCode(`US.${lookupCode}`);
    } else if (/^HK\d{5}$/.test(lookupCode)) {
      const digits = lookupCode.slice(2);
      const unpadded = digits.replace(/^0+/, '');
      if (digits.startsWith('0') && unpadded.length > 0 && unpadded.length < 4) {
        addCode(`${digits.slice(1)}.HK`);
        addCode(`HK.${digits.slice(1)}`);
      }
      addCode(`HK.${digits}`);
      if (unpadded.length > 0 && unpadded !== digits) {
        addCode(`HK.${unpadded}`);
        addCode(`HK${unpadded}`);
      }
    }
  }

  return codes;
}

export function canonicalizeFallbackIndexCode(value: string): string {
  const trimmed = value.trim().toLowerCase();
  const mixedMatch = /^(sh|ss|sz)(\d{6})\.\1$/.exec(trimmed);
  if (mixedMatch) {
    const market = mixedMatch[1] === 'ss' ? 'sh' : mixedMatch[1];
    return `${market}${mixedMatch[2]}`;
  }
  const prefixMatch = /^(?:(sh|sz)\.?|(ss)\.|(csi))(\d{5,6})$/.exec(trimmed);
  if (prefixMatch) {
    const rawMarket = prefixMatch[1] ?? prefixMatch[2] ?? prefixMatch[3];
    const market = rawMarket === 'ss' ? 'sh' : rawMarket;
    return `${market}${prefixMatch[4]}`;
  }
  const suffixMatch = /^(\d{5,6})\.(sh|ss|sz|csi)$/.exec(trimmed);
  if (suffixMatch) {
    const market = suffixMatch[2] === 'ss' ? 'sh' : suffixMatch[2];
    return `${market}${suffixMatch[1]}`;
  }
  return trimmed;
}

export type BatchAnalyzeStatus = {
  variant: 'success' | 'warning' | 'danger';
  message: string;
} | null;

export type WatchlistHistoryLookupState = {
  signature: string;
  settledKeys: Set<string>;
  failedKeys: Set<string>;
};

export type WatchlistHistoryLookupResult = {
  code: string;
  item: HistoryItem | null;
  failed: boolean;
};

export async function lookupWatchlistHistory(
  codes: string[],
  isCanceled: () => boolean,
  signal: AbortSignal,
): Promise<WatchlistHistoryLookupResult[]> {
  const results: Array<WatchlistHistoryLookupResult | undefined> = new Array(codes.length);
  let nextIndex = 0;

  const runWorker = async () => {
    while (!isCanceled()) {
      const index = nextIndex;
      if (index >= codes.length) {
        return;
      }
      nextIndex += 1;
      const code = codes[index];
      try {
        const response = await historyApi.getList(
          { stockCode: code, limit: 1 },
          { signal },
        );
        results[index] = { code, item: response.items[0] ?? null, failed: false };
      } catch {
        results[index] = { code, item: null, failed: true };
      }
    }
  };

  const workerCount = Math.min(WATCHLIST_HISTORY_LOOKUP_CONCURRENCY, codes.length);
  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return results.filter((entry): entry is WatchlistHistoryLookupResult => entry !== undefined);
}

export function getShanghaiDateKey(value?: string | null): string {
  if (!value) return '';
  const trimmed = value.trim();
  const normalized = SERVER_LOCAL_DATE_TIME_PATTERN.test(trimmed)
    ? `${trimmed.replace(' ', 'T')}+08:00`
    : trimmed;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(date);
}

export function getShanghaiTimeValue(value?: string | null): number {
  if (!value) return 0;
  const trimmed = value.trim();
  const normalized = SERVER_LOCAL_DATE_TIME_PATTERN.test(trimmed)
    ? `${trimmed.replace(' ', 'T')}+08:00`
    : trimmed;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

export function getStockCodeKey(code?: string | null, assetType?: AssetAwareAssetType | null): string {
  // Direct delegation: `toAssetAwareCodeKey` already treats unknown/stock codes
  // with the existing stock normalization, so no extra branching is needed.
  return toAssetAwareCodeKey(code, assetType);
}

export function chunkStockCodes(codes: string[]): string[][] {
  const chunks: string[][] = [];
  for (let index = 0; index < codes.length; index += BATCH_ANALYSIS_CHUNK_SIZE) {
    chunks.push(codes.slice(index, index + BATCH_ANALYSIS_CHUNK_SIZE));
  }
  return chunks;
}

export function readTaskPanelCollapsedPreference(): boolean | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const rawValue = window.sessionStorage.getItem(TASK_PANEL_COLLAPSED_STORAGE_KEY);
    if (rawValue === 'true') return true;
    if (rawValue === 'false') return false;
    return null;
  } catch {
    return null;
  }
}

export function writeTaskPanelCollapsedPreference(collapsed: boolean): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.sessionStorage.setItem(TASK_PANEL_COLLAPSED_STORAGE_KEY, String(collapsed));
  } catch {
    // Session storage is best-effort; keep the in-memory toggle state working.
  }
}

export function countBatchAccepted(result: AnalyzeAsyncResponse): { accepted: number; duplicates: number; rejected: number } {
  if ('accepted' in result) {
    return {
      accepted: result.accepted.length,
      duplicates: result.duplicates.length,
      rejected: result.rejected?.length ?? 0,
    };
  }
  return { accepted: 1, duplicates: 0, rejected: 0 };
}

export function toStockBarItemFromHistoryItem(item: HistoryItem): StockBarItem {
  return {
    id: item.id,
    stockCode: item.stockCode,
    stockName: item.stockName,
    reportType: item.reportType,
    sentimentScore: item.sentimentScore,
    operationAdvice: item.operationAdvice,
    action: item.action ?? null,
    actionLabel: item.actionLabel ?? null,
    analysisCount: 0,
    lastAnalysisTime: item.createdAt,
    modelUsed: item.modelUsed,
    marketPhaseSummary: item.marketPhaseSummary ?? null,
    assetType: item.assetType,
  };
}

export async function getTodayAnalysisItems(dateKey: string): Promise<StockBarItem[]> {
  const items: StockBarItem[] = [];
  let loadedRecordCount = 0;
  let page = 1;

  while (true) {
    const response = await historyApi.getList({
      // History dates are filtered in the server's local timezone. Query the
      // adjacent dates too, then apply the exact Shanghai-day filter below.
      startDate: shiftDateKey(dateKey, -1),
      endDate: shiftDateKey(dateKey, 1),
      page,
      limit: TODAY_ANALYSIS_PAGE_SIZE,
    });

    loadedRecordCount += response.items.length;
    for (const item of response.items) {
      if (item.stockCode === 'MARKET' || item.reportType === 'market_review') {
        continue;
      }
      items.push(toStockBarItemFromHistoryItem(item));
    }

    if (
      response.items.length === 0
      || response.items.length < TODAY_ANALYSIS_PAGE_SIZE
      || loadedRecordCount >= response.total
    ) {
      break;
    }

    page += 1;
  }

  return items;
}

