import type { UiLanguage } from '../../i18n/uiText';
import { BACKTEST_PHASE_LABELS, BACKTEST_TEXT } from '../../locales/featureText';
import type { BacktestPhaseFilter, BacktestResultItem, PerformanceMetrics } from '../../types/backtest';
import { getMarketPhaseSummaryLabel } from '../../utils/marketPhase';

export const BACKTEST_INPUT_CLASS =
  'input-surface input-focus-glow h-11 w-full rounded-xl border bg-transparent px-4 text-sm transition-all focus:outline-none disabled:cursor-not-allowed disabled:opacity-60';
export const BACKTEST_COMPACT_INPUT_CLASS =
  'input-surface input-focus-glow h-10 rounded-xl border bg-transparent px-3 py-2 text-xs transition-all focus:outline-none disabled:cursor-not-allowed disabled:opacity-60';
export type BacktestText = (typeof BACKTEST_TEXT)[UiLanguage];
export interface AppliedBacktestFilters {
  code?: string;
  windowDays?: number;
  analysisDateFrom?: string;
  analysisDateTo?: string;
  phase: BacktestPhaseFilter;
}
export function pct(value?: number | null): string {
  if (value == null) return '--';
  return `${value.toFixed(1)}%`;
}
export function phaseLabel(row: BacktestResultItem, language: UiLanguage): string {
  const label = getMarketPhaseSummaryLabel(row.marketPhaseSummary, language);
  if (label) {
    return label
      .replace('市场阶段: ', '')
      .replace('市场阶段：', '')
      .replace('Market phase: ', '');
  }
  return (row.marketPhase ? BACKTEST_PHASE_LABELS[language][row.marketPhase] : undefined) || row.marketPhase || '--';
}
export function normalizeBacktestCode(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.toUpperCase();
}
export function parseEvalWindowDays(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }

  const parsed = parseInt(trimmed, 10);
  if (Number.isNaN(parsed) || parsed < 1) {
    return undefined;
  }

  return parsed;
}
export function buildWorkspaceReportHref(
  row: Pick<BacktestResultItem, 'code' | 'analysisHistoryId' | 'analysisQueryId' | 'analysisCreatedAt'>,
): string {
  const baseHref = `/?stock=${encodeURIComponent(row.code)}`;
  const { analysisHistoryId, analysisQueryId, analysisCreatedAt } = row;
  if (typeof analysisHistoryId !== 'number' || !Number.isSafeInteger(analysisHistoryId) || analysisHistoryId <= 0) {
    return baseHref;
  }

  let href = `${baseHref}&recordId=${encodeURIComponent(String(analysisHistoryId))}`;
  const trimmedCreatedAt = typeof analysisCreatedAt === 'string' ? analysisCreatedAt.trim() : '';
  if (analysisQueryId !== undefined) {
    const normalizedQueryId = typeof analysisQueryId === 'string' ? analysisQueryId.trim() : '';
    href += `&queryId=${encodeURIComponent(normalizedQueryId)}`;
  }
  if (trimmedCreatedAt) {
    href += `&createdAt=${encodeURIComponent(trimmedCreatedAt)}`;
  }
  return href;
}
export function labelFromMap(value: string | null | undefined, labels: Record<string, string>): string {
  if (!value) return '--';
  return labels[value] ?? value;
}

export function classifySimulatedPnl(row: BacktestResultItem): 'win' | 'loss' | 'neutral' | null {
  if (typeof row.simulatedReturnPct !== 'number' || !Number.isFinite(row.simulatedReturnPct)) {
    return null;
  }
  if (row.simulatedReturnPct > 0) return 'win';
  if (row.simulatedReturnPct < 0) return 'loss';
  return 'neutral';
}



export function phaseBreakdownText(metrics: PerformanceMetrics, language: UiLanguage): string | null {
  const breakdown = metrics.diagnostics?.phaseBreakdown;
  if (!breakdown || typeof breakdown !== 'object') return null;
  const item = breakdown as Record<string, unknown>;
  const phaseLabels = BACKTEST_PHASE_LABELS[language];
  const parts = [
    [phaseLabels.premarket, item.premarket],
    [phaseLabels.intraday, item.intraday],
    [phaseLabels.postmarket, item.postmarket],
    [phaseLabels.unknown, item.unknown],
  ]
    .map(([label, value]) => `${label} ${Number(value || 0)}`)
    .join(' / ');
  return parts;
}
export function fmtPrice(value?: number | null): string {
  if (value == null || !Number.isFinite(value)) return '--';
  return value.toFixed(2);
}
export function fmtSignedPct(value?: number | null): string {
  if (value == null || !Number.isFinite(value)) return '--';
  return `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;
}
