import type { ParsedApiError } from '../../api/error';
import { Card, EmptyState, InlineAlert } from '../../components/common';
import type { PortfolioCashDirection, PortfolioCashLedgerListItem, PortfolioCorporateActionListItem, PortfolioCorporateActionType, PortfolioImportBrokerItem, PortfolioImportParseResponse, PortfolioSide, PortfolioTradeListItem } from '../../types/portfolio';
import { formatBrokerLabel, formatCashDirectionLabel, formatCorporateActionLabel, formatSideLabel, getCsvCommitVariant, getCsvParseVariant } from '../../utils/portfolioFormat';
import { PORTFOLIO_FILE_PICKER_CLASS, PORTFOLIO_INPUT_CLASS, PORTFOLIO_SELECT_CLASS } from './portfolioPageUtils';
import type { CsvCommitResultEntry, EventType, PendingDelete, PortfolioPageText } from './portfolioPageUtils';
import type React from 'react';

export interface PortfolioImportSectionProps {
  accountSelectionReady: boolean;
  accountsLoading: boolean;
  activeCsvCommitEntry: CsvCommitResultEntry | null;
  brokerLoadWarning: string | null;
  brokers: PortfolioImportBrokerItem[];
  cashEvents: PortfolioCashLedgerListItem[];
  corporateEvents: PortfolioCorporateActionListItem[];
  csvCommitting: boolean;
  csvDryRun: boolean;
  csvFile: File | null;
  csvParseResult: PortfolioImportParseResponse | null;
  csvParsing: boolean;
  eventActionType: "" | PortfolioCorporateActionType;
  eventDateFrom: string;
  eventDateTo: string;
  eventDirection: "" | PortfolioCashDirection;
  eventLoading: boolean;
  eventPage: number;
  eventsError: ParsedApiError | null;
  eventSide: "" | PortfolioSide;
  eventSymbol: string;
  eventType: EventType;
  handleCommitCsv: () => Promise<void>;
  handleParseCsv: () => Promise<void>;
  loadEvents: () => Promise<void>;
  Math: Math;
  openDeleteDialog: (item: PendingDelete) => void;
  selectedBroker: string;
  setCsvDryRun: React.Dispatch<React.SetStateAction<boolean>>;
  setCsvFile: React.Dispatch<React.SetStateAction<File | null>>;
  setEventActionType: React.Dispatch<React.SetStateAction<"" | PortfolioCorporateActionType>>;
  setEventDateFrom: React.Dispatch<React.SetStateAction<string>>;
  setEventDateTo: React.Dispatch<React.SetStateAction<string>>;
  setEventDirection: React.Dispatch<React.SetStateAction<"" | PortfolioCashDirection>>;
  setEventPage: React.Dispatch<React.SetStateAction<number>>;
  setEventSide: React.Dispatch<React.SetStateAction<"" | PortfolioSide>>;
  setEventSymbol: React.Dispatch<React.SetStateAction<string>>;
  setEventType: React.Dispatch<React.SetStateAction<EventType>>;
  setSelectedBroker: React.Dispatch<React.SetStateAction<string>>;
  text: PortfolioPageText;
  totalEventPages: number;
  tradeEvents: PortfolioTradeListItem[];
  writableAccountId: number | undefined;
  writeBlocked: boolean;
}

