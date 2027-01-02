import type React from 'react';
import { Card, EmptyState, InlineAlert } from '../../components/common';
import { PortfolioSignalSummary } from '../../components/decision-signals/DecisionSignalDisplay';
import { formatUiText } from '../../i18n/uiText';
import type { UiTextKey, UiTextParams } from '../../i18n/uiText';
import type { DecisionSignalItem } from '../../types/decisionSignals';
import type { PortfolioRiskResponse, PortfolioSnapshotResponse } from '../../types/portfolio';
import { formatPct, formatPositionMoney, formatPositionPrice, formatSignedPct, getPositionPriceLabel, hasPositionPrice } from '../../utils/portfolioFormat';
import { PIE_COLORS, getPnlToneClass } from './portfolioPageUtils';
import type { FlatPosition, PortfolioPageText, PortfolioRiskAvailability, RiskDashboardText } from './portfolioPageUtils';
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

export interface PortfolioPositionsSectionProps {
  accountSelectionReady: boolean;
  accountsLoading: boolean;
  analyzingPositionKeys: Record<string, boolean>;
  Boolean: BooleanConstructor;
  concentrationMode: "sector" | "position";
  concentrationPieData: { name: string; value: number; }[];
  concentrationTopWeight: number | null | undefined;
  handleAnalyzePosition: (row: FlatPosition) => Promise<void>;
  isLoading: boolean;
  Number: NumberConstructor;
  portfolioSignalsLoading: boolean;
  portfolioSignalsWarning: string | null;
  positionCount: number | "--";
  positionRows: FlatPosition[];
  risk: PortfolioRiskResponse | null;
  riskAvailability: PortfolioRiskAvailability;
  riskDashboardText: RiskDashboardText;
  signalByPositionKey: Map<string, DecisionSignalItem>;
  snapshot: PortfolioSnapshotResponse | null;
  t: (key: UiTextKey, params?: UiTextParams) => string;
  text: PortfolioPageText;
}

