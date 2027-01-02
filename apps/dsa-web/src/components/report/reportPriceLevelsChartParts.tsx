/* eslint-disable react-refresh/only-export-components -- shared helper module is co-located with its rendering components */
import type { StockHistoryResponse, StockKLineItem } from '../../api/stocks';
import type { ReportLanguage, ReportStrategy } from '../../types/analysis';
import { formatChartDisplayPrice } from '../../utils/priceChart';
import type { PriceChartDatum } from '../../utils/priceChart';
import type { QuantChartText } from '../../utils/quantChartText';
import React from 'react';
import { ReferenceLine, usePlotArea, useXAxisScale, useYAxisScale } from 'recharts';

interface ReportPriceLevelsText {
  takeProfitLine: string;
  idealBuyLine: string;
  secondaryBuyLine: string;
  stopLossLine: string;
}

export function buildReportReferenceLines(
  levels: {
    idealBuy: number | null;
    secondaryBuy: number | null;
    stopLoss: number | null;
    takeProfit: number | null;
  },
  text: ReportPriceLevelsText,
): MergedReferenceLine[] {
  const { idealBuy, secondaryBuy, stopLoss, takeProfit } = levels;
  const candidates: Array<{
    y: number;
    tag: string;
    stroke: string;
    strokeDasharray: string;
    priority: number;
  }> = [];
  if (takeProfit != null) {
    candidates.push({
      y: takeProfit,
      tag: text.takeProfitLine,
      stroke: '#10b981',
      strokeDasharray: '4 4',
      priority: 3,
    });
  }
  if (idealBuy != null) {
    candidates.push({
      y: idealBuy,
      tag: text.idealBuyLine,
      stroke: '#0ea5e9',
      strokeDasharray: '4 4',
      priority: 2,
    });
  }
  if (secondaryBuy != null) {
    candidates.push({
      y: secondaryBuy,
      tag: text.secondaryBuyLine,
      stroke: '#f59e0b',
      strokeDasharray: '3 3',
      priority: 1,
    });
  }
  if (stopLoss != null) {
    candidates.push({
      y: stopLoss,
      tag: text.stopLossLine,
      stroke: '#f43f5e',
      strokeDasharray: '5 3',
      priority: 4,
    });
  }

  // A near price is not the same price. Keep both charts and their labels exact.
  const groups: Array<{
    y: number;
    tags: string[];
    stroke: string;
    strokeDasharray: string;
    priority: number;
  }> = [];

  for (const item of candidates) {
    const existing = groups.find((g) => g.y === item.y);
    if (existing) {
      existing.tags.push(item.tag);
      if (item.priority > existing.priority) {
        existing.stroke = item.stroke;
        existing.strokeDasharray = item.strokeDasharray;
        existing.priority = item.priority;
      }
    } else {
      groups.push({
        y: item.y,
        tags: [item.tag],
        stroke: item.stroke,
        strokeDasharray: item.strokeDasharray,
        priority: item.priority,
      });
    }
  }

  return groups.map((g) => ({
    y: g.y,
    stroke: g.stroke,
    strokeDasharray: g.strokeDasharray,
    label: `${g.tags.join('/')} ${g.y}`,
  }));
}



export interface ReportPriceLevelsChartProps {
  bars: StockKLineItem[];
  failed?: boolean;
  ohlcSynthesized?: boolean | null;
  priceAdjustment?: StockHistoryResponse['priceAdjustment'];
  strategy?: ReportStrategy;
  language?: ReportLanguage;
  reportCurrentPrice?: number;
  historical?: boolean;
  reportDate?: string;
  onRetry?: () => void;
}



export interface MergedReferenceLine {
  y: number;
  stroke: string;
  strokeDasharray: string;
  label: string;
}



export const DEFAULT_RIGHT_MARGIN = 16;


export const LABEL_GAP = 16;


export const LABEL_EDGE = 8;


export const LABEL_LEADER_WIDTH = 16;



export function PriceReferenceLines({ lines }: { lines: MergedReferenceLine[] }) {
  const scale = useYAxisScale();
  // A linear scale can place distinct prices less than one stroke-width apart.
  // Interleave dashes for physically overlapping strokes instead of moving the
  // prices or letting whichever line is rendered last hide the other.
  const groups: Array<Array<{ price: number; pixel: number }>> = [];
  if (scale) {
    const positions = lines.flatMap(({ y }) => {
      const pixel = scale(y);
      return typeof pixel === 'number' && Number.isFinite(pixel) ? [{ price: y, pixel }] : [];
    }).sort((left, right) => left.pixel - right.pixel);
    for (const point of positions) {
      const last = groups[groups.length - 1];
      if (last && point.pixel - last[last.length - 1].pixel < 2) last.push(point);
      else groups.push([point]);
    }
  }
  const dashStyles = new Map<number, { array: string; offset: number }>();
  for (const group of groups) {
    if (group.length < 2) continue;
    group.forEach(({ price }, index) => {
      // Equal length periods with disjoint 4px painted intervals (and a 1px
      // gap) keep every color visible along the same true vertical coordinate.
      dashStyles.set(price, { array: `4 ${group.length * 5 - 4}`, offset: -index * 5 });
    });
  }
  return (
    <>
      {lines.map((line) => {
        const style = dashStyles.get(line.y);
        return (
          <ReferenceLine
            key={line.y}
            y={line.y}
            stroke={line.stroke}
            strokeWidth={line.strokeDasharray ? 1.25 : 2}
            strokeDasharray={style?.array ?? line.strokeDasharray}
            strokeDashoffset={style?.offset}
            strokeLinecap="butt"
          />
        );
      })}
    </>
  );
}



