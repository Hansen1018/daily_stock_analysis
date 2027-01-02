import type { ParsedApiError } from '../../api/error';
import { InlineAlert } from '../../components/common';
import type { PortfolioAccountItem, PortfolioCostMethod } from '../../types/portfolio';
import type { PortfolioAccountSelection } from '../../utils/portfolioPreferences';
import { PORTFOLIO_SELECT_CLASS } from './portfolioPageUtils';
import type { PortfolioPageText } from './portfolioPageUtils';
import type React from 'react';

export interface PortfolioPageHeaderProps {
  accountDeleteLoading: boolean;
  accounts: PortfolioAccountItem[];
  accountsLoadError: ParsedApiError | null;
  accountsLoading: boolean;
  canDeleteSelectedAccount: boolean;
  costMethod: PortfolioCostMethod;
  fxRefreshing: boolean;
  handleRefresh: () => Promise<void>;
  handleSelectAccount: (rawValue: string) => void;
  handleSelectCostMethod: (rawValue: string) => void;
  hasAccounts: boolean;
  isLoading: boolean;
  loadAccounts: (afterWrite?: boolean) => Promise<PortfolioAccountItem[] | undefined>;
  openAccountDeleteDialog: () => void;
  selectedAccount: PortfolioAccountSelection;
  setAccountCreateError: React.Dispatch<React.SetStateAction<string | null>>;
  setAccountCreateSuccess: React.Dispatch<React.SetStateAction<string | null>>;
  setShowCreateAccount: React.Dispatch<React.SetStateAction<boolean>>;
  showCreateAccount: boolean;
  String: StringConstructor;
  text: PortfolioPageText;
}

export const PortfolioPageHeader: React.FC<PortfolioPageHeaderProps> = ({
  accountDeleteLoading,
  accounts,
  accountsLoadError,
  accountsLoading,
  canDeleteSelectedAccount,
  costMethod,
  fxRefreshing,
  handleRefresh,
  handleSelectAccount,
  handleSelectCostMethod,
  hasAccounts,
  isLoading,
  loadAccounts,
  openAccountDeleteDialog,
  selectedAccount,
  setAccountCreateError,
  setAccountCreateSuccess,
  setShowCreateAccount,
  showCreateAccount,
  String,
  text,
}) => (
  <section className="space-y-3">
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight text-foreground md:text-3xl">{text.title}</h1>
      <p className="text-xs md:text-sm text-secondary">
        {text.description}
      </p>
    </div>
    {hasAccounts ? (
      <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_220px_280px] gap-2 items-end">
          <div>
            <p className="text-xs text-secondary mb-1">{text.accountView}</p>
            <select
              aria-label={text.accountView}
              value={String(selectedAccount)}
              onChange={(e) => handleSelectAccount(e.target.value)}
              className={PORTFOLIO_SELECT_CLASS}
            >
              <option value="all">{text.allAccounts}</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name} (#{account.id})
                </option>
              ))}
            </select>
          </div>
          <div>
            <p className="text-xs text-secondary mb-1">{text.costMethod}</p>
            <select
              aria-label={text.costMethod}
              value={costMethod}
              onChange={(e) => handleSelectCostMethod(e.target.value)}
              className={PORTFOLIO_SELECT_CLASS}
            >
              <option value="fifo">{text.fifo}</option>
              <option value="avg">{text.avg}</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-secondary text-sm flex-1"
              onClick={() => {
                setShowCreateAccount((prev) => !prev);
                setAccountCreateError(null);
                setAccountCreateSuccess(null);
              }}
            >
              {showCreateAccount ? text.collapseCreate : text.createAccount}
            </button>
            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={isLoading || fxRefreshing}
              className="btn-secondary text-sm flex-1"
            >
              {isLoading ? text.refreshing : text.refreshData}
            </button>
            <button
              type="button"
              onClick={openAccountDeleteDialog}
              disabled={!canDeleteSelectedAccount}
              className="btn-secondary text-sm flex-1 border-red-400/40 text-red-100 hover:bg-red-500/15 disabled:border-white/10 disabled:text-secondary"
            >
              {accountDeleteLoading ? text.deletingAccount : text.deleteAccount}
            </button>
          </div>
        </div>
      </div>
    ) : accountsLoadError ? (
      <div className="flex flex-wrap items-center gap-2">
        <InlineAlert
          variant="warning"
          className="inline-block rounded-lg px-3 py-2 text-xs shadow-none"
          message={accountsLoadError.message || text.noAccounts}
        />
        <button
          type="button"
          className="btn-secondary text-xs px-3 py-2"
          disabled={accountsLoading}
          onClick={() => void loadAccounts()}
        >
          {accountsLoading ? text.refreshing : text.retryLoadAccounts}
        </button>
      </div>
    ) : (
      <InlineAlert
        variant="warning"
        className="inline-block rounded-lg px-3 py-2 text-xs shadow-none"
        message={text.noAccounts}
      />
    )}
  </section>
);
