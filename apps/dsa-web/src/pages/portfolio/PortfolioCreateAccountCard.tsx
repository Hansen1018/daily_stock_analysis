import { Card, InlineAlert } from '../../components/common';
import { ACCOUNT_MARKETS, PORTFOLIO_INPUT_CLASS, PORTFOLIO_SELECT_CLASS, defaultCurrencyForMarket } from './portfolioPageUtils';
import type { PortfolioAccountMarket, PortfolioPageText } from './portfolioPageUtils';
import type React from 'react';

export interface PortfolioCreateAccountCardProps {
  accountCreateError: string | null;
  accountCreateSuccess: string | null;
  accountCreating: boolean;
  accountForm: { name: string; broker: string; market: PortfolioAccountMarket; baseCurrency: string; };
  handleCreateAccount: (e: React.FormEvent) => Promise<void>;
  hasAccounts: boolean;
  setAccountCreateError: React.Dispatch<React.SetStateAction<string | null>>;
  setAccountCreateSuccess: React.Dispatch<React.SetStateAction<string | null>>;
  setAccountForm: React.Dispatch<React.SetStateAction<{ name: string; broker: string; market: PortfolioAccountMarket; baseCurrency: string; }>>;
  setShowCreateAccount: React.Dispatch<React.SetStateAction<boolean>>;
  showCreateAccount: boolean;
  text: PortfolioPageText;
}

export const PortfolioCreateAccountCard: React.FC<PortfolioCreateAccountCardProps> = ({
  accountCreateError,
  accountCreateSuccess,
  accountCreating,
  accountForm,
  handleCreateAccount,
  hasAccounts,
  setAccountCreateError,
  setAccountCreateSuccess,
  setAccountForm,
  setShowCreateAccount,
  showCreateAccount,
  text,
}) => (
  (showCreateAccount || !hasAccounts) ? (
    <Card padding="md">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">{text.createAccount}</h2>
        {hasAccounts ? (
          <button
            type="button"
            className="btn-secondary text-xs px-3 py-1"
            onClick={() => {
              setShowCreateAccount(false);
              setAccountCreateError(null);
              setAccountCreateSuccess(null);
            }}
          >
            {text.collapse}
          </button>
        ) : (
          <span className="text-xs text-secondary">{text.createAccountAutoSwitch}</span>
        )}
      </div>
      {accountCreateError ? (
        <InlineAlert
          variant="danger"
          className="mt-2 rounded-lg px-2 py-1 text-xs shadow-none"
          title={text.createAccountFailedTitle}
          message={accountCreateError}
        />
      ) : null}
      {accountCreateSuccess ? (
        <InlineAlert
          variant="success"
          className="mt-2 rounded-lg px-2 py-1 text-xs shadow-none"
          title={text.createAccountSucceededTitle}
          message={accountCreateSuccess}
        />
      ) : null}
      <form className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2" onSubmit={handleCreateAccount}>
        <input
          className={`${PORTFOLIO_INPUT_CLASS} md:col-span-2`}
          placeholder={text.accountNamePlaceholder}
          value={accountForm.name}
          onChange={(e) => setAccountForm((prev) => ({ ...prev, name: e.target.value }))}
        />
        <input
          className={PORTFOLIO_INPUT_CLASS}
          placeholder={text.brokerPlaceholder}
          value={accountForm.broker}
          onChange={(e) => setAccountForm((prev) => ({ ...prev, broker: e.target.value }))}
        />
        <input
          className={PORTFOLIO_INPUT_CLASS}
          placeholder={text.baseCurrencyPlaceholder}
          value={accountForm.baseCurrency}
          onChange={(e) => setAccountForm((prev) => ({ ...prev, baseCurrency: e.target.value.toUpperCase() }))}
        />
        <select
          aria-label="账户市场"
          className={PORTFOLIO_SELECT_CLASS}
          value={accountForm.market}
          onChange={(e) => {
            const market = e.target.value as PortfolioAccountMarket;
            setAccountForm((prev) => ({
              ...prev,
              market,
              // Follow the market's currency unless the user typed a different one.
              baseCurrency: prev.baseCurrency === defaultCurrencyForMarket(prev.market)
                ? defaultCurrencyForMarket(market)
                : prev.baseCurrency,
            }));
          }}
        >
          {ACCOUNT_MARKETS.map(({ code, label }) => (
            <option key={code} value={code}>
              {text.marketOption.replace('{market}', text[label]).replace('{code}', code)}
            </option>
          ))}
        </select>
        <button type="submit" className="btn-secondary text-sm" disabled={accountCreating}>
          {accountCreating ? text.creatingAccount : text.createAccountSubmit}
        </button>
      </form>
    </Card>
  ) : null
);
