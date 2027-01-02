import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { decisionSignalsApi } from '../api/decisionSignals';
import { portfolioApi } from '../api/portfolio';
import type { ParsedApiError } from '../api/error';
import { getParsedApiError } from '../api/error';
import { InlineAlert } from '../components/common';
import { useUiLanguage } from '../contexts/UiLanguageContext';
import { formatUiText } from '../i18n/uiText';
import { PORTFOLIO_TEXT } from '../locales/featureText';
import type { FxRefreshFeedback } from '../utils/portfolioFormat';
import { buildFxRefreshFeedback, formatPct, getTodayIso, hasPositionPrice } from '../utils/portfolioFormat';
import type {
  DecisionSignalItem,
  DecisionSignalMarket,
} from '../types/decisionSignals';
import type {
  PortfolioAccountItem,
  PortfolioCashDirection,
  PortfolioCashLedgerListItem,
  PortfolioCorporateActionListItem,
  PortfolioCorporateActionType,
  PortfolioCostMethod,
  PortfolioImportBrokerItem,
  PortfolioImportParseResponse,
  PortfolioPositionItem,
  PortfolioRiskResponse,
  PortfolioSide,
  PortfolioSnapshotResponse,
  PortfolioTradeListItem,
} from '../types/portfolio';
import { areStockCodesEquivalent, normalizeStockCode } from '../utils/stockCode';
import { parseDecisionSignalDate } from '../utils/decisionSignalTime';
import { buildDecisionActionLabelMap, getDecisionActionLabel } from '../utils/decisionAction';
import {
  buildPortfolioAccountFingerprint,
  hasDesktopPortfolioPreferencesBridge,
  matchesPortfolioAccountFingerprint,
  normalizePortfolioAccountOption,
  normalizeStoredPortfolioCostMethod,
  readDesktopPortfolioPreferences,
  readStoredPortfolioAccountSnapshot,
  readStoredPortfolioCostMethodSnapshot,
  serializeStoredPortfolioAccount,
  subscribeDesktopPortfolioPreferenceWriteOutcome,
  writeDesktopPortfolioPreferences,
  writeStoredPortfolioAccount,
  writeStoredPortfolioCostMethod,
} from '../utils/portfolioPreferences';
import { defaultCurrencyForMarket, PORTFOLIO_RISK_DASHBOARD_TEXT, type CsvCommitResultEntry, type EventType, type FlatPosition, type PendingAccountDelete, type PendingDelete, type PortfolioAccountMarket, type PortfolioExposureRow, type PortfolioPageLanguage, type PortfolioRiskAvailability, type PortfolioRiskFlag, type RiskDashboardText } from './portfolio/portfolioPageUtils';
import { PortfolioPageHeader } from './portfolio/PortfolioPageHeader';
import { PortfolioPageNotices } from './portfolio/PortfolioPageNotices';
import { PortfolioCreateAccountCard } from './portfolio/PortfolioCreateAccountCard';
import { PortfolioSummaryCards } from './portfolio/PortfolioSummaryCards';
import { PortfolioRiskDashboard } from './portfolio/PortfolioRiskDashboard';
import { PortfolioPositionsSection } from './portfolio/PortfolioPositionsSection';
import { PortfolioRiskMetricsSection } from './portfolio/PortfolioRiskMetricsSection';
import { PortfolioManualEntrySection } from './portfolio/PortfolioManualEntrySection';
import { PortfolioImportSection } from './portfolio/PortfolioImportSection';
import { PortfolioPageDialogs } from './portfolio/PortfolioPageDialogs';
import type {
  PortfolioAccountSelection,
  PortfolioPreferenceWriteResult,
  StoredPortfolioAccountFingerprint,
  StoredPortfolioAccountPreference,
  StoredPortfolioAccountSnapshot,
  StoredPortfolioCostMethodSnapshot,
} from '../utils/portfolioPreferences';

const UNCLASSIFIED_SECTOR = 'UNCLASSIFIED';
const DEFAULT_PAGE_SIZE = 20;
const PORTFOLIO_SIGNAL_LOOKUP_CONCURRENCY = 6;
const FALLBACK_BROKERS: PortfolioImportBrokerItem[] = [
  { broker: 'huatai', aliases: [], displayName: '华泰' },
  { broker: 'citic', aliases: ['zhongxin'], displayName: '中信' },
  { broker: 'cmb', aliases: ['cmbchina', 'zhaoshang'], displayName: '招商' },
];


type AccountOption = PortfolioAccountSelection;

type PortfolioSignalLookup = {
  stockCode: string;
  market?: DecisionSignalMarket;
};

type PortfolioSignalLookupResult = {
  items: DecisionSignalItem[];
  error: string | null;
};


const PORTFOLIO_LIMITATION_LABELS: Record<string, Record<PortfolioPageLanguage, string>> = {
  realtime_quote_best_effort: {
    zh: '实时行情为尽力获取',
    en: 'Realtime quotes are best-effort',
  },
  fx_and_cost_basis_partial: {
    zh: '汇率与成本基础为部分口径',
    en: 'FX and cost basis are partial',
  },
  sector_and_risk_metrics_limited: {
    zh: '行业与风险指标覆盖有限',
    en: 'Sector and risk metrics are limited',
  },
};

type FxRefreshContext = {
  viewKey: string;
  requestId: number;
};


function getSignalTime(item: DecisionSignalItem): number {
  return parseDecisionSignalDate(item.createdAt)?.getTime()
    ?? parseDecisionSignalDate(item.updatedAt)?.getTime()
    ?? 0;
}

function isNewerSignal(left: DecisionSignalItem | undefined, right: DecisionSignalItem): boolean {
  if (!left) return true;
  return getSignalTime(right) > getSignalTime(left);
}

function formatPortfolioLimitation(limitation: string, language: PortfolioPageLanguage): string {
  return PORTFOLIO_LIMITATION_LABELS[limitation]?.[language] ?? limitation;
}

function sumPositionMarketValue(positions: PortfolioPositionItem[]): number {
  return positions.reduce((sum, position) => sum + Number(position.marketValueBase || 0), 0);
}

function hasRiskBlockField(value: unknown, field: string): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && field in value;
}

function hasBooleanField(value: unknown, field: string): value is Record<string, boolean> {
  if (!hasRiskBlockField(value, field)) return false;
  return typeof value[field] === 'boolean';
}

function hasNumberField(value: unknown, field: string): value is Record<string, number> {
  if (!hasRiskBlockField(value, field)) return false;
  return typeof value[field] === 'number' && Number.isFinite(value[field]);
}

function hasFreshFxEvidence(snapshot: PortfolioSnapshotResponse | null): boolean {
  return snapshot !== null
    && snapshot.fxStale === false
    && Array.isArray(snapshot.accounts)
    && snapshot.accounts.every((account) => account.fxStale === false);
}

function hasUsablePositionQuote(position: PortfolioPositionItem): boolean {
  return position.priceAvailable === true
    && hasPositionPrice(position)
    && Number.isFinite(position.lastPrice)
    && position.lastPrice > 0;
}

function hasCompletePositionPriceCoverage(snapshot: PortfolioSnapshotResponse | null): boolean {
  return snapshot !== null
    && Array.isArray(snapshot.accounts)
    && snapshot.accounts.every((account) => (
      Array.isArray(account.positions)
        && account.positions.every(hasUsablePositionQuote)
    ));
}

function getValidTopPositionRows(risk: PortfolioRiskResponse | null) {
  const concentration = risk?.concentration;
  const rows = concentration?.topPositions;
  if (!Array.isArray(rows) || rows.length === 0) return [];
  // Keep the summary, Top1 label and chart on the same complete evidence.
  // Filtering malformed rows could silently promote a different holding to Top1.
  const valid = rows.every((item, index) => (
    typeof item?.symbol === 'string'
      && item.symbol.trim().length > 0
      && typeof item.weightPct === 'number'
      && Number.isFinite(item.weightPct)
      && item.weightPct >= 0
      && item.weightPct <= 100
      && (index === 0 || item.weightPct <= rows[index - 1].weightPct)
  ));
  return valid && rows[0].weightPct > 0 && rows[0].weightPct === concentration?.topWeightPct ? rows : [];
}

function getClassifiedSectorRows(risk: PortfolioRiskResponse | null) {
  const rows = risk?.sectorConcentration?.topSectors;
  if (!Array.isArray(rows) || rows.length === 0) return [];
  // Sector flags, Top1 and pie charts must obey the same ordering/summary
  // contract as position concentration, without silently filtering bad rows.
  const valid = rows.every((item, index) => (
    typeof item?.sector === 'string'
      && item.sector.trim().length > 0
      && item.sector.trim().toUpperCase() !== UNCLASSIFIED_SECTOR
      && typeof item.weightPct === 'number'
      && Number.isFinite(item.weightPct)
      && item.weightPct >= 0
      && item.weightPct <= 100
      && (index === 0 || item.weightPct <= rows[index - 1].weightPct)
  ));
  return valid && rows[0].weightPct > 0 && rows[0].weightPct === risk?.sectorConcentration?.topWeightPct ? rows : [];
}

function hasCompleteSectorCoverage(risk: PortfolioRiskResponse | null) {
  const sectorConcentration = risk?.sectorConcentration;
  if (!sectorConcentration) return false;
  if (!Array.isArray(sectorConcentration.topSectors)) return false;
  if (!Array.isArray(sectorConcentration.errors)) return false;
  const coverage = sectorConcentration.coverage || {};
  if (
    !hasNumberField(coverage, 'classifiedCount')
    || !hasNumberField(coverage, 'unclassifiedCount')
    || !hasNumberField(coverage, 'failedCount')
  ) return false;
  const hasUnclassifiedRows = (sectorConcentration.topSectors || []).some((item) => (
    typeof item?.sector === 'string'
      && item.sector.trim().toUpperCase() === UNCLASSIFIED_SECTOR
      && Number.isFinite(Number(item.weightPct))
      && Number(item.weightPct) > 0
  ));
  const hasInvalidRows = (sectorConcentration.topSectors || []).some((item) => (
    typeof item?.sector !== 'string'
      || item.sector.trim().length === 0
      || typeof item.weightPct !== 'number'
      || !Number.isFinite(item.weightPct)
      || item.weightPct < 0
  ));
  return !hasUnclassifiedRows
    && !hasInvalidRows
    && coverage.classifiedCount > 0
    && coverage.unclassifiedCount === 0
    && coverage.failedCount === 0
    && sectorConcentration.errors.length === 0;
}

