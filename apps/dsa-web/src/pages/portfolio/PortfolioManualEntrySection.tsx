import { Card } from '../../components/common';
import type { PortfolioAccountItem, PortfolioCashDirection, PortfolioCorporateActionType, PortfolioSide } from '../../types/portfolio';
import { PORTFOLIO_INPUT_CLASS, PORTFOLIO_SELECT_CLASS } from './portfolioPageUtils';
import type { PortfolioCashForm, PortfolioCorporateForm, PortfolioTradeForm } from './portfolioPageUtils';
import type React from 'react';

export interface PortfolioManualEntrySectionProps {
  cashForm: PortfolioCashForm;
  cashSubmitting: boolean;
  corpForm: PortfolioCorporateForm;
  corpSubmitting: boolean;
  handleCashSubmit: (e: React.FormEvent) => Promise<void>;
  handleCorporateSubmit: (e: React.FormEvent) => Promise<void>;
  handleTradeSubmit: (e: React.FormEvent) => Promise<void>;
  tradeForm: PortfolioTradeForm;
  tradeSubmitting: boolean;
  updateCashForm: (updater: (prev: PortfolioCashForm) => PortfolioCashForm) => void;
  updateCorpForm: (updater: (prev: PortfolioCorporateForm) => PortfolioCorporateForm) => void;
  updateTradeForm: (updater: (prev: PortfolioTradeForm) => PortfolioTradeForm) => void;
  writableAccount: PortfolioAccountItem | undefined;
  writableAccountId: number | undefined;
}