export const PortfolioPositionsSection: React.FC<PortfolioPositionsSectionProps> = ({
  accountSelectionReady,
  accountsLoading,
  analyzingPositionKeys,
  Boolean,
  concentrationMode,
  concentrationPieData,
  concentrationTopWeight,
  handleAnalyzePosition,
  isLoading,
  Number,
  portfolioSignalsLoading,
  portfolioSignalsWarning,
  positionCount,
  positionRows,
  risk,
  riskAvailability,
  riskDashboardText,
  signalByPositionKey,
  snapshot,
  t,
  text,
}) => (
  <section className="grid grid-cols-1 xl:grid-cols-3 gap-3">
    <Card className="xl:col-span-2" padding="md">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold text-foreground">{text.positionsTitle}</h2>
        <span className="text-xs text-secondary">{formatUiText(text.countItems, { count: positionCount })}</span>
      </div>
      {portfolioSignalsWarning ? (
        <InlineAlert
          variant="warning"
          title={t('decisionSignals.portfolioWarningTitle')}
          message={portfolioSignalsWarning}
          className="mb-3 rounded-xl px-3 py-2 text-xs shadow-none"
        />
      ) : null}
      {snapshot === null ? (
        <EmptyState
          title={isLoading || (!accountSelectionReady && accountsLoading) ? text.refreshing : riskDashboardText.snapshotUnavailable}
          description={riskDashboardText.snapshotUnavailableDescription}
          className="border-none bg-transparent px-4 py-8 shadow-none"
        />
      ) : positionRows.length === 0 ? (
        <EmptyState
          title={text.noPositionsTitle}
          description={text.noPositionsDescription}
          className="border-none bg-transparent px-4 py-8 shadow-none"
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-[860px] w-full text-sm">
            <thead className="text-xs text-secondary border-b border-white/10">
              <tr>
                <th className="text-left py-2 pr-2">{text.account}</th>
                <th className="text-left py-2 pr-2">{text.code}</th>
                <th className="text-right py-2 pr-2">{text.quantity}</th>
                <th className="text-right py-2 pr-2">{text.avgCost}</th>
                <th className="text-right py-2 pr-2">{text.lastPrice}</th>
                <th className="text-right py-2 pr-2">{text.marketValue}</th>
                <th className="text-right py-2 pr-3">{text.unrealizedPnl}</th>
                <th className="text-right py-2 pr-3">{text.returnPct}</th>
                <th className="min-w-[9rem] text-right py-2 pr-3">{t('decisionSignals.portfolioColumn')}</th>
                <th className="w-20 text-right py-2">{text.action}</th>
              </tr>
            </thead>
            <tbody>
              {positionRows.map((row) => {
                const rowKey = `${row.accountId}-${row.symbol}-${row.market}`;
                const analyzing = Boolean(analyzingPositionKeys[rowKey]);
                const signal = signalByPositionKey.get(rowKey);
                return (
                <tr key={rowKey} className="border-b border-white/5">
                  <td className="py-2 pr-2 text-secondary">{row.accountName}</td>
                  <td className="py-2 pr-2 font-mono text-foreground">{row.symbol}</td>
                  <td className="py-2 pr-2 text-right">{row.quantity.toFixed(2)}</td>
                  <td className="py-2 pr-2 text-right">{row.avgCost.toFixed(4)}</td>
                  <td className="py-2 pr-2 text-right">
                    <div>{formatPositionPrice(row)}</div>
                    <div className={`text-[11px] ${hasPositionPrice(row) ? 'text-secondary' : 'text-warning'}`}>
                      {getPositionPriceLabel(row)}
                    </div>
                  </td>
                  <td className="py-2 pr-2 text-right">{formatPositionMoney(row.marketValueBase, row)}</td>
                  <td
                    className={`py-2 pr-3 text-right ${
                      hasPositionPrice(row)
                        ? getPnlToneClass(row.unrealizedPnlBase)
                        : 'text-secondary'
                    }`}
                  >
                    {formatPositionMoney(row.unrealizedPnlBase, row)}
                  </td>
                  <td
                    className={`py-2 pr-3 text-right ${
                      hasPositionPrice(row) && row.unrealizedPnlPct !== null && row.unrealizedPnlPct !== undefined
                        ? getPnlToneClass(row.unrealizedPnlPct)
                        : 'text-secondary'
                    }`}
                  >
                    {formatSignedPct(row.unrealizedPnlPct)}
                  </td>
                  <td className="py-2 pr-3 text-right align-top">
                    <PortfolioSignalSummary item={signal} loading={portfolioSignalsLoading} />
                  </td>
                  <td className="py-2 text-right">
                    <button
                      type="button"
                      onClick={() => void handleAnalyzePosition(row)}
                      disabled={analyzing}
                      className="btn-secondary px-2 py-1 text-xs disabled:cursor-wait disabled:opacity-60"
                    >
                      {analyzing ? text.submitting : text.analyze}
                    </button>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>

    <Card padding="md">
      <h2 className="text-sm font-semibold text-foreground mb-3">
        {concentrationMode === 'sector' ? text.sectorConcentration : text.positionConcentrationFallback}
      </h2>
      {concentrationPieData.length > 0 ? (
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={concentrationPieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90}>
                {concentrationPieData.map((entry, index) => (
                  <Cell key={`cell-${entry.name}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(value) => `${Number(value).toFixed(2)}%`} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <EmptyState
          title={text.noConcentrationTitle}
          description={text.noConcentrationDescription}
          className="border-none bg-transparent px-4 py-10 shadow-none"
        />
      )}
      <div className="mt-3 text-xs text-secondary space-y-1">
        <div>{text.displayScope}: {concentrationMode === 'sector' ? text.sectorDimension : text.positionDimensionFallback}</div>
        <div>{text.sectorAlert}: {riskAvailability.sectorConcentration ? (risk?.sectorConcentration?.alert ? text.yes : text.no) : riskDashboardText.unavailable}</div>
        <div>{text.topWeight}: {formatPct(concentrationTopWeight)}</div>
      </div>
    </Card>
  </section>
);