function getPortfolioRiskAvailability(
  risk: PortfolioRiskResponse | null,
  snapshot: PortfolioSnapshotResponse | null,
): PortfolioRiskAvailability {
  const concentration = risk?.concentration;
  const sectorConcentration = risk?.sectorConcentration;
  const drawdown = risk?.drawdown;
  const stopLoss = risk?.stopLoss;
  const decisionSignalRisk = risk?.decisionSignalRisk;

  const fxQualityAvailable = hasFreshFxEvidence(snapshot);
  const priceCoverageAvailable = hasCompletePositionPriceCoverage(snapshot);

  return {
    concentration: fxQualityAvailable
      && priceCoverageAvailable
      && hasNumberField(concentration, 'topWeightPct')
      && hasBooleanField(concentration, 'alert')
      && getValidTopPositionRows(risk).length > 0,
    sectorConcentration: fxQualityAvailable
      && priceCoverageAvailable
      && hasNumberField(sectorConcentration, 'topWeightPct')
      && hasBooleanField(sectorConcentration, 'alert')
      && hasCompleteSectorCoverage(risk)
      && getClassifiedSectorRows(risk).length > 0,
    drawdown: hasNumberField(drawdown, 'currentDrawdownPct')
      && hasNumberField(drawdown, 'maxDrawdownPct')
      && hasNumberField(drawdown, 'seriesPoints')
      && drawdown.seriesPoints > 1
      && hasBooleanField(drawdown, 'fxStale')
      && (drawdown.fxFallback === false || (drawdown.fxFallback === undefined && !drawdown.fxStale))
      && hasBooleanField(drawdown, 'alert'),
    stopLoss: priceCoverageAvailable
      && hasNumberField(stopLoss, 'triggeredCount')
      && hasNumberField(stopLoss, 'nearCount')
      && hasBooleanField(stopLoss, 'nearAlert'),
    decisionSignalRisk: hasBooleanField(decisionSignalRisk, 'available')
      && decisionSignalRisk.available === true
      && hasNumberField(decisionSignalRisk, 'total'),
  };
}

function buildExposureRows(
  snapshot: PortfolioSnapshotResponse | null,
  groupBy: 'market' | 'currency',
): PortfolioExposureRow[] {
  if (!snapshot) return [];
  if (!hasFreshFxEvidence(snapshot)) return [];
  if (!hasCompletePositionPriceCoverage(snapshot)) return [];
  const accounts = snapshot.accounts || [];
  const totalMarketValue = Number(snapshot.totalMarketValue || 0);
  if (!Number.isFinite(totalMarketValue) || totalMarketValue <= 0) return [];
  const snapshotCurrency = String(snapshot.currency || 'CNY').toUpperCase();
  const rawPortfolioValue = accounts.reduce(
    (sum, account) => sum + sumPositionMarketValue(account.positions || []),
    0,
  );
  const valuationCurrencies = new Set<string>();
  for (const account of accounts) {
    for (const position of account.positions || []) {
      const rawValue = position.marketValueBase;
      if (typeof rawValue !== 'number' || !Number.isFinite(rawValue) || rawValue < 0) return [];
      if (rawValue === 0) continue;
      const valuationCurrency = String(position.valuationCurrency || account.baseCurrency || snapshotCurrency).toUpperCase();
      valuationCurrencies.add(valuationCurrency);
    }
  }
  const mixedValuationCurrencies = valuationCurrencies.size > 1;
  const [valuationCurrency = snapshotCurrency] = Array.from(valuationCurrencies);
  const scale = valuationCurrency === snapshotCurrency
    ? 1
    : rawPortfolioValue > 0
      ? totalMarketValue / rawPortfolioValue
      : 0;
  if (!Number.isFinite(scale)) return [];

  const groups = new Map<string, { value: number; count: number }>();
  for (const account of accounts) {
    let accountScale = scale;
    if (mixedValuationCurrencies) {
      const baseCurrency = String(account.baseCurrency).toUpperCase();
      const rawValue = sumPositionMarketValue(account.positions || []);
      if (rawValue === 0 && account.positions.length === 0) continue;
      if (account.positions.some((position) => (
        String(position.valuationCurrency || baseCurrency).toUpperCase() !== baseCurrency
      ))) return [];
      const convertedValue = baseCurrency === snapshotCurrency
        ? rawValue
        : account.totalMarketValueAggregate;
      if (typeof convertedValue !== 'number' || !Number.isFinite(convertedValue)
        || convertedValue < 0) return [];
      if (rawValue === 0 && convertedValue !== 0) return [];
      accountScale = rawValue > 0 ? convertedValue / rawValue : 0;
    }
    for (const position of account.positions || []) {
      const key = String(groupBy === 'market' ? position.market : position.currency || position.valuationCurrency || 'unknown').toUpperCase();
      const current = groups.get(key) ?? { value: 0, count: 0 };
      current.value += Number(position.marketValueBase || 0) * accountScale;
      current.count += 1;
      groups.set(key, current);
    }
  }
  return Array.from(groups.entries())
    .map(([key, item]) => ({
      key,
      label: key,
      value: item.value,
      weightPct: totalMarketValue > 0 ? (item.value / totalMarketValue) * 100 : 0,
      count: item.count,
    }))
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value);
}

function buildPortfolioRiskFlags(
  risk: PortfolioRiskResponse | null,
  positions: FlatPosition[],
  snapshot: PortfolioSnapshotResponse | null,
  text: RiskDashboardText,
): PortfolioRiskFlag[] {
  const missingPriceCount = positions.filter((position) => !hasUsablePositionQuote(position)).length;
  const stalePriceCount = positions.filter((position) => hasUsablePositionQuote(position) && position.priceStale).length;
  const priceIssueCount = missingPriceCount + stalePriceCount;
  const concentration = risk?.concentration;
  const topPosition = getValidTopPositionRows(risk)[0];
  const sectorConcentration = risk?.sectorConcentration;
  const topClassifiedSector = getClassifiedSectorRows(risk)[0];
  const drawdown = risk?.drawdown;
  const stopLoss = risk?.stopLoss;
  const decisionSignalRisk = risk?.decisionSignalRisk;
  const availability = getPortfolioRiskAvailability(risk, snapshot);
  const snapshotAvailable = snapshot !== null;
  const defensiveSignalCount = availability.decisionSignalRisk ? (decisionSignalRisk?.total ?? 0) : 0;

  return [
    {
      key: 'concentration',
      label: text.concentration,
      value: availability.concentration ? formatPct(concentration?.topWeightPct) : '--',
      detail: availability.concentration ? `${text.topPosition}: ${topPosition?.symbol}` : text.unavailable,
      tone: availability.concentration ? (concentration?.alert ? 'danger' : 'success') : 'neutral',
    },
    {
      key: 'sector',
      label: text.sector,
      value: availability.sectorConcentration ? formatPct(topClassifiedSector?.weightPct) : '--',
      detail: availability.sectorConcentration ? `${text.topSector}: ${topClassifiedSector?.sector ?? '--'}` : text.unavailable,
      tone: availability.sectorConcentration ? (sectorConcentration?.alert ? 'danger' : 'success') : 'neutral',
    },
    {
      key: 'drawdown',
      label: text.drawdown,
      value: availability.drawdown ? formatPct(drawdown?.currentDrawdownPct) : '--',
      detail: availability.drawdown ? `${text.maxDrawdown}: ${formatPct(drawdown?.maxDrawdownPct)}` : text.unavailable,
      tone: availability.drawdown ? (drawdown?.alert ? 'danger' : 'success') : 'neutral',
    },
    {
      key: 'stop-loss',
      label: text.stopLoss,
      value: availability.stopLoss ? String(stopLoss?.triggeredCount ?? 0) : '--',
      detail: availability.stopLoss ? `${text.triggered}: ${stopLoss?.triggeredCount ?? 0} · ${text.near}: ${stopLoss?.nearCount ?? 0}` : text.unavailable,
      tone: availability.stopLoss ? (stopLoss?.nearAlert ? 'danger' : 'success') : 'neutral',
    },
    {
      key: 'ai-signal',
      label: text.aiSignal,
      value: availability.decisionSignalRisk ? String(defensiveSignalCount) : '--',
      detail: availability.decisionSignalRisk ? `${text.active}: ${defensiveSignalCount}` : text.unavailable,
      tone: availability.decisionSignalRisk ? (defensiveSignalCount > 0 ? 'warning' : 'success') : 'neutral',
    },
    {
      key: 'price-quality',
      label: text.priceQuality,
      value: snapshotAvailable ? String(priceIssueCount) : '--',
      detail: snapshotAvailable
        ? `${text.missingPrice}: ${missingPriceCount} · ${text.stalePrice}: ${stalePriceCount}`
        : text.unavailable,
      tone: snapshotAvailable
        ? missingPriceCount > 0 ? 'danger' : stalePriceCount > 0 ? 'warning' : 'success'
        : 'neutral',
    },
  ];
}

const DECISION_SIGNAL_MARKETS = new Set<DecisionSignalMarket>(['cn', 'hk', 'us', 'jp', 'kr', 'tw', 'au']);

function toDecisionSignalMarket(value: string | null | undefined): DecisionSignalMarket | undefined {
  const normalized = String(value || '').toLowerCase();
  return DECISION_SIGNAL_MARKETS.has(normalized as DecisionSignalMarket)
    ? normalized as DecisionSignalMarket
    : undefined;
}

function toPositionSignalLookupKey(stockCode: string, market?: DecisionSignalMarket): string {
  return `${market || ''}:${normalizeStockCode(stockCode).toUpperCase()}`;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  mapper: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const workerCount = Math.min(Math.max(1, concurrency), items.length);

  await Promise.all(Array.from({ length: workerCount }, async () => {
    while (nextIndex < items.length) {
      const currentIndex = nextIndex;
      nextIndex += 1;
      results[currentIndex] = await mapper(items[currentIndex]);
    }
  }));

  return results;
}

async function loadPortfolioSignalLookup(lookup: PortfolioSignalLookup): Promise<PortfolioSignalLookupResult> {
  try {
    const response = await decisionSignalsApi.getLatest(lookup.stockCode, {
      market: lookup.market,
      limit: 1,
    });
    return { items: response.items, error: null };
  } catch (err) {
    return { items: [], error: getParsedApiError(err).message };
  }
}

function matchesLiveAccount(
  previous: PortfolioAccountItem | undefined,
  current: PortfolioAccountItem | undefined,
): current is PortfolioAccountItem {
  if (!previous || !current || current.isActive === false) return false;
  const expected = buildPortfolioAccountFingerprint(previous);
  if (expected) return matchesPortfolioAccountFingerprint(current, expected);
  // Older servers may omit a scope for an explicitly selected account. Never
  // restore such a selection from storage, or rely on the numeric ID alone.
  return !previous.ledgerScope && previous.id === current.id
    && !!previous.createdAt && previous.createdAt === current.createdAt
    && previous.name === current.name && previous.broker === current.broker
    && previous.market === current.market && previous.baseCurrency === current.baseCurrency;
}