export const PortfolioManualEntrySection: React.FC<PortfolioManualEntrySectionProps> = ({
  cashForm,
  cashSubmitting,
  corpForm,
  corpSubmitting,
  handleCashSubmit,
  handleCorporateSubmit,
  handleTradeSubmit,
  tradeForm,
  tradeSubmitting,
  updateCashForm,
  updateCorpForm,
  updateTradeForm,
  writableAccount,
  writableAccountId,
}) => (
  <section className="grid grid-cols-1 xl:grid-cols-3 gap-3">
    <Card padding="md">
      <h3 className="text-sm font-semibold text-foreground mb-3">手工录入：交易</h3>
      <form className="space-y-2" onSubmit={handleTradeSubmit}>
        <input className={PORTFOLIO_INPUT_CLASS} placeholder="股票代码（例如 600519）" value={tradeForm.symbol}
          onChange={(e) => updateTradeForm((prev) => ({ ...prev, symbol: e.target.value }))} required />
        <div className="grid grid-cols-2 gap-2">
          <input className={PORTFOLIO_INPUT_CLASS} type="date" aria-label="交易日期" value={tradeForm.tradeDate}
            onChange={(e) => updateTradeForm((prev) => ({ ...prev, tradeDate: e.target.value }))} required />
          <select className={PORTFOLIO_SELECT_CLASS} aria-label="买卖方向" value={tradeForm.side}
            onChange={(e) => updateTradeForm((prev) => ({ ...prev, side: e.target.value as PortfolioSide }))}>
            <option value="buy">买入</option>
            <option value="sell">卖出</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input className={PORTFOLIO_INPUT_CLASS} type="number" min="0" step="0.0001" placeholder="数量（必填）" value={tradeForm.quantity}
            onChange={(e) => updateTradeForm((prev) => ({ ...prev, quantity: e.target.value }))} required />
          <input className={PORTFOLIO_INPUT_CLASS} type="number" min="0" step="0.0001" placeholder="成交价（必填）" value={tradeForm.price}
            onChange={(e) => updateTradeForm((prev) => ({ ...prev, price: e.target.value }))} required />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input className={PORTFOLIO_INPUT_CLASS} type="number" min="0" step="0.0001" placeholder="手续费（可选）" value={tradeForm.fee}
            onChange={(e) => updateTradeForm((prev) => ({ ...prev, fee: e.target.value }))} />
          <input className={PORTFOLIO_INPUT_CLASS} type="number" min="0" step="0.0001" placeholder="税费（可选）" value={tradeForm.tax}
            onChange={(e) => updateTradeForm((prev) => ({ ...prev, tax: e.target.value }))} />
        </div>
        <p className="text-xs text-secondary">手续费和税费可留空，系统将按 0 处理。</p>
        <button type="submit" className="btn-secondary w-full" disabled={!writableAccountId || tradeSubmitting}>提交交易</button>
      </form>
    </Card>

    <Card padding="md">
      <h3 className="text-sm font-semibold text-foreground mb-3">手工录入：资金流水</h3>
      <form className="space-y-2" onSubmit={handleCashSubmit}>
        <div className="grid grid-cols-2 gap-2">
          <input className={PORTFOLIO_INPUT_CLASS} type="date" aria-label="资金流水日期" value={cashForm.eventDate}
            onChange={(e) => updateCashForm((prev) => ({ ...prev, eventDate: e.target.value }))} required />
          <select className={PORTFOLIO_SELECT_CLASS} aria-label="资金方向" value={cashForm.direction}
            onChange={(e) => updateCashForm((prev) => ({ ...prev, direction: e.target.value as PortfolioCashDirection }))}>
            <option value="in">流入</option>
            <option value="out">流出</option>
          </select>
        </div>
        <input className={PORTFOLIO_INPUT_CLASS} type="number" min="0" step="0.0001" placeholder="金额"
          value={cashForm.amount} onChange={(e) => updateCashForm((prev) => ({ ...prev, amount: e.target.value }))} required />
        <input className={PORTFOLIO_INPUT_CLASS} placeholder={`币种（可选，默认 ${writableAccount?.baseCurrency || '账户基准币'}）`} value={cashForm.currency}
          onChange={(e) => updateCashForm((prev) => ({ ...prev, currency: e.target.value }))} />
        <button type="submit" className="btn-secondary w-full" disabled={!writableAccountId || cashSubmitting}>提交资金流水</button>
      </form>
    </Card>

    <Card padding="md">
      <h3 className="text-sm font-semibold text-foreground mb-3">手工录入：公司行为</h3>
      <form className="space-y-2" onSubmit={handleCorporateSubmit}>
        <input className={PORTFOLIO_INPUT_CLASS} placeholder="股票代码" value={corpForm.symbol}
          onChange={(e) => updateCorpForm((prev) => ({ ...prev, symbol: e.target.value }))} required />
        <div className="grid grid-cols-2 gap-2">
          <input className={PORTFOLIO_INPUT_CLASS} type="date" aria-label="公司行为生效日期" value={corpForm.effectiveDate}
            onChange={(e) => updateCorpForm((prev) => ({ ...prev, effectiveDate: e.target.value }))} required />
          <select className={PORTFOLIO_SELECT_CLASS} aria-label="公司行为类型" value={corpForm.actionType}
            onChange={(e) => updateCorpForm((prev) => ({ ...prev, actionType: e.target.value as PortfolioCorporateActionType }))}>
            <option value="cash_dividend">现金分红</option>
            <option value="split_adjustment">拆并股调整</option>
          </select>
        </div>
        {corpForm.actionType === 'cash_dividend' ? (
          <input className={PORTFOLIO_INPUT_CLASS} type="number" min="0" step="0.000001" placeholder="每股分红"
            value={corpForm.cashDividendPerShare}
            onChange={(e) => updateCorpForm((prev) => ({ ...prev, cashDividendPerShare: e.target.value, splitRatio: '' }))} required />
        ) : (
          <input className={PORTFOLIO_INPUT_CLASS} type="number" min="0" step="0.000001" placeholder="拆并股比例"
            value={corpForm.splitRatio}
            onChange={(e) => updateCorpForm((prev) => ({ ...prev, splitRatio: e.target.value, cashDividendPerShare: '' }))} required />
        )}
        <button type="submit" className="btn-secondary w-full" disabled={!writableAccountId || corpSubmitting}>提交企业行为</button>
      </form>
    </Card>
  </section>
);
