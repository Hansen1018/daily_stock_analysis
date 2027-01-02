/* eslint-disable react-refresh/only-export-components -- shared helper module is co-located with its rendering components */
import { useUiLanguage } from '../../contexts/UiLanguageContext';
import type { UiTextKey, UiTextParams } from '../../i18n/uiText';
import { getSentimentColor } from '../../types/analysis';
import type { StockBarItem, TaskInfo } from '../../types/analysis';
import { buildDecisionActionLabelMap, getDecisionActionLabel } from '../../utils/decisionAction';
import { formatDateTime } from '../../utils/format';
import { areAssetAwareCodesEquivalent, toAssetAwareCodeKey } from '../../utils/stockCode';
import type { AssetAwareAssetType } from '../../utils/stockCode';
import { truncateStockName } from '../../utils/stockName';
import { Badge, Button, StatusDot } from '../common';
import { CheckCircle2, CircleAlert, Clock3, Loader2, Trash2 } from 'lucide-react';
import type React from 'react';
import { useId } from 'react';



export type HomeWorkspaceTab = 'watchlist' | 'today' | 'history';


export type WatchlistAnalyzeMode = 'all' | 'pending';



export interface HomeWatchlistRow {
  code: string;
  assetType?: AssetAwareAssetType;
  /**
   * Asset-aware identity key already resolved by HomePage from the stock index
   * registry (canonical for registered indices, e.g. `sh000016` for a raw
   * watchlist string `000016.SH`). Row-selection compares against this key
   * FIRST instead of re-parsing the raw alias, so a canonical selected report
   * always selects its own alias-form row and never a same-code stock row.
   */
  identityKey?: string;
  latestItem?: StockBarItem;
  analyzedToday: boolean;
  isTodayStatusLoading?: boolean;
  isTodayStatusUnknown?: boolean;
  activeTask?: TaskInfo;
}



export interface BatchStatus {
  variant: 'success' | 'warning' | 'danger';
  message: string;
}



export type WatchlistSignalTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';



export interface WatchlistSignal {
  label: string;
  value: string;
  tone: WatchlistSignalTone;
  pulse?: boolean;
}



export interface WatchlistRowSignals {
  change: WatchlistSignal;
  state: WatchlistSignal;
  nextAction: WatchlistSignal;
}



export function buildSignalDescription(
  signals: WatchlistSignal[],
  t: (key: UiTextKey, params?: UiTextParams) => string,
) {
  return signals
    .map((signal) => t('watchlist.signalSummaryItem', { label: signal.label, value: signal.value }))
    .join(t('watchlist.signalSummarySeparator'));
}



export interface HomeStockWorkspaceProps {
  activeTab: HomeWorkspaceTab;
  onTabChange: (tab: HomeWorkspaceTab) => void;
  watchlistRows: HomeWatchlistRow[];
  watchlistLoading: boolean;
  watchlistActioning: boolean;
  watchlistMessage: string | null;
  onAddToWatchlist: (code: string) => Promise<void>;
  onRemoveFromWatchlist: (code: string) => Promise<void>;
  onRefreshWatchlist: () => Promise<void>;
  onAnalyzeWatchlist: (mode: WatchlistAnalyzeMode) => Promise<void>;
  isBatchAnalyzing: boolean;
  batchStatus: BatchStatus | null;
  todayItems: StockBarItem[];
  isLoadingTodayItems: boolean;
  todayLoadError: boolean;
  watchlistAnalyzedTodayCount: number;
  selectedStockCode?: string;
  selectedAssetType?: AssetAwareAssetType | null;
  selectedRecordId?: number;
  onHistoryItemClick: (recordId: number) => void;
  /** issue #1661 OR-COR-278fd558：日期状态寄存在 HomePage，抽屉卸载重开不回跳今天 */
  dailyHistoryDate?: string;
  onDailyHistoryDateChange?: (dateKey: string) => void;
  /** issue #1661 OR-COR-278fd558：各日期滚动位置同样寄存在 HomePage，抽屉重开回到原位置 */
  dailyHistoryScrollMemory?: { current: Record<string, number> };
  /** issue #1661 OR-COM-91cc3feb：最近一份大盘复盘入口（替代旧 MARKET 历史行） */
  marketReviewEntry?: { id: number; name: string; createdAt?: string } | null;
  className?: string;
}



