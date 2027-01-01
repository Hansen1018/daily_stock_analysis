import type { PORTFOLIO_TEXT } from '../../locales/featureText';
import type {
  PortfolioCashDirection,
  PortfolioCorporateActionType,
  PortfolioImportCommitResponse,
  PortfolioPositionItem,
  PortfolioSide,
} from '../../types/portfolio';

export type PortfolioPageLanguage = 'zh' | 'en';

export type PortfolioPageText = (typeof PORTFOLIO_TEXT)[keyof typeof PORTFOLIO_TEXT];

export type EventType = 'trade' | 'cash' | 'corporate';

export type FlatPosition = PortfolioPositionItem & {
  accountId: number;
  accountName: string;
};

export type PendingDelete =
  | { eventType: 'trade'; id: number; message: string }
  | { eventType: 'cash'; id: number; message: string }
  | { eventType: 'corporate'; id: number; message: string };

export type PendingAccountDelete = {
  accountId: number;
  accountName: string;
};

export type CsvCommitResultEntry = {
  result: PortfolioImportCommitResponse;
  dryRun: boolean;
  seq: number;
};

export type PortfolioAccountMarket = 'cn' | 'hk' | 'us' | 'jp' | 'kr' | 'tw' | 'au';

export type PortfolioRiskFlagTone = 'success' | 'warning' | 'danger' | 'neutral';

export type PortfolioRiskFlag = {
  key: string;
  label: string;
  value: string;
  detail: string;
  tone: PortfolioRiskFlagTone;
};

export type PortfolioRiskAvailability = {
  concentration: boolean;
  sectorConcentration: boolean;
  drawdown: boolean;
  stopLoss: boolean;
  decisionSignalRisk: boolean;
};

export type PortfolioExposureRow = {
  key: string;
  label: string;
  value: number;
  weightPct: number;
  count: number;
};

export type PortfolioTradeForm = {
  symbol: string;
  tradeDate: string;
  side: PortfolioSide;
  quantity: string;
  price: string;
  fee: string;
  tax: string;
  tradeUid: string;
  note: string;
};

export type PortfolioCashForm = {
  eventDate: string;
  direction: PortfolioCashDirection;
  amount: string;
  currency: string;
  note: string;
};

export type PortfolioCorporateForm = {
  symbol: string;
  effectiveDate: string;
  actionType: PortfolioCorporateActionType;
  cashDividendPerShare: string;
  splitRatio: string;
  note: string;
};

export const PIE_COLORS = ['#00d4ff', '#00ff88', '#ffaa00', '#ff7a45', '#7f8cff', '#ff4466'];

/** 收益/收益率沿用 A 股习惯：红涨绿跌，0 保持中性。 */
export function getPnlToneClass(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value) || value === 0) {
    return '';
  }
  return value > 0 ? 'text-price-up' : 'text-price-down';
}

export const PORTFOLIO_INPUT_CLASS =
  'input-surface input-focus-glow h-11 w-full rounded-xl border bg-transparent px-4 text-sm transition-all focus:outline-none disabled:cursor-not-allowed disabled:opacity-60';
export const PORTFOLIO_SELECT_CLASS = `${PORTFOLIO_INPUT_CLASS} appearance-none pr-10`;
export const PORTFOLIO_FILE_PICKER_CLASS =
  'input-surface input-focus-glow flex h-11 w-full cursor-pointer items-center justify-center rounded-xl border bg-transparent px-4 text-sm transition-all focus:outline-none disabled:cursor-not-allowed disabled:opacity-60';

export const PORTFOLIO_RISK_DASHBOARD_TEXT = {
  zh: {
    title: '风险与暴露看板',
    riskFlags: '风险旗标',
    marketExposure: '市场暴露',
    currencyExposure: '币种暴露',
    noExposure: '暂无暴露数据',
    exposureUnavailable: '暴露不可用',
    concentration: '个股集中',
    sector: '行业集中',
    drawdown: '回撤',
    stopLoss: '止损',
    aiSignal: 'AI 信号',
    priceQuality: '价格质量',
    active: '需处理',
    stable: '正常',
    unavailable: '不可用',
    maxDrawdown: '最大回撤',
    topPosition: 'Top1',
    topSector: 'Top1',
    triggered: '触发',
    near: '接近',
    missingPrice: '缺价',
    stalePrice: '过期价',
    positions: '持仓',
    snapshotUnavailable: '持仓快照不可用',
    snapshotUnavailableDescription: '无法确认持仓数量或估值，请刷新重试。',
  },
  en: {
    title: 'Risk and exposure dashboard',
    riskFlags: 'Risk flags',
    marketExposure: 'Market exposure',
    currencyExposure: 'Currency exposure',
    noExposure: 'No exposure data',
    exposureUnavailable: 'Exposure unavailable',
    concentration: 'Position concentration',
    sector: 'Sector concentration',
    drawdown: 'Drawdown',
    stopLoss: 'Stop loss',
    aiSignal: 'AI signals',
    priceQuality: 'Price quality',
    active: 'Needs action',
    stable: 'Normal',
    unavailable: 'Unavailable',
    maxDrawdown: 'Max drawdown',
    topPosition: 'Top1',
    topSector: 'Top1',
    triggered: 'Triggered',
    near: 'Near',
    missingPrice: 'Missing price',
    stalePrice: 'Stale price',
    positions: 'Positions',
    snapshotUnavailable: 'Portfolio snapshot unavailable',
    snapshotUnavailableDescription: 'Holdings and valuation are unknown. Refresh to try again.',
  },
} as const;

export type RiskDashboardText = typeof PORTFOLIO_RISK_DASHBOARD_TEXT[PortfolioPageLanguage];

export const ACCOUNT_MARKETS: Array<{ code: PortfolioAccountMarket; label: 'marketCn' | 'marketHk' | 'marketUs' | 'marketJp' | 'marketKr' | 'marketTw' | 'marketAu'; currency: string }> = [
  { code: 'cn', label: 'marketCn', currency: 'CNY' },
  { code: 'hk', label: 'marketHk', currency: 'HKD' },
  { code: 'us', label: 'marketUs', currency: 'USD' },
  { code: 'jp', label: 'marketJp', currency: 'JPY' },
  { code: 'kr', label: 'marketKr', currency: 'KRW' },
  { code: 'tw', label: 'marketTw', currency: 'TWD' },
  { code: 'au', label: 'marketAu', currency: 'AUD' },
];

export function defaultCurrencyForMarket(market: PortfolioAccountMarket): string {
  return ACCOUNT_MARKETS.find((item) => item.code === market)?.currency ?? 'CNY';
}

export function riskFlagBadgeVariant(tone: PortfolioRiskFlagTone): 'success' | 'warning' | 'danger' | 'default' {
  if (tone === 'success') return 'success';
  if (tone === 'warning') return 'warning';
  if (tone === 'danger') return 'danger';
  return 'default';
}
