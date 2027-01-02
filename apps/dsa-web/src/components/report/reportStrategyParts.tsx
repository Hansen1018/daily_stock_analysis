/* eslint-disable react-refresh/only-export-components -- shared helper module is co-located with its rendering components */
import type { StockHistoryResponse, StockKLineItem } from '../../api/stocks';
import type { ReportLanguage, ReportStrategy as ReportStrategyType } from '../../types/analysis';
import type React from 'react';
import { Component, lazy } from 'react';



export const ReportPriceLevelsChart = lazy(() => import('./ReportPriceLevelsChart').then(
  ({ ReportPriceLevelsChart }) => ({ default: ReportPriceLevelsChart }),
));



export interface ChartErrorBoundaryProps {
  children: React.ReactNode;
  fallback: React.ReactNode;
}



export interface ChartErrorBoundaryState {
  hasError: boolean;
}



export class ChartErrorBoundary extends Component<ChartErrorBoundaryProps, ChartErrorBoundaryState> {
  state: ChartErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ChartErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}



export interface ReportStrategyProps {
  strategy?: ReportStrategyType;
  language?: ReportLanguage;
  recordId?: number;
  stockCode?: string;
  currentPrice?: number;
  historical?: boolean;
  reportDate?: string;
}



export interface ChartState {
  key: string;
  requestSeq: number;
  open: boolean;
  loading: boolean;
  bars: StockKLineItem[] | null;
  priceAdjustment?: StockHistoryResponse['priceAdjustment'];
  ohlcSynthesized?: boolean | null;
  failed: boolean;
}



export interface StrategyItemProps {
  label: string;
  value?: string;
  tone: string;
}



export const EMPTY_STRATEGY_TOKENS = new Set(['', '-', '—', 'N/A', 'n/a', 'None', 'null']);


export const ECHOED_SNIPER_LABEL_PREFIX_RE = /^(?:理想买入点|理想买入价|次优买入点|第二买入价|止损位|止损价|目标位|止盈位|止盈价|Ideal\s+Entry|Ideal\s+Buy|Secondary\s+Entry|Secondary\s+Buy|Stop\s*Loss|Take\s*Profit|Target(?:\s+Price)?|이상적\s*매수가?|2차\s*매수가?|손절가?|목표가?|익절가?)\s*[:：]\s*/iu;


export const PRICE_CURRENCY_PREFIX_RE_SRC = '[¥$₩]?\\s*';


export const PRICE_NUMBER_RE_SRC = '(?:\\d{1,3}(?:[,，]\\d{3})+|\\d+)(?:\\.\\d+)?';


export const PRICE_UNIT_RE_SRC = '(?:元|美元|美金|港元|港币|港幣|日元|新台币|新臺幣|円|원|USD|CNY|HKD|TWD|KRW|JPY)';


export const SINGLE_PRICE_RE_SRC = `${PRICE_CURRENCY_PREFIX_RE_SRC}${PRICE_NUMBER_RE_SRC}(?:\\s*${PRICE_UNIT_RE_SRC})?`;


export const PRICE_RANGE_SEP_RE_SRC = '\\s*[-–—~～/]\\s*';


export const PRICE_EXPR_RE_SRC = `${SINGLE_PRICE_RE_SRC}(?:${PRICE_RANGE_SEP_RE_SRC}${SINGLE_PRICE_RE_SRC})?`;


export const PURE_PRICE_INNER_RE = new RegExp(`^${PRICE_EXPR_RE_SRC}$`, 'iu');


export const LEADING_PRICE_RE = new RegExp(`^(${PRICE_EXPR_RE_SRC})`, 'iu');


export const TRAILING_NOTE_DELIMITER_RE = /^\s*[，,;；—–]\s*(.+)$/u;



export function stripEchoedSniperPrefix(raw: string, label: string): string {
  let text = raw.trim();
  const normalizedLabel = label.trim();
  if (normalizedLabel) {
    for (const sep of ['：', ':']) {
      const prefix = `${normalizedLabel}${sep}`;
      if (text.toLowerCase().startsWith(prefix.toLowerCase())) {
        text = text.slice(prefix.length).trim();
        break;
      }
    }
  }
  return text.replace(ECHOED_SNIPER_LABEL_PREFIX_RE, '').trim();
}



export function splitStrategyValue(value?: string, label = ''): { primary: string; note: string | null } {
  if (!value) {
    return { primary: '', note: null };
  }
  const cleaned = stripEchoedSniperPrefix(value, label);
  if (EMPTY_STRATEGY_TOKENS.has(cleaned)) {
    return { primary: '', note: null };
  }

  const lastChar = cleaned[cleaned.length - 1];
  if (lastChar === ')' || lastChar === '）') {
    let depth = 0;
    let openIdx = -1;
    for (let i = cleaned.length - 1; i >= 0; i -= 1) {
      const ch = cleaned[i];
      if (ch === ')' || ch === '）') {
        depth += 1;
      } else if (ch === '(' || ch === '（') {
        depth -= 1;
        if (depth === 0) {
          openIdx = i;
          break;
        }
      }
    }
    if (openIdx > 0) {
      const head = cleaned.slice(0, openIdx).trim();
      const inner = cleaned.slice(openIdx + 1, cleaned.length - 1).trim();
      if (head && inner && !EMPTY_STRATEGY_TOKENS.has(inner)) {
        if (!/\d/.test(head) && PURE_PRICE_INNER_RE.test(inner)) {
          return { primary: inner, note: head };
        }
        if (/\d/.test(head) && !/[()（）]/.test(head)) {
          return { primary: head, note: inner };
        }
      }
    }
  }

  const leadingPrice = LEADING_PRICE_RE.exec(cleaned);
  if (leadingPrice) {
    const primary = leadingPrice[1].trim();
    const rest = cleaned.slice(leadingPrice[0].length);
    const trailing = TRAILING_NOTE_DELIMITER_RE.exec(rest);
    if (primary && trailing) {
      const note = trailing[1].trim();
      if (note && !PURE_PRICE_INNER_RE.test(note)) {
        return { primary, note };
      }
    }
  }

  return { primary: cleaned, note: null };
}



export const StrategyItem: React.FC<StrategyItemProps> = ({
  label,
  value,
  tone,
}) => {
  const { primary, note } = splitStrategyValue(value, label);
  return (
    <div className="home-subpanel home-strategy-card p-3" style={{ ['--home-strategy-tone' as string]: `var(${tone})` }}>
      <div className="flex min-w-0 flex-col">
        <span className="home-strategy-label mb-0.5 text-xs">{label}</span>
        <span
          className="home-strategy-value break-words text-lg font-bold font-mono leading-snug"
          style={!primary ? { color: 'var(--text-muted-text)' } : undefined}
        >
          {primary || '—'}
        </span>
        {note ? (
          <span className="mt-1 break-words text-xs leading-relaxed text-muted-text">
            {note}
          </span>
        ) : null}
      </div>
      <div
        className="absolute bottom-0 left-0 right-0 h-0.5"
        style={{ background: `linear-gradient(90deg, transparent, var(${tone}), transparent)` }}
      />
    </div>
  );
};