export function getTaskStatusLabel(task: TaskInfo | undefined, t: (key: UiTextKey, params?: UiTextParams) => string) {
  if (!task) return '';
  if (task.status === 'processing') return t('taskPanel.processing');
  if (task.status === 'pending') return t('taskPanel.pending');
  if (task.status === 'cancel_requested') return t('taskPanel.cancelRequested');
  return task.status;
}



export function buildWatchlistRowSignals({
  row,
  canOpenDetail,
  isLatestDetailLoading,
  isLatestDetailUnavailable,
  taskLabel,
  t,
}: {
  row: HomeWatchlistRow;
  canOpenDetail: boolean;
  isLatestDetailLoading: boolean;
  isLatestDetailUnavailable: boolean;
  taskLabel: string;
  t: (key: UiTextKey, params?: UiTextParams) => string;
}): WatchlistRowSignals {
  let change: Omit<WatchlistSignal, 'label'>;
  let state: Omit<WatchlistSignal, 'label'>;
  let nextAction: Omit<WatchlistSignal, 'label'>;

  if (isLatestDetailLoading) {
    change = { value: t('watchlist.changeLoading'), tone: 'info', pulse: true };
    state = { value: t('watchlist.stateLoading'), tone: 'info', pulse: true };
    nextAction = { value: t('watchlist.nextWaitStatus'), tone: 'info', pulse: true };
  } else if (isLatestDetailUnavailable) {
    change = { value: t('watchlist.changeUnknown'), tone: 'warning' };
    state = { value: t('watchlist.stateUnknown'), tone: 'warning' };
    nextAction = { value: t('watchlist.nextRefresh'), tone: 'warning' };
  } else {
    if (row.analyzedToday) {
      change = { value: t('watchlist.changeAnalyzedToday'), tone: 'success' };
      state = { value: t('watchlist.stateAnalyzed'), tone: 'success' };
      nextAction = {
        value: canOpenDetail ? t('watchlist.nextOpenLatest') : t('watchlist.nextRefresh'),
        tone: canOpenDetail ? 'success' : 'warning',
      };
    } else if (row.latestItem) {
      change = { value: t('watchlist.changeHasLatest'), tone: 'info' };
      state = { value: t('watchlist.statePending'), tone: 'warning' };
      nextAction = { value: t('watchlist.nextAnalyze'), tone: 'warning' };
    } else {
      change = { value: t('watchlist.changeNoReport'), tone: 'neutral' };
      state = { value: t('watchlist.statePending'), tone: 'warning' };
      nextAction = { value: t('watchlist.nextAnalyze'), tone: 'warning' };
    }
  }

  if (row.activeTask) {
    state = {
      value: t('watchlist.stateTask', { status: taskLabel }),
      tone: row.activeTask.status === 'processing' ? 'info' : 'neutral',
      pulse: row.activeTask.status === 'processing',
    };
    nextAction = {
      value: t('watchlist.nextWaitTask'),
      tone: row.activeTask.status === 'processing' ? 'info' : 'neutral',
      pulse: row.activeTask.status === 'processing',
    };
  }

  return {
    change: { label: t('watchlist.change'), ...change },
    state: { label: t('watchlist.state'), ...state },
    nextAction: { label: t('watchlist.nextAction'), ...nextAction },
  };
}