export function PriceLevelLabels({ lines }: { lines: MergedReferenceLine[] }) {
  const plot = usePlotArea();
  const scale = useYAxisScale();
  if (!plot || !scale) return null;

  const anchors = [...lines].sort((a, b) => b.y - a.y).flatMap((line) => {
    const anchorY = scale(line.y);
    return anchorY == null ? [] : [{ ...line, anchorY }];
  });
  const top = plot.y + LABEL_EDGE;
  const bottom = plot.y + plot.height - LABEL_EDGE;
  if (bottom - top < (anchors.length - 1) * LABEL_GAP) return null;

  const right = plot.x + plot.width;
  const labels: Array<(typeof anchors)[number] & { labelY: number }> = [];
  let previousY = top - LABEL_GAP;
  for (const [index, line] of anchors.entries()) {
    // Reserve room below; keeping price order also keeps the leaders from crossing.
    const lastAvailableY = bottom - (anchors.length - 1 - index) * LABEL_GAP;
    const labelY = Math.min(lastAvailableY, Math.max(line.anchorY, previousY + LABEL_GAP));
    labels.push({ ...line, labelY });
    previousY = labelY;
  }

  return (
    <g pointerEvents="none">
      {labels.map(({ label, stroke, y, anchorY, labelY }) => (
        <g key={y} data-testid={`level-label-${y}`}>
          <path
            d={`M ${right} ${anchorY} L ${right + 3} ${anchorY} L ${right + 12} ${labelY} H ${right + LABEL_LEADER_WIDTH - 1}`}
            fill="none"
            stroke={stroke}
          />
          <text
            x={right + LABEL_LEADER_WIDTH + 2}
            y={labelY}
            dy="0.35em"
            fill={stroke}
            fontSize={10}
          >
            {label}
          </text>
        </g>
      ))}
    </g>
  );
}



export interface OffScalePrice {
  date: string;
  direction: 'high' | 'low';
  label: string;
}



export function OffScaleMarkers({ prices }: { prices: OffScalePrice[] }) {
  const plot = usePlotArea();
  const xScale = useXAxisScale();
  if (!plot || !xScale) return null;
  return <g>
    {prices.map(({ date, direction, label }) => {
      const x = xScale(date);
      if (typeof x !== 'number' || !Number.isFinite(x)) return null;
      const high = direction === 'high';
      const y = high ? plot.y : plot.y + plot.height;
      const baseY = y + (high ? 9 : -9);
      return <g key={date + direction} data-testid="price-offscale-marker" aria-label={label}>
        <path d={`M ${x} ${y} L ${x - 4} ${baseY} L ${x + 4} ${baseY} Z`}
          fill="#f59e0b" stroke="#92400e" strokeWidth={0.75} />
        <title>{label}</title>
      </g>;
    })}
  </g>;
}



export type WindowLimit = 20 | 40 | 60 | 0;


export type SubPanelMode = 'none' | 'rsi' | 'macd' | 'kdj';



export function extractIsoDate(value?: string): string | null {
  if (!value) {
    return null;
  }
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value.trim());
  return match ? match[1] : null;
}



export function formatSignedPct(value: number): string {
  return `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`;
}



export const toolbarBtnClass = (active: boolean): string =>
  `rounded-md border px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
    active
      ? 'border-[hsl(var(--primary))/0.65] bg-[hsl(var(--primary))/0.15] text-[hsl(var(--primary))]'
      : 'border-border/60 bg-background/40 text-muted-text hover:bg-hover hover:text-foreground'
  }`;



