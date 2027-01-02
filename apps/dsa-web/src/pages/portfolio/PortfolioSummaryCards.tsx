import type React from 'react';
import { Badge, Card, InlineAlert } from '../../components/common';
import type { PortfolioSnapshotResponse } from '../../types/portfolio';
import { formatMoney, getFxRefreshFeedbackVariant } from '../../utils/portfolioFormat';
import type { FxRefreshFeedback } from '../../utils/portfolioFormat';
import type { PortfolioPageText, RiskDashboardText } from './portfolioPageUtils';

export interface PortfolioSummaryCardsProps {
  fxRefreshFeedback: FxRefreshFeedback | null;
  fxRefreshing: boolean;
  handleRefreshFx: () => Promise<void>;
  hasAccounts: boolean;
  isLoading: boolean;
  riskDashboardText: RiskDashboardText;
  snapshot: PortfolioSnapshotResponse | null;
  text: PortfolioPageText;
}

export const PortfolioSummaryCards: React.FC<PortfolioSummaryCardsProps> = ({
  fxRefreshFeedback,
  fxRefreshing,
  handleRefreshFx,
  hasAccounts,
  isLoading,
  riskDashboardText,
  snapshot,
  text,
}) => (
  <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
    <Card variant="gradient" padding="md">
      <p className="text-xs text-secondary">{text.totalEquity}</p>
      <p className="mt-1 text-xl font-semibold text-foreground">{formatMoney(snapshot?.totalEquity, snapshot?.currency || 'CNY')}</p>
    </Card>
    <Card variant="gradient" padding="md">
      <p className="text-xs text-secondary">{text.totalMarketValue}</p>
      <p className="mt-1 text-xl font-semibold text-foreground">{formatMoney(snapshot?.totalMarketValue, snapshot?.currency || 'CNY')}</p>
    </Card>
    <Card variant="gradient" padding="md">
      <p className="text-xs text-secondary">{text.totalCash}</p>
      <p className="mt-1 text-xl font-semibold text-foreground">{formatMoney(snapshot?.totalCash, snapshot?.currency || 'CNY')}</p>
    </Card>
    <Card variant="gradient" padding="md">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs text-secondary">{text.fxStatus}</p>
        <button
          type="button"
          className="btn-secondary !px-3 !py-1 !text-xs shrink-0"
          onClick={() => void handleRefreshFx()}
          disabled={!hasAccounts || isLoading || fxRefreshing}
        >
          {fxRefreshing ? text.refreshing : text.refreshFx}
        </button>
      </div>
      <div className="mt-2">{snapshot?.fxStale === true
        ? <Badge variant="warning">{text.stale}</Badge>
        : snapshot?.fxStale === false
          ? <Badge variant="success">{text.latest}</Badge>
          : <Badge variant="default">{riskDashboardText.unavailable}</Badge>}</div>
      {fxRefreshFeedback ? (
        <InlineAlert
          variant={getFxRefreshFeedbackVariant(fxRefreshFeedback.tone)}
          title={text.fxRefreshResult}
          message={fxRefreshFeedback.text}
          className="mt-3 rounded-xl px-3 py-2 text-xs shadow-none"
        />
      ) : null}
    </Card>
  </section>
);