export function rowHasSelectedIdentity(
  row: HomeWatchlistRow,
  selectedStockCode: string | null | undefined,
  selectedAssetType: AssetAwareAssetType | null | undefined,
): boolean {
  // The registry-derived canonical identity (HomePage) wins: an alias-form raw
  // watchlist code (e.g. `000016.SH`) whose identityKey is `sh000016` must
  // match the canonical selected report without re-parsing the raw alias, and
  // must never fold with the bare `000016` stock row.
  if (row.identityKey) {
    return toAssetAwareCodeKey(selectedStockCode, selectedAssetType) === row.identityKey;
  }
  return areAssetAwareCodesEquivalent(selectedStockCode, selectedAssetType, row.code, row.assetType);
}



export const ScoreBadge: React.FC<{ item?: StockBarItem }> = ({ item }) => {
  const { t } = useUiLanguage();
  const score = typeof item?.sentimentScore === 'number' ? item.sentimentScore : null;
  const color = score !== null ? getSentimentColor(score) : null;
  if (score === null || !color) {
    return <span className="text-[11px] text-muted-text">{t('common.noData')}</span>;
  }

  const actionLabels = buildDecisionActionLabelMap(t);
  const operationLabel = getDecisionActionLabel(
    item?.action,
    item?.actionLabel,
    item?.operationAdvice,
    t('history.sentiment'),
    actionLabels,
  );

  return (
    <Badge
      variant="default"
      size="sm"
      className="shrink-0 shadow-none text-[11px] font-semibold leading-none"
      style={{
        color,
        borderColor: `${color}30`,
        backgroundColor: `${color}10`,
      }}
    >
      {operationLabel} {score}
    </Badge>
  );
};



export const WatchlistSignalCell: React.FC<{ signal: WatchlistSignal }> = ({ signal }) => (
  <span className="min-w-0 rounded-lg border border-subtle bg-base/35 px-2 py-1.5">
    <span className="block text-[10px] font-medium text-muted-text">
      {signal.label}
    </span>
    <span className="mt-1 flex min-w-0 items-start gap-1.5 text-[11px] font-medium text-secondary-text">
      <StatusDot tone={signal.tone} pulse={signal.pulse} className="h-1.5 w-1.5" />
      <span className="min-w-0 whitespace-normal break-words leading-snug">{signal.value}</span>
    </span>
  </span>
);