const PortfolioPage: React.FC = () => {
  const { language, t } = useUiLanguage();
  const text = PORTFOLIO_TEXT[language];
  const riskDashboardText = PORTFOLIO_RISK_DASHBOARD_TEXT[language];
  const decisionActionLabels = useMemo(() => buildDecisionActionLabelMap(t), [t]);

  // Set page title
  useEffect(() => {
    document.title = text.documentTitle;
  }, [text.documentTitle]);

  const hasDesktopPrefsRef = useRef<boolean>(hasDesktopPortfolioPreferencesBridge());
  const initialAccountSnapshotRef = useRef<StoredPortfolioAccountSnapshot | null>(null);
  if (initialAccountSnapshotRef.current === null) {
    initialAccountSnapshotRef.current = hasDesktopPrefsRef.current
      ? { raw: null, value: null }
      : readStoredPortfolioAccountSnapshot();
  }
  const initialCostSnapshotRef = useRef<StoredPortfolioCostMethodSnapshot | null>(null);
  if (initialCostSnapshotRef.current === null) {
    initialCostSnapshotRef.current = hasDesktopPrefsRef.current
      ? { raw: null, value: null }
      : readStoredPortfolioCostMethodSnapshot();
  }
  const needsInitialAccountRestore = hasDesktopPrefsRef.current
    || (initialAccountSnapshotRef.current.value !== null && initialAccountSnapshotRef.current.value !== 'all');
  const initialRestoreDoneRef = useRef<boolean>(!needsInitialAccountRestore);
  const userModifiedAccountRef = useRef<boolean>(false);
  const userModifiedCostMethodRef = useRef<boolean>(false);

  const [accounts, setAccounts] = useState<PortfolioAccountItem[]>([]);
  const [selectedAccount, setSelectedAccount] = useState<AccountOption>('all');
  const [accountSelectionReady, setAccountSelectionReady] = useState<boolean>(() => !needsInitialAccountRestore);
  const [accountsLoading, setAccountsLoading] = useState<boolean>(() => needsInitialAccountRestore);
  const [accountsLoadError, setAccountsLoadError] = useState<ParsedApiError | null>(null);
  const [postWriteVerificationFailed, setPostWriteVerificationFailed] = useState(false);
  const [restoredAccountFallback, setRestoredAccountFallback] = useState(false);
  const [preferenceSaveFailureKind, setPreferenceSaveFailureKind] = useState<null | 'cleared' | 'readonly'>(null);
  const [showCreateAccount, setShowCreateAccount] = useState(false);
  const [accountCreating, setAccountCreating] = useState(false);
  const [accountCreateError, setAccountCreateError] = useState<string | null>(null);
  const [accountCreateSuccess, setAccountCreateSuccess] = useState<string | null>(null);
  const [accountForm, setAccountForm] = useState({
    name: '',
    broker: 'Demo',
    market: 'cn' as PortfolioAccountMarket,
    baseCurrency: 'CNY',
  });
  const [costMethod, setCostMethod] = useState<PortfolioCostMethod>(
    () => initialCostSnapshotRef.current?.value ?? 'fifo',
  );
  const [snapshot, setSnapshot] = useState<PortfolioSnapshotResponse | null>(null);
  const [risk, setRisk] = useState<PortfolioRiskResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [fxRefreshing, setFxRefreshing] = useState(false);
  const [fxRefreshFeedback, setFxRefreshFeedback] = useState<FxRefreshFeedback | null>(null);
  const [error, setError] = useState<ParsedApiError | null>(null);
  const [riskWarning, setRiskWarning] = useState<string | null>(null);
  const [writeWarning, setWriteWarning] = useState<string | null>(null);
  const [portfolioSignals, setPortfolioSignals] = useState<DecisionSignalItem[]>([]);
  const [portfolioSignalsLoading, setPortfolioSignalsLoading] = useState(false);
  const [portfolioSignalsWarning, setPortfolioSignalsWarning] = useState<string | null>(null);
  const [portfolioSignalsRefreshKey, setPortfolioSignalsRefreshKey] = useState(0);
  const portfolioSignalsRequestRef = useRef(0);
  const [positionAnalysisMessage, setPositionAnalysisMessage] = useState<string | null>(null);

  const [brokers, setBrokers] = useState<PortfolioImportBrokerItem[]>([]);
  const [selectedBroker, setSelectedBroker] = useState('huatai');
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvDryRun, setCsvDryRun] = useState(true);
  const [csvParsing, setCsvParsing] = useState(false);
  const [csvCommittingAccounts, setCsvCommittingAccounts] = useState<Record<number, boolean>>({});
  const [csvParseResult, setCsvParseResult] = useState<PortfolioImportParseResponse | null>(null);
  const [csvCommitResultsByAccount, setCsvCommitResultsByAccount] = useState<Record<number, CsvCommitResultEntry>>({});
  const [brokerLoadWarning, setBrokerLoadWarning] = useState<string | null>(null);

  const [eventType, setEventType] = useState<EventType>('trade');
  const [eventDateFrom, setEventDateFrom] = useState('');
  const [eventDateTo, setEventDateTo] = useState('');
  const [eventSymbol, setEventSymbol] = useState('');
  const [eventSide, setEventSide] = useState<'' | PortfolioSide>('');
  const [eventDirection, setEventDirection] = useState<'' | PortfolioCashDirection>('');
  const [eventActionType, setEventActionType] = useState<'' | PortfolioCorporateActionType>('');
  const [eventPage, setEventPage] = useState(1);
  const [eventTotal, setEventTotal] = useState(0);
  const [eventLoading, setEventLoading] = useState(false);
  const [eventsError, setEventsError] = useState<ParsedApiError | null>(null);
  const [tradeEvents, setTradeEvents] = useState<PortfolioTradeListItem[]>([]);
  const [cashEvents, setCashEvents] = useState<PortfolioCashLedgerListItem[]>([]);
  const [corporateEvents, setCorporateEvents] = useState<PortfolioCorporateActionListItem[]>([]);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [pendingAccountDelete, setPendingAccountDelete] = useState<PendingAccountDelete | null>(null);
  const [accountDeleteLoading, setAccountDeleteLoading] = useState(false);
  const [tradeSubmittingAccounts, setTradeSubmittingAccounts] = useState<Record<number, boolean>>({});
  const [cashSubmittingAccounts, setCashSubmittingAccounts] = useState<Record<number, boolean>>({});
  const [corpSubmittingAccounts, setCorpSubmittingAccounts] = useState<Record<number, boolean>>({});

  const [tradeForm, setTradeForm] = useState({
    symbol: '',
    tradeDate: getTodayIso(),
    side: 'buy' as PortfolioSide,
    quantity: '',
    price: '',
    fee: '',
    tax: '',
    tradeUid: '',
    note: '',
  });
  const [cashForm, setCashForm] = useState({
    eventDate: getTodayIso(),
    direction: 'in' as PortfolioCashDirection,
    amount: '',
    currency: '',
    note: '',
  });
  const [corpForm, setCorpForm] = useState({
    symbol: '',
    effectiveDate: getTodayIso(),
    actionType: 'cash_dividend' as PortfolioCorporateActionType,
    cashDividendPerShare: '',
    splitRatio: '',
    note: '',
  });

  const queryAccountId = selectedAccount === 'all' ? undefined : selectedAccount;
  const snapshotScopeKey = `${queryAccountId ?? 'all'}:${costMethod}`;
  const eventsScopeKey = `${queryAccountId ?? 'all'}:${eventType}:${eventDateFrom}:${eventDateTo}:${eventSymbol}:${eventSide}:${eventDirection}:${eventActionType}`;
  const eventsPageScopeKey = `${eventsScopeKey}:page:${eventPage}`;
  const refreshViewKey = `${selectedAccount === 'all' ? 'all' : `account:${selectedAccount}`}:cost:${costMethod}`;
  const refreshContextRef = useRef<FxRefreshContext>({ viewKey: refreshViewKey, requestId: 0 });
  const mountedRef = useRef(true);
  const accountsRequestRef = useRef(0);
  const accountsCommittedSeqRef = useRef(0);
  const brokersRequestRef = useRef(0);
  const snapshotRequestRef = useRef(0);
  const snapshotCommittedSeqRef = useRef(0);
  const riskCommittedSeqRef = useRef(0);
  const snapshotLoadingRequestRef = useRef(0);
  const eventsRequestRef = useRef(0);
  const eventsCommittedSeqRef = useRef(0);
  const activeQueryAccountIdRef = useRef<number | undefined>(queryAccountId);
  const accountsRef = useRef<PortfolioAccountItem[]>(accounts);
  const activeSnapshotScopeKeyRef = useRef(snapshotScopeKey);
  const activeEventsScopeKeyRef = useRef(eventsScopeKey);
  const activeEventPageRef = useRef(eventPage);
  const refreshPortfolioDataRef = useRef<(page?: number) => Promise<void>>(async () => undefined);
  activeQueryAccountIdRef.current = queryAccountId;
  accountsRef.current = accounts;
  activeSnapshotScopeKeyRef.current = snapshotScopeKey;
  activeEventsScopeKeyRef.current = eventsScopeKey;
  activeEventPageRef.current = eventPage;
  const tradeSubmitInFlightRef = useRef<Set<number>>(new Set());
  const cashSubmitInFlightRef = useRef<Set<number>>(new Set());
  const corpSubmitInFlightRef = useRef<Set<number>>(new Set());
  const tradeFormRevisionRef = useRef(0);
  const cashFormRevisionRef = useRef(0);
  const corpFormRevisionRef = useRef(0);
  const csvParseInFlightRef = useRef(false);
  const csvCommitInFlightRef = useRef<Set<number>>(new Set());
  const csvCommitSeqRef = useRef(0);
  const deleteInFlightRef = useRef(false);
  const accountDeleteInFlightRef = useRef(false);
  const accountCreateInFlightRef = useRef(false);
  const analyzingPositionKeysRef = useRef<Set<string>>(new Set());
  const [analyzingPositionKeys, setAnalyzingPositionKeys] = useState<Record<string, boolean>>({});
  const hasAccounts = accounts.length > 0;
  const writableAccount = postWriteVerificationFailed || selectedAccount === 'all'
    ? undefined
    : accounts.find((item) => item.id === selectedAccount);
  const writableAccountId = writableAccount?.id;
  const tradeSubmitting = writableAccountId != null && Boolean(tradeSubmittingAccounts[writableAccountId]);
  const cashSubmitting = writableAccountId != null && Boolean(cashSubmittingAccounts[writableAccountId]);
  const corpSubmitting = writableAccountId != null && Boolean(corpSubmittingAccounts[writableAccountId]);
  const csvCommitting = writableAccountId != null && Boolean(csvCommittingAccounts[writableAccountId]);
  const activeCsvCommitEntry = queryAccountId != null
    ? (csvCommitResultsByAccount[queryAccountId] ?? null)
    : null;
  const writeBlocked = !writableAccountId;
  const canDeleteSelectedAccount = Boolean(writableAccountId) && !isLoading && !fxRefreshing && !accountDeleteLoading;
  const totalEventPages = Math.max(1, Math.ceil(eventTotal / DEFAULT_PAGE_SIZE));
  const currentEventCount = eventType === 'trade'
    ? tradeEvents.length
    : eventType === 'cash'
      ? cashEvents.length
      : corporateEvents.length;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      accountsRequestRef.current += 1;
      accountsCommittedSeqRef.current = accountsRequestRef.current;
      brokersRequestRef.current += 1;
      snapshotRequestRef.current += 1;
      snapshotCommittedSeqRef.current = snapshotRequestRef.current;
      riskCommittedSeqRef.current = snapshotRequestRef.current;
      snapshotLoadingRequestRef.current += 1;
      eventsRequestRef.current += 1;
      eventsCommittedSeqRef.current = eventsRequestRef.current;
      refreshContextRef.current.requestId += 1;
    };
  }, []);

  const setAccountBusy = useCallback((
    setter: React.Dispatch<React.SetStateAction<Record<number, boolean>>>,
    accountId: number,
    busy: boolean,
  ) => {
    setter((prev) => {
      if (busy) {
        return prev[accountId] ? prev : { ...prev, [accountId]: true };
      }
      if (!prev[accountId]) return prev;
      const next = { ...prev };
      delete next[accountId];
      return next;
    });
  }, []);

  const updateTradeForm = useCallback((updater: (prev: typeof tradeForm) => typeof tradeForm) => {
    tradeFormRevisionRef.current += 1;
    setTradeForm(updater);
  }, []);

  const updateCashForm = useCallback((updater: (prev: typeof cashForm) => typeof cashForm) => {
    cashFormRevisionRef.current += 1;
    setCashForm(updater);
  }, []);

  const updateCorpForm = useCallback((updater: (prev: typeof corpForm) => typeof corpForm) => {
    corpFormRevisionRef.current += 1;
    setCorpForm(updater);
  }, []);

  const isActiveRefreshContext = (requestedViewKey: string, requestedRequestId: number) => {
    return (
      mountedRef.current
      && refreshContextRef.current.viewKey === requestedViewKey
      && refreshContextRef.current.requestId === requestedRequestId
    );
  };

  const applyStorageWriteOutcome = useCallback((result: PortfolioPreferenceWriteResult) => {
    if (result.ok) {
      setPreferenceSaveFailureKind(null);
      return;
    }
    setPreferenceSaveFailureKind(result.clearedStale ? 'cleared' : 'readonly');
  }, []);

  useEffect(() => {
    if (!hasDesktopPrefsRef.current) {
      return undefined;
    }
    return subscribeDesktopPortfolioPreferenceWriteOutcome((outcome) => {
      if (!mountedRef.current) return;
      applyStorageWriteOutcome(outcome);
    });
  }, [applyStorageWriteOutcome]);

  const persistSelectedAccountPreference = useCallback((
    preference: StoredPortfolioAccountPreference,
    options: {
      expectedRaw?: string | null;
      expectedAccount?: StoredPortfolioAccountFingerprint | null;
      expectedDesktopAccount?: StoredPortfolioAccountPreference | null;
      expectedLedgerScopes?: string[];
      isRestoreFallback?: boolean;
    } = {},
  ) => {
    const cleanScopes = Array.isArray(options.expectedLedgerScopes)
      ? options.expectedLedgerScopes.filter((item): item is string => typeof item === 'string' && Boolean(item.trim()))
      : [];
    if (hasDesktopPrefsRef.current) {
      const payload: {
        selectedAccount: StoredPortfolioAccountPreference;
        expectedSelectedAccount?: StoredPortfolioAccountPreference | null;
        expectedLedgerScopes?: string[];
      } = { selectedAccount: preference };
      if ('expectedDesktopAccount' in options) {
        payload.expectedSelectedAccount = options.expectedDesktopAccount ?? null;
      }
      if (cleanScopes.length > 0 && 'expectedDesktopAccount' in options) {
        payload.expectedLedgerScopes = cleanScopes;
      }
      void writeDesktopPortfolioPreferences(
        payload,
        { silentOutcome: Boolean(options.isRestoreFallback) },
      );
      return;
    }
    const localOptions: {
      expectedRaw?: string | null;
      expectedAccount?: StoredPortfolioAccountFingerprint | null;
      expectedLedgerScopes?: string[];
    } = {};
    if ('expectedRaw' in options) {
      localOptions.expectedRaw = options.expectedRaw;
    }
    if ('expectedAccount' in options) {
      localOptions.expectedAccount = options.expectedAccount;
    }
    if (cleanScopes.length > 0) {
      localOptions.expectedLedgerScopes = cleanScopes;
    }
    const localWrite = writeStoredPortfolioAccount(
      preference,
      undefined,
      localOptions,
    );
    if (options.isRestoreFallback) {
      return;
    }
    applyStorageWriteOutcome(localWrite);
  }, [applyStorageWriteOutcome]);

  const persistCostMethodPreference = useCallback((nextCostMethod: PortfolioCostMethod) => {
    if (hasDesktopPrefsRef.current) {
      void writeDesktopPortfolioPreferences({ costMethod: nextCostMethod });
      return;
    }
    const localWrite = writeStoredPortfolioCostMethod(nextCostMethod);
    applyStorageWriteOutcome(localWrite);
  }, [applyStorageWriteOutcome]);

  // A mutation receipt cannot prove ancestry. Only the active account list can
  // confirm that the previous selection still belongs to this ledger.
  const loadAccounts = useCallback(async (afterWrite = false) => {
    const requestId = accountsRequestRef.current + 1;
    accountsRequestRef.current = requestId;
    if (!initialRestoreDoneRef.current) {
      setAccountsLoading(true);
    }
    setAccountsLoadError(null);
    try {
      const [response, desktopPrefs] = await Promise.all([
        portfolioApi.getAccounts(false),
        !initialRestoreDoneRef.current && hasDesktopPrefsRef.current
          ? readDesktopPortfolioPreferences()
          : Promise.resolve(null),
      ]);
      if (!mountedRef.current || requestId < accountsCommittedSeqRef.current) return;
      accountsCommittedSeqRef.current = requestId;
      const items = response.accounts || [];
      const previousAccounts = accountsRef.current;
      accountsRef.current = items;
      setAccounts(items);
      setPostWriteVerificationFailed(false);
      setAccountsLoadError(null);

      if (!initialRestoreDoneRef.current) {
        initialRestoreDoneRef.current = true;
        const localAccountSnapshot = initialAccountSnapshotRef.current;
        const desktopAccountPref = desktopPrefs?.selectedAccount ?? null;
        const desktopCostMethod = desktopPrefs?.costMethod ?? null;

        if (hasDesktopPrefsRef.current) {
          if (desktopCostMethod && !userModifiedCostMethodRef.current) {
            setCostMethod(desktopCostMethod);
          }
          if (desktopPrefs?.writeFailed) {
            setPreferenceSaveFailureKind(desktopPrefs.clearedStale ? 'cleared' : 'readonly');
          }
        }

        const candidateAccountPref = hasDesktopPrefsRef.current
          ? desktopAccountPref
          : (localAccountSnapshot?.value ?? null);
        if (!userModifiedAccountRef.current) {
          if (candidateAccountPref && candidateAccountPref !== 'all') {
            const matched = items.find((item) => item.isActive !== false && matchesPortfolioAccountFingerprint(item, candidateAccountPref));
            if (matched) {
              activeQueryAccountIdRef.current = matched.id;
              setSelectedAccount(matched.id);
              setRestoredAccountFallback(false);
              const matchedFingerprint = buildPortfolioAccountFingerprint(matched);
              if (matchedFingerprint && matchedFingerprint.ledgerScope !== candidateAccountPref.ledgerScope) {
                persistSelectedAccountPreference(matchedFingerprint, {
                  expectedRaw: localAccountSnapshot?.raw ?? null,
                  expectedAccount: candidateAccountPref,
                  expectedDesktopAccount: desktopAccountPref,
                  expectedLedgerScopes: [
                    candidateAccountPref.ledgerScope,
                    ...(Array.isArray(matched.previousLedgerScopes) ? matched.previousLedgerScopes : []),
                  ],
                  isRestoreFallback: true,
                });
              }
            } else {
              // Archived, deleted, or cross-DB mismatched account: fall back safely to read-only 'all'.
              activeQueryAccountIdRef.current = undefined;
              setSelectedAccount('all');
              setRestoredAccountFallback(true);
              persistSelectedAccountPreference('all', {
                expectedRaw: localAccountSnapshot?.raw ?? null,
                expectedAccount: candidateAccountPref,
                expectedDesktopAccount: desktopAccountPref,
                isRestoreFallback: true,
              });
            }
          } else {
            activeQueryAccountIdRef.current = undefined;
            setSelectedAccount('all');
            setRestoredAccountFallback(false);
          }
        }
        setAccountSelectionReady(true);
        setAccountsLoading(false);
      } else {
        const currentAccountId = activeQueryAccountIdRef.current;
        if (currentAccountId !== undefined) {
          const previous = previousAccounts.find((item) => item.id === currentAccountId);
          const expected = buildPortfolioAccountFingerprint(previous);
          const current = items.find((item) => item.id === currentAccountId);
          const next = buildPortfolioAccountFingerprint(current);
          const guard = expected && {
            expectedRaw: serializeStoredPortfolioAccount(expected),
            expectedAccount: expected,
            expectedDesktopAccount: expected,
            expectedLedgerScopes: previous?.previousLedgerScopes ?? undefined,
            isRestoreFallback: true,
          };
          if (!matchesLiveAccount(previous, current)) {
            activeQueryAccountIdRef.current = undefined;
            setSelectedAccount('all');
            setRestoredAccountFallback(true);
            setPendingDelete(null);
            setPendingAccountDelete(null);
            setCsvCommitResultsByAccount({});
            if (guard) persistSelectedAccountPreference('all', guard);
          } else if (guard && next && next.ledgerScope !== expected.ledgerScope) {
            persistSelectedAccountPreference(next, guard);
          }
        }
        setAccountSelectionReady(true);
        setAccountsLoading(false);
      }

      if (items.length === 0) setShowCreateAccount(true);
      return items;
    } catch (err) {
      if (
        !mountedRef.current
        || requestId < accountsCommittedSeqRef.current
        || requestId !== accountsRequestRef.current
      ) {
        return;
      }
      accountsCommittedSeqRef.current = requestId;
      const parsed = getParsedApiError(err);
      setAccountsLoading(false);
      setAccountsLoadError(parsed);
      if (afterWrite) {
        // The mutation already succeeded. Keep its result and block further writes until retry.
        setPostWriteVerificationFailed(true);
      } else {
        setError(parsed);
      }
    }
  }, [persistSelectedAccountPreference]);

  const verifyWriteTarget = async (accountId: number) => {
    const items = await loadAccounts();
    if (!items || !mountedRef.current || activeQueryAccountIdRef.current !== accountId) return;
    const current = items.find((item) => item.id === accountId);
    return matchesLiveAccount(writableAccount, current) ? current : undefined;
  };

  const loadBrokers = useCallback(async () => {
    const requestId = brokersRequestRef.current + 1;
    brokersRequestRef.current = requestId;
    const isActiveRequest = () => mountedRef.current && brokersRequestRef.current === requestId;
    const selectSupportedBroker = (items: PortfolioImportBrokerItem[]) => {
      setSelectedBroker((prev) => (
        items.some((item) => item.broker === prev) ? prev : items[0].broker
      ));
    };
    try {
      const response = await portfolioApi.listImportBrokers();
      if (!isActiveRequest()) return;
      const brokerItems = response.brokers || [];
      if (brokerItems.length === 0) {
        setBrokers(FALLBACK_BROKERS);
        setBrokerLoadWarning('券商列表接口返回为空，已回退为内置券商列表（华泰/中信/招商）。');
        selectSupportedBroker(FALLBACK_BROKERS);
        return;
      }
      setBrokers(brokerItems);
      setBrokerLoadWarning(null);
      selectSupportedBroker(brokerItems);
    } catch {
      if (!isActiveRequest()) return;
      setBrokers(FALLBACK_BROKERS);
      setBrokerLoadWarning('券商列表接口不可用，已回退为内置券商列表（华泰/中信/招商）。');
      selectSupportedBroker(FALLBACK_BROKERS);
    }
  }, []);

  const loadSnapshotAndRisk = useCallback(async () => {
    const scopeKey = snapshotScopeKey;
    const requestId = snapshotRequestRef.current + 1;
    snapshotRequestRef.current = requestId;
    const loadingRequestId = snapshotLoadingRequestRef.current + 1;
    snapshotLoadingRequestRef.current = loadingRequestId;
    const canCommitSnapshot = () => (
      mountedRef.current
      && activeSnapshotScopeKeyRef.current === scopeKey
      && requestId >= snapshotCommittedSeqRef.current
    );
    const canCommitRisk = () => (
      mountedRef.current
      && activeSnapshotScopeKeyRef.current === scopeKey
      && requestId >= riskCommittedSeqRef.current
    );
    setIsLoading(true);
    setRiskWarning(null);
    try {
      const snapshotData = await portfolioApi.getSnapshot({
        accountId: queryAccountId,
        costMethod,
        includeRealtime: false,
      });
      if (!canCommitSnapshot()) return;
      snapshotCommittedSeqRef.current = requestId;
      setSnapshot(snapshotData);
      setError(null);

      try {
        const riskData = await portfolioApi.getRisk({
          accountId: queryAccountId,
          costMethod,
          includeRealtime: false,
        });
        if (!canCommitRisk()) return;
        riskCommittedSeqRef.current = requestId;
        setRisk(riskData);
        setRiskWarning(null);
      } catch (riskErr) {
        if (!canCommitRisk() || requestId !== snapshotRequestRef.current) return;
        riskCommittedSeqRef.current = requestId;
        setRisk(null);
        const parsed = getParsedApiError(riskErr);
        setRiskWarning(parsed.message || '风险数据获取失败，已降级为仅展示快照数据。');
      }
    } catch (err) {
      if (!canCommitSnapshot() || requestId !== snapshotRequestRef.current) return;
      snapshotCommittedSeqRef.current = requestId;
      riskCommittedSeqRef.current = Math.max(riskCommittedSeqRef.current, requestId);
      setSnapshot(null);
      setRisk(null);
      setRiskWarning(null);
      setError(getParsedApiError(err));
    } finally {
      if (mountedRef.current && snapshotLoadingRequestRef.current === loadingRequestId) {
        setIsLoading(false);
      }
    }
  }, [queryAccountId, costMethod, snapshotScopeKey]);

  const loadEventsPage = useCallback(async (page: number) => {
    const scopeKey = eventsScopeKey;
    const requestId = eventsRequestRef.current + 1;
    eventsRequestRef.current = requestId;
    const canCommitEvents = () => (
      mountedRef.current
      && activeEventsScopeKeyRef.current === scopeKey
      && activeEventPageRef.current === page
      && requestId >= eventsCommittedSeqRef.current
    );
    setEventLoading(true);
    setEventsError(null);
    try {
      if (eventType === 'trade') {
        const response = await portfolioApi.listTrades({
          accountId: queryAccountId,
          dateFrom: eventDateFrom || undefined,
          dateTo: eventDateTo || undefined,
          symbol: eventSymbol || undefined,
          side: eventSide || undefined,
          page,
          pageSize: DEFAULT_PAGE_SIZE,
        });
        if (!canCommitEvents()) return;
        eventsCommittedSeqRef.current = requestId;
        setEventsError(null);
        setTradeEvents(response.items || []);
        setEventTotal(response.total || 0);
      } else if (eventType === 'cash') {
        const response = await portfolioApi.listCashLedger({
          accountId: queryAccountId,
          dateFrom: eventDateFrom || undefined,
          dateTo: eventDateTo || undefined,
          direction: eventDirection || undefined,
          page,
          pageSize: DEFAULT_PAGE_SIZE,
        });
        if (!canCommitEvents()) return;
        eventsCommittedSeqRef.current = requestId;
        setEventsError(null);
        setCashEvents(response.items || []);
        setEventTotal(response.total || 0);
      } else {
        const response = await portfolioApi.listCorporateActions({
          accountId: queryAccountId,
          dateFrom: eventDateFrom || undefined,
          dateTo: eventDateTo || undefined,
          symbol: eventSymbol || undefined,
          actionType: eventActionType || undefined,
          page,
          pageSize: DEFAULT_PAGE_SIZE,
        });
        if (!canCommitEvents()) return;
        eventsCommittedSeqRef.current = requestId;
        setEventsError(null);
        setCorporateEvents(response.items || []);
        setEventTotal(response.total || 0);
      }
    } catch (err) {
      if (!canCommitEvents() || requestId !== eventsRequestRef.current) return;
      eventsCommittedSeqRef.current = requestId;
      setTradeEvents([]);
      setCashEvents([]);
      setCorporateEvents([]);
      setEventsError(getParsedApiError(err));
    } finally {
      if (mountedRef.current && requestId === eventsRequestRef.current) {
        setEventLoading(false);
      }
    }
  }, [
    eventActionType,
    eventDateFrom,
    eventDateTo,
    eventDirection,
    eventSide,
    eventSymbol,
    eventType,
    eventsScopeKey,
    queryAccountId,
  ]);

  const loadEvents = useCallback(async () => {
    await loadEventsPage(eventPage);
  }, [eventPage, loadEventsPage]);

  const refreshPortfolioData = useCallback(async (page = eventPage) => {
    await Promise.all([loadSnapshotAndRisk(), loadEventsPage(page)]);
  }, [eventPage, loadEventsPage, loadSnapshotAndRisk]);
  refreshPortfolioDataRef.current = refreshPortfolioData;

  const refreshAfterWrite = async (accountId: number, page?: number) => {
    const activeId = activeQueryAccountIdRef.current;
    if (!await loadAccounts(true) || !mountedRef.current) return;
    // A scope switch triggers its own snapshot and event queries.
    if (activeId === activeQueryAccountIdRef.current && (activeId === accountId || activeId === undefined)) {
      await refreshPortfolioDataRef.current(page);
    }
  };

  useEffect(() => {
    const scopeBaselineSeq = snapshotRequestRef.current;
    snapshotCommittedSeqRef.current = scopeBaselineSeq;
    riskCommittedSeqRef.current = scopeBaselineSeq;
    setRisk(null);
    setRiskWarning(null);
  }, [snapshotScopeKey]);

  useEffect(() => {
    setEventTotal(0);
  }, [eventsScopeKey]);

  useEffect(() => {
    eventsCommittedSeqRef.current = eventsRequestRef.current;
    setEventsError(null);
    setTradeEvents([]);
    setCashEvents([]);
    setCorporateEvents([]);
  }, [eventsPageScopeKey]);

  useEffect(() => {
    void loadAccounts();
    void loadBrokers();
  }, [loadAccounts, loadBrokers]);

  useEffect(() => {
    if (!accountSelectionReady) return;
    void loadSnapshotAndRisk();
  }, [accountSelectionReady, loadSnapshotAndRisk]);

  useEffect(() => {
    if (!accountSelectionReady) return;
    void loadEvents();
  }, [accountSelectionReady, loadEvents]);

  useEffect(() => {
    refreshContextRef.current = {
      viewKey: refreshViewKey,
      requestId: refreshContextRef.current.requestId + 1,
    };
    setFxRefreshing(false);
    setFxRefreshFeedback(null);
  }, [refreshViewKey]);

  useEffect(() => {
    activeEventPageRef.current = 1;
    setEventPage(1);
  }, [eventType, queryAccountId, eventDateFrom, eventDateTo, eventSymbol, eventSide, eventDirection, eventActionType]);

  useEffect(() => {
    if (!writeBlocked) {
      setWriteWarning(null);
    }
  }, [writeBlocked]);

  const positionRows: FlatPosition[] = useMemo(() => {
    if (!snapshot) return [];
    const rows: FlatPosition[] = [];
    for (const account of snapshot.accounts || []) {
      for (const position of account.positions || []) {
        rows.push({
          ...position,
          accountId: account.accountId,
          accountName: account.accountName,
        });
      }
    }
    rows.sort((a, b) => Number(b.marketValueBase || 0) - Number(a.marketValueBase || 0));
    return rows;
  }, [snapshot]);
  // A missing snapshot is unknown, not a successfully loaded empty portfolio.
  const positionCount = snapshot === null ? '--' : positionRows.length;
  const exposureTotal = snapshot?.totalMarketValue;
  const exposureEmptyLabel = snapshot !== null && positionRows.length === 0 && hasFreshFxEvidence(snapshot)
    ? riskDashboardText.noExposure
    : riskDashboardText.exposureUnavailable;
  const marketExposureRows = useMemo(
    () => buildExposureRows(snapshot, 'market'),
    [snapshot],
  );
  const currencyExposureRows = useMemo(
    () => buildExposureRows(snapshot, 'currency'),
    [snapshot],
  );
  const portfolioRiskFlags = useMemo(
    () => buildPortfolioRiskFlags(risk, positionRows, snapshot, riskDashboardText),
    [positionRows, risk, riskDashboardText, snapshot],
  );
  const riskAvailability = useMemo(
    () => getPortfolioRiskAvailability(risk, snapshot),
    [risk, snapshot],
  );
  const topClassifiedSector = useMemo(() => getClassifiedSectorRows(risk)[0], [risk]);
  const concentrationTopWeight = riskAvailability.sectorConcentration
    ? topClassifiedSector?.weightPct
    : riskAvailability.concentration
      ? risk?.concentration?.topWeightPct
      : null;

  const snapshotMatchesAccountScope = useMemo(() => {
    if (!snapshot) return false;
    const snapshotAccountIds = new Set((snapshot.accounts || []).map((account) => account.accountId));
    if (queryAccountId !== undefined) {
      return snapshotAccountIds.size === 1 && snapshotAccountIds.has(queryAccountId);
    }
    return accounts.length === 0 || Number(snapshot.accountCount || 0) === accounts.length;
  }, [accounts.length, queryAccountId, snapshot]);

  const positionSignalLookups = useMemo(() => {
    const lookups = new Map<string, PortfolioSignalLookup>();
    for (const row of positionRows) {
      const stockCode = String(row.symbol || '').trim();
      if (!stockCode) continue;
      const market = toDecisionSignalMarket(row.market);
      const key = toPositionSignalLookupKey(stockCode, market);
      if (!lookups.has(key)) {
        lookups.set(key, { stockCode, market });
      }
    }
    return Array.from(lookups.values());
  }, [positionRows]);

  useEffect(() => {
    const requestId = portfolioSignalsRequestRef.current + 1;
    portfolioSignalsRequestRef.current = requestId;

    if (positionSignalLookups.length === 0 || !snapshotMatchesAccountScope) {
      setPortfolioSignals([]);
      setPortfolioSignalsWarning(null);
      setPortfolioSignalsLoading(false);
      return;
    }

    const isActiveRequest = () => portfolioSignalsRequestRef.current === requestId;

    const loadPortfolioSignals = async () => {
      setPortfolioSignalsLoading(true);
      setPortfolioSignalsWarning(null);
      const results = await mapWithConcurrency(
        positionSignalLookups,
        PORTFOLIO_SIGNAL_LOOKUP_CONCURRENCY,
        loadPortfolioSignalLookup,
      );
      if (!isActiveRequest()) return;
      const collected = results.flatMap((result) => result.items);
      const failures = results.flatMap((result) => (result.error ? [result.error] : []));
      setPortfolioSignals(collected);
      setPortfolioSignalsWarning(
        failures.length > 0
          ? (
              collected.length > 0
                ? formatUiText(t('decisionSignals.portfolioPartialWarning'), { message: failures[0] })
                : failures[0]
            )
          : null,
      );
      if (isActiveRequest()) {
        setPortfolioSignalsLoading(false);
      }
    };

    void loadPortfolioSignals();

    return () => {
      portfolioSignalsRequestRef.current += 1;
    };
  }, [portfolioSignalsRefreshKey, positionSignalLookups, snapshotMatchesAccountScope, t]);

  const signalByPositionKey = useMemo(() => {
    const mapped = new Map<string, DecisionSignalItem>();
    for (const row of positionRows) {
      const rowMarket = String(row.market || '').toLowerCase();
      for (const signal of portfolioSignals) {
        const signalMarket = String(signal.market || '').toLowerCase();
        if (rowMarket && signalMarket && rowMarket !== signalMarket) {
          continue;
        }
        if (!areStockCodesEquivalent(row.symbol, signal.stockCode)) {
          continue;
        }
        const key = `${row.accountId}-${row.symbol}-${row.market}`;
        const existing = mapped.get(key);
        if (isNewerSignal(existing, signal)) {
          mapped.set(key, signal);
        }
      }
    }
    return mapped;
  }, [portfolioSignals, positionRows]);

  const handleAnalyzePosition = async (row: FlatPosition) => {
    const key = `${row.accountId}-${row.symbol}-${row.market}`;
    if (analyzingPositionKeysRef.current.has(key)) return;
    analyzingPositionKeysRef.current.add(key);
    setAnalyzingPositionKeys((prev) => ({ ...prev, [key]: true }));
    setPositionAnalysisMessage(null);
    setError(null);
    try {
      const task = await portfolioApi.analyzePosition(row.symbol, {
        accountId: row.accountId,
        analysisPhase: 'auto',
        force: false,
      });
      if (!mountedRef.current) return;
      setPositionAnalysisMessage(`已提交 ${row.symbol} 分析任务：${task.taskId}`);
    } catch (err) {
      if (!mountedRef.current) return;
      setError(getParsedApiError(err));
    } finally {
      analyzingPositionKeysRef.current.delete(key);
      if (mountedRef.current) {
        setAnalyzingPositionKeys((prev) => {
          if (!prev[key]) return prev;
          const next = { ...prev };
          delete next[key];
          return next;
        });
      }
    }
  };

  const sectorPieData = useMemo(() => {
    if (!riskAvailability.sectorConcentration) return [];
    return getClassifiedSectorRows(risk)
      .slice(0, 6)
      .map((item) => ({
        name: item.sector,
        value: Number(item.weightPct || 0),
      }))
      .filter((item) => item.value > 0);
  }, [risk, riskAvailability.sectorConcentration]);

  const positionFallbackPieData = useMemo(() => {
    if (!riskAvailability.concentration) {
      return [];
    }
    return getValidTopPositionRows(risk)
      .slice(0, 6)
      .map((item) => ({
        name: item.symbol,
        value: Number(item.weightPct || 0),
      }))
      .filter((item) => item.value > 0);
  }, [risk, riskAvailability.concentration]);

  const concentrationPieData = sectorPieData.length > 0 ? sectorPieData : positionFallbackPieData;
  const concentrationMode = sectorPieData.length > 0 ? 'sector' : 'position';

  const handleTradeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!writableAccountId) {
      setWriteWarning('请先在右上角选择具体账户，再进行录入或导入提交。');
      return;
    }
    const submittedAccountId = writableAccountId;
    if (tradeSubmitInFlightRef.current.has(submittedAccountId)) return;
    const submittedRevision = tradeFormRevisionRef.current;
    const submittedSymbol = tradeForm.symbol;
    const submittedTradeUid = tradeForm.tradeUid;
    const submittedNote = tradeForm.note;
    tradeSubmitInFlightRef.current.add(submittedAccountId);
    setAccountBusy(setTradeSubmittingAccounts, submittedAccountId, true);
    try {
      setWriteWarning(null);
      if (!await verifyWriteTarget(submittedAccountId)) return;
      await portfolioApi.createTrade({
        accountId: submittedAccountId,
        symbol: submittedSymbol,
        tradeDate: tradeForm.tradeDate,
        side: tradeForm.side,
        quantity: Number(tradeForm.quantity),
        price: Number(tradeForm.price),
        fee: Number(tradeForm.fee || 0),
        tax: Number(tradeForm.tax || 0),
        tradeUid: submittedTradeUid || undefined,
        note: submittedNote || undefined,
      });
      if (!mountedRef.current) return;
      if (tradeFormRevisionRef.current === submittedRevision) {
        tradeFormRevisionRef.current += 1;
        setTradeForm((prev) => ({
          ...prev,
          symbol: '',
          tradeUid: '',
          note: '',
        }));
      }
      await refreshAfterWrite(submittedAccountId);
    } catch (err) {
      if (!mountedRef.current) return;
      setError(getParsedApiError(err));
    } finally {
      tradeSubmitInFlightRef.current.delete(submittedAccountId);
      if (mountedRef.current) {
        setAccountBusy(setTradeSubmittingAccounts, submittedAccountId, false);
      }
    }
  };

  const handleCashSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!writableAccountId) {
      setWriteWarning('请先在右上角选择具体账户，再进行录入或导入提交。');
      return;
    }
    const submittedAccountId = writableAccountId;
    if (cashSubmitInFlightRef.current.has(submittedAccountId)) return;
    const submittedRevision = cashFormRevisionRef.current;
    const submittedNote = cashForm.note;
    cashSubmitInFlightRef.current.add(submittedAccountId);
    setAccountBusy(setCashSubmittingAccounts, submittedAccountId, true);
    try {
      setWriteWarning(null);
      if (!await verifyWriteTarget(submittedAccountId)) return;
      await portfolioApi.createCashLedger({
        accountId: submittedAccountId,
        eventDate: cashForm.eventDate,
        direction: cashForm.direction,
        amount: Number(cashForm.amount),
        currency: cashForm.currency || undefined,
        note: submittedNote || undefined,
      });
      if (!mountedRef.current) return;
      if (cashFormRevisionRef.current === submittedRevision) {
        cashFormRevisionRef.current += 1;
        setCashForm((prev) => ({
          ...prev,
          amount: '',
          note: '',
        }));
      }
      await refreshAfterWrite(submittedAccountId);
    } catch (err) {
      if (!mountedRef.current) return;
      setError(getParsedApiError(err));
    } finally {
      cashSubmitInFlightRef.current.delete(submittedAccountId);
      if (mountedRef.current) {
        setAccountBusy(setCashSubmittingAccounts, submittedAccountId, false);
      }
    }
  };

  const handleCorporateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!writableAccountId) {
      setWriteWarning('请先在右上角选择具体账户，再进行录入或导入提交。');
      return;
    }
    const submittedAccountId = writableAccountId;
    if (corpSubmitInFlightRef.current.has(submittedAccountId)) return;
    const submittedRevision = corpFormRevisionRef.current;
    const submittedSymbol = corpForm.symbol;
    const submittedNote = corpForm.note;
    corpSubmitInFlightRef.current.add(submittedAccountId);
    setAccountBusy(setCorpSubmittingAccounts, submittedAccountId, true);
    try {
      setWriteWarning(null);
      if (!await verifyWriteTarget(submittedAccountId)) return;
      await portfolioApi.createCorporateAction({
        accountId: submittedAccountId,
        symbol: submittedSymbol,
        effectiveDate: corpForm.effectiveDate,
        actionType: corpForm.actionType,
        cashDividendPerShare: corpForm.cashDividendPerShare ? Number(corpForm.cashDividendPerShare) : undefined,
        splitRatio: corpForm.splitRatio ? Number(corpForm.splitRatio) : undefined,
        note: submittedNote || undefined,
      });
      if (!mountedRef.current) return;
      if (corpFormRevisionRef.current === submittedRevision) {
        corpFormRevisionRef.current += 1;
        setCorpForm((prev) => ({
          ...prev,
          symbol: '',
          note: '',
        }));
      }
      await refreshAfterWrite(submittedAccountId);
    } catch (err) {
      if (!mountedRef.current) return;
      setError(getParsedApiError(err));
    } finally {
      corpSubmitInFlightRef.current.delete(submittedAccountId);
      if (mountedRef.current) {
        setAccountBusy(setCorpSubmittingAccounts, submittedAccountId, false);
      }
    }
  };

  const handleParseCsv = async () => {
    if (!csvFile || csvParseInFlightRef.current) return;
    csvParseInFlightRef.current = true;
    const parseAccountId = activeQueryAccountIdRef.current;
    const parseStartedSeq = csvCommitSeqRef.current;
    try {
      setCsvParsing(true);
      const parsed = await portfolioApi.parseCsvImport(selectedBroker, csvFile);
      if (!mountedRef.current) return;
      setCsvParseResult(parsed);
      if (parseAccountId !== undefined) {
        setCsvCommitResultsByAccount((prev) => {
          const existing = prev[parseAccountId];
          if (!existing || existing.seq > parseStartedSeq) {
            return prev;
          }
          const next = { ...prev };
          delete next[parseAccountId];
          return next;
        });
      }
    } catch (err) {
      if (!mountedRef.current) return;
      setError(getParsedApiError(err));
    } finally {
      csvParseInFlightRef.current = false;
      if (mountedRef.current) {
        setCsvParsing(false);
      }
    }
  };

  const handleCommitCsv = async () => {
    if (!csvFile) return;
    if (!writableAccountId) {
      setWriteWarning('请先在右上角选择具体账户，再进行录入或导入提交。');
      return;
    }
    const submittedAccountId = writableAccountId;
    if (csvCommitInFlightRef.current.has(submittedAccountId)) return;
    const submittedBroker = selectedBroker;
    const submittedFile = csvFile;
    const submittedDryRun = csvDryRun;
    csvCommitInFlightRef.current.add(submittedAccountId);
    try {
      setWriteWarning(null);
      setAccountBusy(setCsvCommittingAccounts, submittedAccountId, true);
      if (!submittedDryRun && !await verifyWriteTarget(submittedAccountId)) return;
      const committed = await portfolioApi.commitCsvImport(
        submittedAccountId,
        submittedBroker,
        submittedFile,
        submittedDryRun,
      );
      const effectiveDryRun = typeof committed.dryRun === 'boolean' ? committed.dryRun : submittedDryRun;
      if (!mountedRef.current) return;
      const commitSeq = csvCommitSeqRef.current + 1;
      csvCommitSeqRef.current = commitSeq;
      setCsvCommitResultsByAccount((prev) => ({
        ...prev,
        [submittedAccountId]: {
          result: committed,
          dryRun: effectiveDryRun,
          seq: commitSeq,
        },
      }));
      if (!effectiveDryRun) await refreshAfterWrite(submittedAccountId);
    } catch (err) {
      if (!mountedRef.current) return;
      setError(getParsedApiError(err));
    } finally {
      csvCommitInFlightRef.current.delete(submittedAccountId);
      if (mountedRef.current) {
        setAccountBusy(setCsvCommittingAccounts, submittedAccountId, false);
      }
    }
  };

  const openDeleteDialog = (item: PendingDelete) => {
    if (!writableAccountId) {
      setWriteWarning('请先在右上角选择具体账户，再进行删除修正。');
      return;
    }
    setPendingDelete(item);
  };

  const openAccountDeleteDialog = () => {
    if (!writableAccount) {
      setWriteWarning('请先选择具体账户，再删除持仓账户。');
      return;
    }
    setPendingAccountDelete({
      accountId: writableAccount.id,
      accountName: writableAccount.name,
    });
  };

  const handleConfirmAccountDelete = async () => {
    if (!pendingAccountDelete || accountDeleteLoading || accountDeleteInFlightRef.current) return;

    accountDeleteInFlightRef.current = true;
    try {
      setAccountDeleteLoading(true);
      setWriteWarning(null);
      const deletedAccountId = pendingAccountDelete.accountId;
      const deletedAccount = await verifyWriteTarget(deletedAccountId);
      if (!deletedAccount) return;
      const deletedFingerprint = buildPortfolioAccountFingerprint(deletedAccount);
      const expectedRaw = deletedFingerprint
        ? serializeStoredPortfolioAccount(deletedFingerprint)
        : null;
      await portfolioApi.deleteAccount(deletedAccountId);
      if (!mountedRef.current) return;
      setCsvCommitResultsByAccount((prev) => {
        if (!(deletedAccountId in prev)) return prev;
        const next = { ...prev };
        delete next[deletedAccountId];
        return next;
      });
      const hasRemainingAccounts = accounts.some((item) => item.id !== deletedAccountId);
      userModifiedAccountRef.current = true;
      activeQueryAccountIdRef.current = undefined;
      setSelectedAccount('all');
      setRestoredAccountFallback(false);
      if (deletedFingerprint && expectedRaw !== null) {
        // Fall back to read-only 'all' with lock-free retirement/CAS so we neither auto-enable another
        // unchosen write target nor clobber a newer explicit selection in another window/tab.
        persistSelectedAccountPreference('all', {
          expectedRaw,
          expectedAccount: deletedFingerprint,
          expectedDesktopAccount: deletedFingerprint,
          expectedLedgerScopes: Array.isArray(deletedAccount?.previousLedgerScopes)
            ? deletedAccount.previousLedgerScopes
            : undefined,
        });
      }
      setPendingAccountDelete(null);
      setShowCreateAccount(!hasRemainingAccounts);
      await loadAccounts();
      if (!mountedRef.current) return;
      activeEventPageRef.current = 1;
      setEventPage(1);
    } catch (err) {
      if (!mountedRef.current) return;
      setError(getParsedApiError(err));
    } finally {
      accountDeleteInFlightRef.current = false;
      if (mountedRef.current) {
        setAccountDeleteLoading(false);
      }
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || deleteLoading || deleteInFlightRef.current) return;
    if (!writableAccountId) {
      setWriteWarning('请先在右上角选择具体账户，再进行删除修正。');
      setPendingDelete(null);
      return;
    }

    const submittedAccountId = writableAccountId;
    const submittedEventsScopeKey = eventsScopeKey;
    deleteInFlightRef.current = true;
    const nextPage = currentEventCount === 1 && eventPage > 1 ? eventPage - 1 : eventPage;
    try {
      setDeleteLoading(true);
      setWriteWarning(null);
      if (!await verifyWriteTarget(submittedAccountId)) return;
      if (pendingDelete.eventType === 'trade') {
        await portfolioApi.deleteTrade(pendingDelete.id);
      } else if (pendingDelete.eventType === 'cash') {
        await portfolioApi.deleteCashLedger(pendingDelete.id);
      } else {
        await portfolioApi.deleteCorporateAction(pendingDelete.id);
      }
      if (!mountedRef.current) return;
      setPendingDelete(null);
      if (activeEventsScopeKeyRef.current === submittedEventsScopeKey && nextPage !== eventPage) {
        activeEventPageRef.current = nextPage;
        setEventPage(nextPage);
      }
      await refreshAfterWrite(
        submittedAccountId,
        activeEventsScopeKeyRef.current === submittedEventsScopeKey ? nextPage : undefined,
      );
    } catch (err) {
      if (!mountedRef.current) return;
      setError(getParsedApiError(err));
    } finally {
      deleteInFlightRef.current = false;
      if (mountedRef.current) {
        setDeleteLoading(false);
      }
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (accountCreating || accountCreateInFlightRef.current) return;
    const name = accountForm.name.trim();
    if (!name) {
      setAccountCreateError(text.accountNameRequired);
      setAccountCreateSuccess(null);
      return;
    }
    accountCreateInFlightRef.current = true;
    try {
      setAccountCreating(true);
      setAccountCreateError(null);
      setAccountCreateSuccess(null);
      const created = await portfolioApi.createAccount({
        name,
        broker: accountForm.broker.trim() || undefined,
        market: accountForm.market,
        baseCurrency: accountForm.baseCurrency.trim() || defaultCurrencyForMarket(accountForm.market),
      });
      if (!mountedRef.current) return;
      accountsRequestRef.current += 1;
      accountsCommittedSeqRef.current = accountsRequestRef.current;
      userModifiedAccountRef.current = true;
      initialRestoreDoneRef.current = true;
      activeQueryAccountIdRef.current = created.id;
      const updatedAccounts = [...accountsRef.current.filter((item) => item.id !== created.id), created];
      accountsRef.current = updatedAccounts;
      setAccounts(updatedAccounts);
      setSelectedAccount(created.id);
      setAccountSelectionReady(true);
      setAccountsLoading(false);
      setAccountsLoadError(null);
      setRestoredAccountFallback(false);
      const createdFingerprint = buildPortfolioAccountFingerprint(created);
      persistSelectedAccountPreference(createdFingerprint ?? 'all');
      setShowCreateAccount(false);
      setWriteWarning(null);
      setAccountForm({
        name: '',
        broker: 'Demo',
        market: accountForm.market,
        baseCurrency: accountForm.baseCurrency,
      });
      setAccountCreateSuccess(text.createAccountSucceeded);
      await loadAccounts();
      if (!mountedRef.current) return;
    } catch (err) {
      if (!mountedRef.current) return;
      const parsed = getParsedApiError(err);
      setAccountCreateError(parsed.message || text.createAccountFailed);
      setAccountCreateSuccess(null);
    } finally {
      accountCreateInFlightRef.current = false;
      if (mountedRef.current) {
        setAccountCreating(false);
      }
    }
  };

  const handleRefresh = async () => {
    await Promise.all([loadAccounts(), loadSnapshotAndRisk(), loadEvents(), loadBrokers()]);
    if (!mountedRef.current) return;
    setPortfolioSignalsRefreshKey((current) => current + 1);
  };

  const reloadSnapshotAndRiskForScope = useCallback(async (
    requestedViewKey: string,
    requestedRequestId: number,
    requestedAccountId: number | undefined,
    requestedCostMethod: PortfolioCostMethod,
  ): Promise<boolean> => {
    if (!isActiveRefreshContext(requestedViewKey, requestedRequestId)) {
      return false;
    }
    const snapReqId = snapshotRequestRef.current + 1;
    snapshotRequestRef.current = snapReqId;

    setRiskWarning(null);

    try {
      const snapshotData = await portfolioApi.getSnapshot({
        accountId: requestedAccountId,
        costMethod: requestedCostMethod,
        includeRealtime: false,
      });
      if (!isActiveRefreshContext(requestedViewKey, requestedRequestId)) {
        return false;
      }
      if (snapReqId < snapshotCommittedSeqRef.current) {
        return true;
      }
      snapshotCommittedSeqRef.current = snapReqId;
      setSnapshot(snapshotData);
      setError(null);

      try {
        const riskData = await portfolioApi.getRisk({
          accountId: requestedAccountId,
          costMethod: requestedCostMethod,
          includeRealtime: false,
        });
        if (!isActiveRefreshContext(requestedViewKey, requestedRequestId)) {
          return false;
        }
        if (snapReqId < riskCommittedSeqRef.current) {
          return true;
        }
        riskCommittedSeqRef.current = snapReqId;
        setRisk(riskData);
        setRiskWarning(null);
      } catch (riskErr) {
        if (!isActiveRefreshContext(requestedViewKey, requestedRequestId)) {
          return false;
        }
        if (snapReqId < riskCommittedSeqRef.current || snapReqId !== snapshotRequestRef.current) {
          return true;
        }
        riskCommittedSeqRef.current = snapReqId;
        setRisk(null);
        const parsed = getParsedApiError(riskErr);
        setRiskWarning(parsed.message || '风险数据获取失败，已降级为仅展示快照数据。');
      }
      return true;
    } catch (err) {
      if (!isActiveRefreshContext(requestedViewKey, requestedRequestId)) {
        return false;
      }
      if (snapReqId < snapshotCommittedSeqRef.current || snapReqId !== snapshotRequestRef.current) {
        return true;
      }
      snapshotCommittedSeqRef.current = snapReqId;
      riskCommittedSeqRef.current = Math.max(riskCommittedSeqRef.current, snapReqId);
      setSnapshot(null);
      setRisk(null);
      setRiskWarning(null);
      setError(getParsedApiError(err));
      return false;
    }
  }, []);

  const handleRefreshFx = async () => {
    if (!hasAccounts || isLoading || fxRefreshing) {
      return;
    }

    const requestedViewKey = refreshViewKey;
    const requestedAccountId = queryAccountId;
    const requestedCostMethod = costMethod;
    const requestedRequestId = refreshContextRef.current.requestId + 1;
    refreshContextRef.current = {
      viewKey: requestedViewKey,
      requestId: requestedRequestId,
    };

    try {
      setFxRefreshing(true);
      setFxRefreshFeedback(null);
      const result = await portfolioApi.refreshFx({
        accountId: requestedAccountId,
      });
      if (!isActiveRefreshContext(requestedViewKey, requestedRequestId)) {
        return;
      }
      const reloaded = await reloadSnapshotAndRiskForScope(
        requestedViewKey,
        requestedRequestId,
        requestedAccountId,
        requestedCostMethod,
      );
      if (!reloaded || !isActiveRefreshContext(requestedViewKey, requestedRequestId)) {
        return;
      }
      setFxRefreshFeedback(buildFxRefreshFeedback(result));
    } catch (err) {
      if (!isActiveRefreshContext(requestedViewKey, requestedRequestId)) {
        return;
      }
      setError(getParsedApiError(err));
    } finally {
      if (isActiveRefreshContext(requestedViewKey, requestedRequestId)) {
        setFxRefreshing(false);
      }
    }
  };

  const decisionSignalRiskPreviewItems = (risk?.decisionSignalRisk?.items ?? []).slice(0, 3);
  const formatDecisionSignalRiskAction = (signal: Partial<DecisionSignalItem>): string => (
    getDecisionActionLabel(
      signal.action,
      signal.actionLabel,
      null,
      text.alert,
      decisionActionLabels,
    ) ?? text.alert
  );
  const snapshotQualityMessage = snapshot?.dataQuality === 'partial' && snapshot.limitations?.length
    ? snapshot.limitations
      .map((limitation) => formatPortfolioLimitation(limitation, language))
      .join(language === 'en' ? '; ' : '；')
    : null;

  const handleSelectAccount = (rawValue: string) => {
    const next = normalizePortfolioAccountOption(rawValue);
    setPendingDelete(null);
    setPendingAccountDelete(null);
    userModifiedAccountRef.current = true;
    setRestoredAccountFallback(false);
    activeQueryAccountIdRef.current = next === 'all' ? undefined : next;
    setSelectedAccount(next);
    if (next === 'all') {
      persistSelectedAccountPreference('all');
      return;
    }
    const matched = accounts.find((item) => item.id === next);
    const fingerprint = buildPortfolioAccountFingerprint(matched);
    persistSelectedAccountPreference(fingerprint ?? 'all');
  };

  const handleSelectCostMethod = (rawValue: string) => {
    const next = normalizeStoredPortfolioCostMethod(rawValue);
    userModifiedCostMethodRef.current = true;
    setCostMethod(next);
    persistCostMethodPreference(next);
  };

  return (
    <div className="portfolio-page mx-auto min-h-full w-full max-w-7xl space-y-4 px-4 pb-8 pt-4 md:px-6 lg:px-8">
      <PortfolioPageHeader
        accountDeleteLoading={accountDeleteLoading}
        accounts={accounts}
        accountsLoadError={accountsLoadError}
        accountsLoading={accountsLoading}
        canDeleteSelectedAccount={canDeleteSelectedAccount}
        costMethod={costMethod}
        fxRefreshing={fxRefreshing}
        handleRefresh={handleRefresh}
        handleSelectAccount={handleSelectAccount}
        handleSelectCostMethod={handleSelectCostMethod}
        hasAccounts={hasAccounts}
        isLoading={isLoading}
        loadAccounts={loadAccounts}
        openAccountDeleteDialog={openAccountDeleteDialog}
        selectedAccount={selectedAccount}
        setAccountCreateError={setAccountCreateError}
        setAccountCreateSuccess={setAccountCreateSuccess}
        setShowCreateAccount={setShowCreateAccount}
        showCreateAccount={showCreateAccount}
        String={String}
        text={text}
      />

      <PortfolioPageNotices
        error={error}
        positionAnalysisMessage={positionAnalysisMessage}
        postWriteVerificationFailed={postWriteVerificationFailed}
        preferenceSaveFailureKind={preferenceSaveFailureKind}
        restoredAccountFallback={restoredAccountFallback}
        riskWarning={riskWarning}
        setError={setError}
        text={text}
        writeWarning={writeWarning}
      />

      <PortfolioCreateAccountCard
        accountCreateError={accountCreateError}
        accountCreateSuccess={accountCreateSuccess}
        accountCreating={accountCreating}
        accountForm={accountForm}
        handleCreateAccount={handleCreateAccount}
        hasAccounts={hasAccounts}
        setAccountCreateError={setAccountCreateError}
        setAccountCreateSuccess={setAccountCreateSuccess}
        setAccountForm={setAccountForm}
        setShowCreateAccount={setShowCreateAccount}
        showCreateAccount={showCreateAccount}
        text={text}
      />

      {snapshotQualityMessage ? (
        <InlineAlert
          variant="warning"
          title={text.snapshotPartialTitle}
          message={snapshotQualityMessage}
          className="rounded-xl px-3 py-2 text-xs shadow-none"
        />
      ) : null}

      <PortfolioSummaryCards
        fxRefreshFeedback={fxRefreshFeedback}
        fxRefreshing={fxRefreshing}
        handleRefreshFx={handleRefreshFx}
        hasAccounts={hasAccounts}
        isLoading={isLoading}
        riskDashboardText={riskDashboardText}
        snapshot={snapshot}
        text={text}
      />

      <PortfolioRiskDashboard
        currencyExposureRows={currencyExposureRows}
        exposureEmptyLabel={exposureEmptyLabel}
        exposureTotal={exposureTotal}
        marketExposureRows={marketExposureRows}
        portfolioRiskFlags={portfolioRiskFlags}
        positionCount={positionCount}
        riskDashboardText={riskDashboardText}
        snapshot={snapshot}
        text={text}
      />

      <PortfolioPositionsSection
        accountSelectionReady={accountSelectionReady}
        accountsLoading={accountsLoading}
        analyzingPositionKeys={analyzingPositionKeys}
        Boolean={Boolean}
        concentrationMode={concentrationMode}
        concentrationPieData={concentrationPieData}
        concentrationTopWeight={concentrationTopWeight}
        handleAnalyzePosition={handleAnalyzePosition}
        isLoading={isLoading}
        Number={Number}
        portfolioSignalsLoading={portfolioSignalsLoading}
        portfolioSignalsWarning={portfolioSignalsWarning}
        positionCount={positionCount}
        positionRows={positionRows}
        risk={risk}
        riskAvailability={riskAvailability}
        riskDashboardText={riskDashboardText}
        signalByPositionKey={signalByPositionKey}
        snapshot={snapshot}
        t={t}
        text={text}
      />

      {writeBlocked && hasAccounts && !postWriteVerificationFailed ? (
        <InlineAlert
          variant="warning"
          className="rounded-lg px-3 py-2 text-xs shadow-none"
          message={text.writeBlocked}
        />
      ) : null}

      <PortfolioRiskMetricsSection
        costMethod={costMethod}
        decisionSignalRiskPreviewItems={decisionSignalRiskPreviewItems}
        formatDecisionSignalRiskAction={formatDecisionSignalRiskAction}
        risk={risk}
        riskAvailability={riskAvailability}
        riskDashboardText={riskDashboardText}
        snapshot={snapshot}
        text={text}
      />

      <PortfolioManualEntrySection
        cashForm={cashForm}
        cashSubmitting={cashSubmitting}
        corpForm={corpForm}
        corpSubmitting={corpSubmitting}
        handleCashSubmit={handleCashSubmit}
        handleCorporateSubmit={handleCorporateSubmit}
        handleTradeSubmit={handleTradeSubmit}
        tradeForm={tradeForm}
        tradeSubmitting={tradeSubmitting}
        updateCashForm={updateCashForm}
        updateCorpForm={updateCorpForm}
        updateTradeForm={updateTradeForm}
        writableAccount={writableAccount}
        writableAccountId={writableAccountId}
      />

      <PortfolioImportSection
        accountSelectionReady={accountSelectionReady}
        accountsLoading={accountsLoading}
        activeCsvCommitEntry={activeCsvCommitEntry}
        brokerLoadWarning={brokerLoadWarning}
        brokers={brokers}
        cashEvents={cashEvents}
        corporateEvents={corporateEvents}
        csvCommitting={csvCommitting}
        csvDryRun={csvDryRun}
        csvFile={csvFile}
        csvParseResult={csvParseResult}
        csvParsing={csvParsing}
        eventActionType={eventActionType}
        eventDateFrom={eventDateFrom}
        eventDateTo={eventDateTo}
        eventDirection={eventDirection}
        eventLoading={eventLoading}
        eventPage={eventPage}
        eventsError={eventsError}
        eventSide={eventSide}
        eventSymbol={eventSymbol}
        eventType={eventType}
        handleCommitCsv={handleCommitCsv}
        handleParseCsv={handleParseCsv}
        loadEvents={loadEvents}
        Math={Math}
        openDeleteDialog={openDeleteDialog}
        selectedBroker={selectedBroker}
        setCsvDryRun={setCsvDryRun}
        setCsvFile={setCsvFile}
        setEventActionType={setEventActionType}
        setEventDateFrom={setEventDateFrom}
        setEventDateTo={setEventDateTo}
        setEventDirection={setEventDirection}
        setEventPage={setEventPage}
        setEventSide={setEventSide}
        setEventSymbol={setEventSymbol}
        setEventType={setEventType}
        setSelectedBroker={setSelectedBroker}
        text={text}
        totalEventPages={totalEventPages}
        tradeEvents={tradeEvents}
        writableAccountId={writableAccountId}
        writeBlocked={writeBlocked}
      />
      <PortfolioPageDialogs
        accountDeleteLoading={accountDeleteLoading}
        Boolean={Boolean}
        deleteLoading={deleteLoading}
        handleConfirmAccountDelete={handleConfirmAccountDelete}
        handleConfirmDelete={handleConfirmDelete}
        pendingAccountDelete={pendingAccountDelete}
        pendingDelete={pendingDelete}
        setPendingAccountDelete={setPendingAccountDelete}
        setPendingDelete={setPendingDelete}
        text={text}
      />
    </div>
  );
};

export default PortfolioPage;
