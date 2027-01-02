import type React from 'react';
import { Card } from '../../components/common';
import type { PortfolioSnapshotResponse } from '../../types/portfolio';
import { formatMoney } from '../../utils/portfolioFormat';
import { PortfolioExposureList, PortfolioRiskFlagCard } from './portfolioPageComponents';
import type { PortfolioExposureRow, PortfolioPageText, PortfolioRiskFlag, RiskDashboardText } from './portfolioPageUtils';
import { AlertTriangle, Layers3, ShieldCheck } from 'lucide-react';

export interface PortfolioRiskDashboardProps {
  currencyExposureRows: PortfolioExposureRow[];
  exposureEmptyLabel: "暂无暴露数据" | "暴露不可用" | "No exposure data" | "Exposure unavailable";
  exposureTotal: number | undefined;
  marketExposureRows: PortfolioExposureRow[];
  portfolioRiskFlags: PortfolioRiskFlag[];
  positionCount: number | "--";
  riskDashboardText: RiskDashboardText;
  snapshot: PortfolioSnapshotResponse | null;
  text: PortfolioPageText;
}

export const PortfolioRiskDashboard: React.FC<PortfolioRiskDashboardProps> = ({
  currencyExposureRows,
  exposureEmptyLabel,
  exposureTotal,
  marketExposureRows,
  portfolioRiskFlags,
  positionCount,
  riskDashboardText,
  snapshot,
  text,
}) => (
  <section>
    <Card padding="md">
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-cyan" />
          <h2 className="text-sm font-semibold text-foreground">{riskDashboardText.title}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-secondary">
          <span>{riskDashboardText.positions}: {positionCount}</span>
          <span>{text.totalMarketValue}: {formatMoney(exposureTotal, snapshot?.currency || 'CNY')}</span>
        </div>
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
        <div className="min-w-0">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-secondary">
            <AlertTriangle className="h-3.5 w-3.5 text-warning" />
            {riskDashboardText.riskFlags}
          </div>
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {portfolioRiskFlags.map((flag) => (
              <PortfolioRiskFlagCard key={flag.key} flag={flag} text={riskDashboardText} />
            ))}
          </div>
        </div>
        <div className="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-1">
          <div className="mb-[-0.25rem] hidden items-center gap-2 text-xs font-semibold text-secondary xl:flex">
            <Layers3 className="h-3.5 w-3.5 text-cyan" />
            {riskDashboardText.marketExposure} / {riskDashboardText.currencyExposure}
          </div>
          <PortfolioExposureList
            title={riskDashboardText.marketExposure}
            rows={marketExposureRows}
            currency={snapshot?.currency || 'CNY'}
            emptyLabel={exposureEmptyLabel}
            positionLabel={riskDashboardText.positions}
          />
          <PortfolioExposureList
            title={riskDashboardText.currencyExposure}
            rows={currencyExposureRows}
            currency={snapshot?.currency || 'CNY'}
            emptyLabel={exposureEmptyLabel}
            positionLabel={riskDashboardText.positions}
          />
        </div>
      </div>
    </Card>
  </section>
);
