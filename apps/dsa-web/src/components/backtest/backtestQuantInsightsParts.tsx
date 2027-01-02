/* eslint-disable react-refresh/only-export-components -- shared helper module is co-located with its rendering components */
import React, { useMemo } from 'react';
import { TrendingUp } from 'lucide-react';
import type { UiLanguage } from '../../i18n/uiText';
import { BACKTEST_QUANT_TEXT } from '../../locales/backtestQuantText';
import type { BacktestEquityPoint } from '../../types/backtest';

const LEGACY_PRE_V1_2_ENGINES = new Set(['v1', '1', '1.0', 'v1.1', '1.1']);

export function usesLegacyPerSampleCompounding(engineVersion?: string | null): boolean {
  const normalized = (engineVersion ?? '').trim().toLowerCase();
  return Boolean(normalized) && LEGACY_PRE_V1_2_ENGINES.has(normalized);
}

export function fmtSignedPct(value: number | null | undefined, decimals = 2): string {
  if (value == null || !Number.isFinite(value)) return '--';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(decimals)}%`;
}

export function fmtUnsignedPct(value: number | null | undefined, decimals = 2): string {
  if (value == null || !Number.isFinite(value)) return '--';
  return `${value.toFixed(decimals)}%`;
}

export function fmtRatio(value: number | null | undefined, decimals = 2): string {
  if (value == null || !Number.isFinite(value)) return '--';
  return value.toFixed(decimals);
}

export interface ParsedAdviceRow {
  advice: string;
  total: number;
  win: number;
  loss: number;
  neutral: number;
  winRatePct: number | null;
}

export function parseAdviceBreakdown(raw: Record<string, unknown> | undefined): ParsedAdviceRow[] {
  if (!raw || typeof raw !== 'object') return [];
  const rows: ParsedAdviceRow[] = [];
  for (const [advice, bucket] of Object.entries(raw)) {
    if (!bucket || typeof bucket !== 'object') continue;
    const item = bucket as Record<string, unknown>;
    const total = Number(item.total || 0);
    if (!Number.isFinite(total) || total <= 0) continue;
    const win = Number(item.win || 0);
    const loss = Number(item.loss || 0);
    const neutral = Number(item.neutral || 0);
    const wrRaw = item.win_rate_pct ?? item.winRatePct;
    const winRatePct = typeof wrRaw === 'number' && Number.isFinite(wrRaw) ? wrRaw : null;
    rows.push({ advice, total, win, loss, neutral, winRatePct });
  }
  return rows.sort((a, b) => b.total - a.total || a.advice.localeCompare(b.advice)).slice(0, 6);
}

export const EquityCurveChart: React.FC<{
  points: BacktestEquityPoint[];
  language: UiLanguage;
}> = ({ points, language }) => {
  const qt = BACKTEST_QUANT_TEXT[language];
  const chartData = useMemo(() => {
    if (points.length < 2) return null;
    const firstIndex = points[0]?.index != null ? Number(points[0].index) : null;
    const lastIndex = points[points.length - 1]?.index != null
      ? Number(points[points.length - 1].index)
      : null;
    const startsAtOrigin = firstIndex == null || firstIndex <= 1;
    const numericValues: number[] = [];
    for (const pt of points) {
      if (typeof pt.equityPct !== 'number' || !Number.isFinite(pt.equityPct)) {
        return null;
      }
      numericValues.push(pt.equityPct);
    }
    const values = startsAtOrigin ? [0, ...numericValues] : numericValues;
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const span = Math.max(1e-3, maxVal - minVal);
    const pad = span * 0.14;
    const low = minVal - pad;
    const high = maxVal + pad;
    const range = Math.max(1e-3, high - low);

    const width = 360;
    const height = 84;
    const xPad = 8;
    const yPad = 8;
    const innerW = width - xPad * 2;
    const innerH = height - yPad * 2;

    const coords = values.map((v, idx) => {
      const x = xPad + (idx / Math.max(1, values.length - 1)) * innerW;
      const y = yPad + ((high - v) / range) * innerH;
      return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), v };
    });

    const rawZeroY = yPad + ((high - 0) / range) * innerH;
    const showZeroLine = low <= 0 && high >= 0;
    const zeroY = Number(rawZeroY.toFixed(1));
    const baselineY = Number(Math.min(height - yPad, Math.max(yPad, rawZeroY)).toFixed(1));
    const polyPoints = coords.map((c) => `${c.x},${c.y}`).join(' ');
    const latestVal = values[values.length - 1] ?? 0;
    const areaPath = [
      `M ${coords[0].x},${baselineY}`,
      ...coords.map((c) => `L ${c.x},${c.y}`),
      `L ${coords[coords.length - 1].x},${baselineY}`,
      'Z',
    ].join(' ');

    return {
      width,
      height,
      zeroY,
      showZeroLine,
      startsAtOrigin,
      firstIndex,
      lastIndex,
      polyPoints,
      areaPath,
      latestVal,
      isPositive: latestVal >= 0,
      firstDate: points[0]?.date || '',
      lastDate: points[points.length - 1]?.date || '',
    };
  }, [points]);

  if (!chartData) return null;

  const strokeColor = chartData.isPositive ? 'hsl(var(--color-success))' : 'hsl(var(--color-danger))';
  const fillColor = chartData.isPositive ? 'hsl(var(--color-success) / 0.12)' : 'hsl(var(--color-danger) / 0.12)';

  return (
    <div className="rounded-xl border border-white/10 bg-surface-elevated/40 p-2.5">
      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
        <span className="flex items-center gap-1.5 font-medium text-secondary-text">
          <TrendingUp className="h-3.5 w-3.5 text-primary" />
          {qt.equityCurveTitle}
        </span>
        <span className={`font-mono font-semibold ${chartData.isPositive ? 'text-success' : 'text-danger'}`}>
          {qt.equityCurveLatest}: {fmtSignedPct(chartData.latestVal)}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${chartData.width} ${chartData.height}`}
        className="h-20 w-full overflow-visible"
        role="img"
        aria-label={qt.equityCurveTitle}
      >
        {chartData.showZeroLine && (
          <line
            x1={8}
            x2={chartData.width - 8}
            y1={chartData.zeroY}
            y2={chartData.zeroY}
            stroke="hsl(var(--border))"
            strokeDasharray="3 3"
            strokeWidth={1}
          />
        )}
        <path d={chartData.areaPath} fill={fillColor} />
        <polyline
          fill="none"
          stroke={strokeColor}
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          points={chartData.polyPoints}
        />
      </svg>
      <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-muted-text">
        <span>
          {!chartData.startsAtOrigin && chartData.firstIndex != null
            ? (chartData.firstDate ? `#${chartData.firstIndex} · ${chartData.firstDate}` : `#${chartData.firstIndex}`)
            : (chartData.firstDate || qt.equityCurveStart)}
        </span>
        {!chartData.startsAtOrigin && chartData.firstIndex != null && (
          <span className="truncate text-[10px] opacity-80">
            {qt.equityCurveWindowHint
              .replace('{count}', String(points.length))
              .replace('{start}', String(chartData.firstIndex))}
          </span>
        )}
        <span>
          {!chartData.startsAtOrigin && chartData.lastIndex != null
            ? (chartData.lastDate ? `#${chartData.lastIndex} · ${chartData.lastDate}` : `#${chartData.lastIndex}`)
            : chartData.lastDate}
        </span>
      </div>
    </div>
  );
};
