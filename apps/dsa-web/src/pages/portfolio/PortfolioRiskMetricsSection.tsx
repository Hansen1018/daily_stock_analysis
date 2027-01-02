import type React from 'react';
import { Card } from '../../components/common';
import type { DecisionSignalItem } from '../../types/decisionSignals';
import type { PortfolioCostMethod, PortfolioRiskResponse, PortfolioSnapshotResponse } from '../../types/portfolio';
import { formatPct } from '../../utils/portfolioFormat';
import type { PortfolioPageText, PortfolioRiskAvailability, RiskDashboardText } from './portfolioPageUtils';

export interface PortfolioRiskMetricsSectionProps {
  costMethod: PortfolioCostMethod;
  decisionSignalRiskPreviewItems: import("/home/hansen/orca/workspaces/daily_stock_analysis/flounder/apps/dsa-web/src/types/portfolio").PortfolioDecisionSignalRiskItem[];
  formatDecisionSignalRiskAction: (signal: Partial<DecisionSignalItem>) => string;
  risk: PortfolioRiskResponse | null;
  riskAvailability: PortfolioRiskAvailability;
  riskDashboardText: RiskDashboardText;
  snapshot: PortfolioSnapshotResponse | null;
  text: PortfolioPageText;
}

export const PortfolioRiskMetricsSection: React.FC<PortfolioRiskMetricsSectionProps> = ({
  costMethod,
  decisionSignalRiskPreviewItems,
  formatDecisionSignalRiskAction,
  risk,
  riskAvailability,
  riskDashboardText,
  snapshot,
  text,
}) => (
  <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
    <Card padding="md">
      <h3 className="text-sm font-semibold text-foreground mb-2">{text.drawdownMonitor}</h3>
      <div className="text-xs text-secondary space-y-1">
        <div>{text.maxDrawdown}: {riskAvailability.drawdown ? formatPct(risk?.drawdown?.maxDrawdownPct) : '--'}</div>
        <div>{text.currentDrawdown}: {riskAvailability.drawdown ? formatPct(risk?.drawdown?.currentDrawdownPct) : '--'}</div>
        <div>{text.alert}: {riskAvailability.drawdown ? (risk?.drawdown?.alert ? text.yes : text.no) : riskDashboardText.unavailable}</div>
      </div>
    </Card>
    <Card padding="md">
      <h3 className="text-sm font-semibold text-foreground mb-2">{text.stopLossWarning}</h3>
      <div className="text-xs text-secondary space-y-1">
        <div>{text.triggeredCount}: {riskAvailability.stopLoss ? (risk?.stopLoss?.triggeredCount ?? 0) : '--'}</div>
        <div>{text.nearCount}: {riskAvailability.stopLoss ? (risk?.stopLoss?.nearCount ?? 0) : '--'}</div>
        <div>{text.alert}: {riskAvailability.stopLoss ? (risk?.stopLoss?.nearAlert ? text.yes : text.no) : riskDashboardText.unavailable}</div>
      </div>
    </Card>
    <Card padding="md">
      <h3 className="text-sm font-semibold text-foreground mb-2">{text.scope}</h3>
      <div className="text-xs text-secondary space-y-1">
        <div>{text.accountCount}: {snapshot?.accountCount ?? '--'}</div>
        <div>{text.currency}: {snapshot?.currency || '--'}</div>
        <div>{text.costMethodShort}: {(snapshot?.costMethod || costMethod).toUpperCase()}</div>
      </div>
    </Card>
    <Card padding="md">
      <h3 className="text-sm font-semibold text-foreground mb-2">{text.aiRiskSignals}</h3>
      <div className="text-xs text-secondary space-y-1">
        {!riskAvailability.decisionSignalRisk ? (
          <div className="text-warning">{text.aiRiskUnavailable}</div>
        ) : (
          <>
            <div>{text.aiRiskTotal}: {risk?.decisionSignalRisk?.total ?? 0}</div>
            <div>
              {text.sellSignals}: {risk?.decisionSignalRisk?.actions?.sell ?? 0} · {text.reduceSignals}: {risk?.decisionSignalRisk?.actions?.reduce ?? 0} · {text.alertSignals}: {risk?.decisionSignalRisk?.actions?.alert ?? 0}
            </div>
            {decisionSignalRiskPreviewItems.length > 0 ? (
              <div className="space-y-1 pt-1">
                {decisionSignalRiskPreviewItems.map((item) => (
                  <div key={`${item.accountId ?? 'all'}-${item.market}-${item.symbol}-${item.signal.id ?? item.signal.action}`} className="truncate text-foreground">
                    {item.symbol} · {formatDecisionSignalRiskAction(item.signal)}
                  </div>
                ))}
              </div>
            ) : (
              <div>{text.noAiRiskSignals}</div>
            )}
          </>
        )}
      </div>
    </Card>
  </section>
);