export const PortfolioImportSection: React.FC<PortfolioImportSectionProps> = ({
  accountSelectionReady,
  accountsLoading,
  activeCsvCommitEntry,
  brokerLoadWarning,
  brokers,
  cashEvents,
  corporateEvents,
  csvCommitting,
  csvDryRun,
  csvFile,
  csvParseResult,
  csvParsing,
  eventActionType,
  eventDateFrom,
  eventDateTo,
  eventDirection,
  eventLoading,
  eventPage,
  eventsError,
  eventSide,
  eventSymbol,
  eventType,
  handleCommitCsv,
  handleParseCsv,
  loadEvents,
  Math,
  openDeleteDialog,
  selectedBroker,
  setCsvDryRun,
  setCsvFile,
  setEventActionType,
  setEventDateFrom,
  setEventDateTo,
  setEventDirection,
  setEventPage,
  setEventSide,
  setEventSymbol,
  setEventType,
  setSelectedBroker,
  text,
  totalEventPages,
  tradeEvents,
  writableAccountId,
  writeBlocked,
}) => (
  <section className="grid grid-cols-1 xl:grid-cols-2 gap-3">
    <Card padding="md">
      <h3 className="text-sm font-semibold text-foreground mb-3">券商 CSV 导入</h3>
      <div className="space-y-2">
        {brokerLoadWarning ? (
          <InlineAlert
            variant="warning"
            className="rounded-lg px-2 py-1 text-xs shadow-none"
            message={brokerLoadWarning}
          />
        ) : null}
        <div className="grid grid-cols-2 gap-2">
          <select className={PORTFOLIO_SELECT_CLASS} aria-label="券商" value={selectedBroker} onChange={(e) => setSelectedBroker(e.target.value)}>
            {brokers.length > 0 ? (
              brokers.map((item) => <option key={item.broker} value={item.broker}>{formatBrokerLabel(item.broker, item.displayName)}</option>)
            ) : (
              <option value="huatai">huatai（华泰）</option>
            )}
          </select>
          <label className={PORTFOLIO_FILE_PICKER_CLASS}>
            选择 CSV
            <input type="file" accept=".csv" className="hidden"
              onChange={(e) => setCsvFile(e.target.files && e.target.files[0] ? e.target.files[0] : null)} />
          </label>
        </div>
        <div className="flex items-center gap-2 text-xs text-secondary">
          <input id="csv-dry-run" type="checkbox" checked={csvDryRun} onChange={(e) => setCsvDryRun(e.target.checked)} />
          <label htmlFor="csv-dry-run">仅预演（不写入）</label>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn-secondary flex-1" disabled={!csvFile || csvParsing} onClick={() => void handleParseCsv()}>
            {csvParsing ? '解析中...' : '解析文件'}
          </button>
          <button type="button" className="btn-secondary flex-1"
            disabled={!csvFile || !writableAccountId || csvCommitting} onClick={() => void handleCommitCsv()}>
            {csvCommitting ? '提交中...' : '提交导入'}
          </button>
        </div>
        {csvParseResult ? (
          <InlineAlert
            variant={getCsvParseVariant(csvParseResult)}
            title="CSV 解析结果"
            message={`有效 ${csvParseResult.recordCount} 条，跳过 ${csvParseResult.skippedCount} 条，错误 ${csvParseResult.errorCount} 条。`}
            className="rounded-lg px-3 py-2 text-xs shadow-none"
          />
        ) : null}
        {activeCsvCommitEntry ? (
          <InlineAlert
            variant={getCsvCommitVariant(activeCsvCommitEntry.result, activeCsvCommitEntry.dryRun)}
            title={activeCsvCommitEntry.dryRun ? 'CSV 预演结果' : 'CSV 提交结果'}
            message={`${activeCsvCommitEntry.dryRun ? '预演检查' : '实际写入'}：写入 ${activeCsvCommitEntry.result.insertedCount} 条，重复 ${activeCsvCommitEntry.result.duplicateCount} 条，失败 ${activeCsvCommitEntry.result.failedCount} 条。`}
            className="rounded-lg px-3 py-2 text-xs shadow-none"
          />
        ) : null}
      </div>
    </Card>

    <Card padding="md">
      <h3 className="text-sm font-semibold text-foreground mb-3">事件记录</h3>
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <select className={PORTFOLIO_SELECT_CLASS} aria-label="事件类型" value={eventType} onChange={(e) => setEventType(e.target.value as EventType)}>
            <option value="trade">交易流水</option>
            <option value="cash">资金流水</option>
            <option value="corporate">公司行为</option>
          </select>
          <button
            type="button"
            className="btn-secondary text-sm"
            onClick={() => void loadEvents()}
            disabled={eventLoading || !accountSelectionReady}
          >
            {eventLoading || (!accountSelectionReady && accountsLoading) ? '加载中...' : '刷新流水'}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input className={PORTFOLIO_INPUT_CLASS} type="date" aria-label="事件记录开始日期" value={eventDateFrom} onChange={(e) => setEventDateFrom(e.target.value)} />
          <input className={PORTFOLIO_INPUT_CLASS} type="date" aria-label="事件记录结束日期" value={eventDateTo} onChange={(e) => setEventDateTo(e.target.value)} />
        </div>
        {(eventType === 'trade' || eventType === 'corporate') ? (
          <input className={PORTFOLIO_INPUT_CLASS} placeholder="按股票代码筛选" value={eventSymbol}
            onChange={(e) => setEventSymbol(e.target.value)} />
        ) : null}
        {eventType === 'trade' ? (
          <select className={PORTFOLIO_SELECT_CLASS} aria-label="买卖方向筛选" value={eventSide} onChange={(e) => setEventSide(e.target.value as '' | PortfolioSide)}>
            <option value="">全部买卖方向</option>
            <option value="buy">买入</option>
            <option value="sell">卖出</option>
          </select>
        ) : null}
        {eventType === 'cash' ? (
          <select className={PORTFOLIO_SELECT_CLASS} aria-label="资金方向筛选" value={eventDirection}
            onChange={(e) => setEventDirection(e.target.value as '' | PortfolioCashDirection)}>
            <option value="">全部资金方向</option>
            <option value="in">流入</option>
            <option value="out">流出</option>
          </select>
        ) : null}
        {eventType === 'corporate' ? (
          <select className={PORTFOLIO_SELECT_CLASS} aria-label="公司行为筛选" value={eventActionType}
            onChange={(e) => setEventActionType(e.target.value as '' | PortfolioCorporateActionType)}>
            <option value="">全部公司行为</option>
            <option value="cash_dividend">现金分红</option>
            <option value="split_adjustment">拆并股调整</option>
          </select>
        ) : null}
        <div className="text-[11px] text-secondary">
          {writeBlocked ? '删除修正仅在单账户视图可用。请先选择具体账户后再删除错误流水。' : '如有错误流水，可直接删除后重新录入。'}
        </div>
        <div className="max-h-64 overflow-auto rounded-lg border border-white/10 p-2">
          {!accountSelectionReady ? (
            accountsLoading ? (
              <EmptyState
                title={text.ledgerAwaitingAccountsTitle}
                description={text.ledgerAwaitingAccountsDescription}
                className="border-none bg-transparent px-3 py-6 shadow-none"
              />
            ) : (
              <InlineAlert
                variant="warning"
                title={text.ledgerAccountsFailedTitle}
                message={text.ledgerAccountsFailedMessage}
                className="rounded-lg px-3 py-2 text-xs shadow-none"
              />
            )
          ) : eventsError ? (
            <InlineAlert
              variant="danger"
              title="流水加载失败"
              message={eventsError.message || '无法加载事件流水，请刷新重试。'}
              className="rounded-lg px-3 py-2 text-xs shadow-none"
            />
          ) : (
            <>
              {eventType === 'trade' && tradeEvents.map((item) => (
                <div key={`t-${item.id}`} className="flex items-start justify-between gap-3 border-b border-white/5 py-2 text-xs text-secondary">
                  <div className="min-w-0">
                    {item.tradeDate} {formatSideLabel(item.side)} {item.symbol} 数量={item.quantity} 价格={item.price}
                  </div>
                  {!writeBlocked ? (
                    <button
                      type="button"
                      className="btn-secondary shrink-0 !px-3 !py-1 !text-[11px]"
                      onClick={() => openDeleteDialog({
                        eventType: 'trade',
                        id: item.id,
                        message: `确认删除 ${item.tradeDate} 的${formatSideLabel(item.side)}流水 ${item.symbol}（数量 ${item.quantity}，价格 ${item.price}）吗？`,
                      })}
                    >
                      删除
                    </button>
                  ) : null}
                </div>
              ))}
              {eventType === 'cash' && cashEvents.map((item) => (
                <div key={`c-${item.id}`} className="flex items-start justify-between gap-3 border-b border-white/5 py-2 text-xs text-secondary">
                  <div className="min-w-0">
                    {item.eventDate} {formatCashDirectionLabel(item.direction)} {item.amount} {item.currency}
                  </div>
                  {!writeBlocked ? (
                    <button
                      type="button"
                      className="btn-secondary shrink-0 !px-3 !py-1 !text-[11px]"
                      onClick={() => openDeleteDialog({
                        eventType: 'cash',
                        id: item.id,
                        message: `确认删除 ${item.eventDate} 的资金流水（${formatCashDirectionLabel(item.direction)} ${item.amount} ${item.currency}）吗？`,
                      })}
                    >
                      删除
                    </button>
                  ) : null}
                </div>
              ))}
              {eventType === 'corporate' && corporateEvents.map((item) => (
                <div key={`ca-${item.id}`} className="flex items-start justify-between gap-3 border-b border-white/5 py-2 text-xs text-secondary">
                  <div className="min-w-0">
                    {item.effectiveDate} {formatCorporateActionLabel(item.actionType)} {item.symbol}
                  </div>
                  {!writeBlocked ? (
                    <button
                      type="button"
                      className="btn-secondary shrink-0 !px-3 !py-1 !text-[11px]"
                      onClick={() => openDeleteDialog({
                        eventType: 'corporate',
                        id: item.id,
                        message: `确认删除 ${item.effectiveDate} 的公司行为 ${formatCorporateActionLabel(item.actionType)}（${item.symbol}）吗？`,
                      })}
                    >
                      删除
                    </button>
                  ) : null}
                </div>
              ))}
              {!eventLoading
                && ((eventType === 'trade' && tradeEvents.length === 0)
                  || (eventType === 'cash' && cashEvents.length === 0)
                  || (eventType === 'corporate' && corporateEvents.length === 0)) ? (
                    <EmptyState
                      title="暂无流水"
                      description="调整筛选条件或先录入一笔交易、资金流水或公司行为。"
                      className="border-none bg-transparent px-3 py-6 shadow-none"
                    />
                  ) : null}
            </>
          )}
        </div>
        <div className="flex items-center justify-between text-xs text-secondary">
          <span>第 {eventPage} / {totalEventPages} 页</span>
          <div className="flex gap-2">
            <button type="button" className="btn-secondary text-xs px-3 py-1" disabled={eventPage <= 1}
              onClick={() => setEventPage((prev) => Math.max(1, prev - 1))}>
              上一页
            </button>
            <button type="button" className="btn-secondary text-xs px-3 py-1" disabled={eventPage >= totalEventPages}
              onClick={() => setEventPage((prev) => Math.min(totalEventPages, prev + 1))}>
              下一页
            </button>
          </div>
        </div>
      </div>
    </Card>
  </section>
);