export const WatchlistRowItem: React.FC<{
  row: HomeWatchlistRow;
  onRemove: (code: string) => Promise<void>;
  onOpenDetail: (row: HomeWatchlistRow) => void;
  disabled: boolean;
  selected: boolean;
}> = ({ row, onRemove, onOpenDetail, disabled, selected }) => {
  const { t } = useUiLanguage();
  const signalDescriptionId = useId();
  const taskLabel = getTaskStatusLabel(row.activeTask, t);
  const isLatestDetailLoading = Boolean(row.isTodayStatusLoading);
  const isLatestDetailUnavailable = !isLatestDetailLoading && Boolean(row.isTodayStatusUnknown);
  const item = isLatestDetailLoading || isLatestDetailUnavailable ? undefined : row.latestItem;
  const stockName = row.latestItem?.stockName || row.code;
  const canOpenDetail = typeof item?.id === 'number';
  const signals = buildWatchlistRowSignals({
    row,
    canOpenDetail,
    isLatestDetailLoading,
    isLatestDetailUnavailable,
    taskLabel,
    t,
  });
  const signalDescription = buildSignalDescription([signals.change, signals.state, signals.nextAction], t);

  const handleOpenDetail = () => {
    onOpenDetail(row);
  };

  return (
    <div
      className={`home-subpanel group grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-2 px-3 py-2.5 text-left transition-colors ${
        selected
          ? 'border-primary/35 bg-primary/10'
          : 'hover:border-subtle-hover hover:bg-base/65'
      }`}
      data-testid={`watchlist-row-${row.code}`}
    >
      <button
        type="button"
        aria-pressed={selected}
        aria-label={canOpenDetail
          ? t('watchlist.openLatestDetailAria', { code: row.code })
          : isLatestDetailLoading
            ? t('watchlist.latestDetailLoadingAria', { code: row.code })
            : isLatestDetailUnavailable
              ? t('watchlist.latestDetailUnavailableAria', { code: row.code })
            : t('watchlist.noLatestDetailAria', { code: row.code })}
        aria-describedby={signalDescriptionId}
        className="grid min-w-0 cursor-pointer gap-2 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan/30"
        onClick={handleOpenDetail}
      >
        <span id={signalDescriptionId} className="sr-only">
          {signalDescription}
        </span>
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate text-sm font-semibold text-foreground">
              {truncateStockName(stockName)}
            </span>
            {row.isTodayStatusLoading ? (
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-muted-text" aria-label={t('watchlist.todayStatusLoading')} />
            ) : row.isTodayStatusUnknown ? (
              <CircleAlert className="h-3.5 w-3.5 shrink-0 text-warning" aria-label={t('watchlist.todayStatusUnavailable')} />
            ) : row.analyzedToday ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" aria-label={t('watchlist.analyzedToday')} />
            ) : (
              <Clock3 className="h-3.5 w-3.5 shrink-0 text-muted-text" aria-label={t('watchlist.notAnalyzedToday')} />
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] text-secondary-text">{row.code}</span>
            {item?.lastAnalysisTime ? (
              <>
                <span className="h-1 w-1 rounded-full bg-subtle-hover" />
                <span className="text-[11px] text-muted-text">{formatDateTime(item.lastAnalysisTime)}</span>
              </>
            ) : null}
          </div>
          <div className="flex min-w-0 items-center justify-between gap-2 text-[11px]">
            <span className={`truncate ${canOpenDetail ? 'text-primary' : isLatestDetailLoading ? 'text-muted-text' : 'text-warning'}`}>
              {canOpenDetail
                ? t('common.details')
                : isLatestDetailLoading
                  ? t('watchlist.latestDetailLoadingCta')
                  : isLatestDetailUnavailable
                    ? t('watchlist.latestDetailUnavailableCta')
                  : t('watchlist.noLatestDetailCta')}
            </span>
          </div>
          <div className="mt-2 grid min-w-0 grid-cols-1 gap-1.5">
            <WatchlistSignalCell signal={signals.change} />
            <WatchlistSignalCell signal={signals.state} />
            <WatchlistSignalCell signal={signals.nextAction} />
          </div>
          {row.activeTask ? (
            <div className="flex min-w-0 items-center gap-2 text-[11px] text-muted-text">
              <StatusDot
                tone={row.activeTask.status === 'processing' ? 'info' : 'neutral'}
                pulse={row.activeTask.status === 'processing'}
                className="h-1.5 w-1.5"
              />
              <span className="truncate">{t('watchlist.taskRunning', { status: taskLabel })}</span>
            </div>
          ) : null}
        </div>
      </button>
      <div className="flex shrink-0 items-start gap-1.5">
        <ScoreBadge item={item} />
        <Button
          type="button"
          variant="ghost"
          size="xsm"
          className="h-7 w-7 px-0"
          disabled={disabled}
          aria-label={t('watchlist.removeAria', { code: row.code })}
          onClick={() => void onRemove(row.code)}
        >
          <Trash2 className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
};



export const TodayItem: React.FC<{ item: StockBarItem; onClick: (recordId: number) => void }> = ({ item, onClick }) => {
  const stockName = item.stockName || item.stockCode;

  return (
    <button
      type="button"
      className="home-subpanel grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-2.5 text-left"
      onClick={() => onClick(item.id)}
    >
      <div className="min-w-0">
        <span className="block truncate text-sm font-semibold text-foreground">
          {truncateStockName(stockName)}
        </span>
        <span className="mt-1 block truncate font-mono text-[11px] text-secondary-text">
          {item.stockCode}
        </span>
      </div>
      <ScoreBadge item={item} />
    </button>
  );
};