export const LevelsTooltip: React.FC<{
  active?: boolean;
  payload?: Array<{ payload?: PriceChartDatum }>;
  closeLabel: string;
  highLowLabel: string;
  qText: QuantChartText;
  isUnadjusted?: boolean;
}> = ({ active, payload, closeLabel, highLowLabel, qText, isUnadjusted = false }) => {
  if (!active || !payload?.[0]?.payload) {
    return null;
  }
  const d = payload[0].payload;
  const hasRange =
    d.hasValidRange !== false
    && Number.isFinite(d.high)
    && Number.isFinite(d.low)
    && d.high > 0
    && d.low > 0;
  return (
    <div className="min-w-[152px] rounded-xl border border-border/80 bg-card/95 px-3 py-2 text-[11px] shadow-lg backdrop-blur-sm">
      <div className="border-b border-border/50 pb-1 font-mono font-semibold text-foreground">{d.date}</div>
      <div className="mt-1.5 space-y-1 text-secondary-text">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
            {closeLabel}:
          </span>
          <span className="font-mono font-semibold text-foreground">{formatChartDisplayPrice(d.close)}</span>
        </div>
        {d.open != null && Number.isFinite(d.open) ? (
          <div className="flex items-center justify-between gap-4">
            <span className="text-muted-text">{qText.open}:</span>
            <span className="font-mono text-secondary-text">{formatChartDisplayPrice(d.open)}</span>
          </div>
        ) : null}
        {hasRange ? (
          <div className="flex items-center justify-between gap-4">
            <span className="text-muted-text">{highLowLabel}:</span>
            <span className="font-mono text-secondary-text">
              {formatChartDisplayPrice(d.high)} / {formatChartDisplayPrice(d.low)}
            </span>
          </div>
        ) : null}
        {!isUnadjusted && d.ma5 != null ? (
          <div className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              MA5:
            </span>
            <span className="font-mono text-amber-400">{formatChartDisplayPrice(d.ma5)}</span>
          </div>
        ) : null}
        {!isUnadjusted && d.ma20 != null ? (
          <div className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-violet-400" />
              MA20:
            </span>
            <span className="font-mono text-violet-400">{formatChartDisplayPrice(d.ma20)}</span>
          </div>
        ) : null}
        {!isUnadjusted && d.ma60 != null ? (
          <div className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-pink-400" />
              MA60:
            </span>
            <span className="font-mono text-pink-400">{formatChartDisplayPrice(d.ma60)}</span>
          </div>
        ) : null}
        {!isUnadjusted && d.bollUpper != null && d.bollLower != null ? (
          <div className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
              BOLL:
            </span>
            <span className="font-mono text-cyan-400">
              {formatChartDisplayPrice(d.bollUpper)} / {formatChartDisplayPrice(d.bollLower)}
            </span>
          </div>
        ) : null}
        {!isUnadjusted && d.rsi14 != null ? (
          <div className="flex items-center justify-between gap-4">
            <span className="text-muted-text">RSI(14):</span>
            <span className="font-mono text-sky-300">{d.rsi14.toFixed(1)}</span>
          </div>
        ) : null}
      </div>
    </div>
  );
};



export const QuantSubPanelTooltip: React.FC<{
  active?: boolean;
  payload?: Array<{ payload?: PriceChartDatum }>;
  subPanel: Exclude<SubPanelMode, 'none'>;
}> = ({ active, payload, subPanel }) => {
  if (!active || !payload?.[0]?.payload) {
    return null;
  }
  const d = payload[0].payload;
  const hasActiveValues =
    (subPanel === 'rsi' && d.rsi14 != null)
    || (subPanel === 'macd' && (d.macdDif != null || d.macdDea != null || d.macdHist != null))
    || (subPanel === 'kdj' && (d.kdjK != null || d.kdjD != null || d.kdjJ != null));
  if (!hasActiveValues) {
    return null;
  }
  return (
    <div className="min-w-[128px] rounded-lg border border-border/80 bg-card/95 px-2.5 py-1.5 text-[10px] shadow-md">
      <div className="border-b border-border/50 pb-0.5 font-mono font-semibold text-foreground">{d.date}</div>
      <div className="mt-1 space-y-0.5 font-mono text-secondary-text">
        {subPanel === 'rsi' && d.rsi14 != null ? (
          <div className="flex justify-between gap-3">
            <span>RSI(14)</span>
            <span className="text-sky-300">{d.rsi14.toFixed(1)}</span>
          </div>
        ) : null}
        {subPanel === 'macd' ? (
          <>
            {d.macdDif != null ? (
              <div className="flex justify-between gap-3">
                <span>DIF</span>
                <span className="text-amber-400">{d.macdDif.toFixed(3)}</span>
              </div>
            ) : null}
            {d.macdDea != null ? (
              <div className="flex justify-between gap-3">
                <span>DEA</span>
                <span className="text-violet-400">{d.macdDea.toFixed(3)}</span>
              </div>
            ) : null}
            {d.macdHist != null ? (
              <div className="flex justify-between gap-3">
                <span>HIST</span>
                <span className={d.macdHist >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  {d.macdHist.toFixed(3)}
                </span>
              </div>
            ) : null}
          </>
        ) : null}
        {subPanel === 'kdj' ? (
          <>
            {d.kdjK != null ? (
              <div className="flex justify-between gap-3">
                <span>K</span>
                <span className="text-sky-400">{d.kdjK.toFixed(1)}</span>
              </div>
            ) : null}
            {d.kdjD != null ? (
              <div className="flex justify-between gap-3">
                <span>D</span>
                <span className="text-amber-400">{d.kdjD.toFixed(1)}</span>
              </div>
            ) : null}
            {d.kdjJ != null ? (
              <div className="flex justify-between gap-3">
                <span>J</span>
                <span className="text-fuchsia-400">{d.kdjJ.toFixed(1)}</span>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
};
