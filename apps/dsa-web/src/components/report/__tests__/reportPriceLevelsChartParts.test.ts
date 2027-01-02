import { describe, expect, it } from 'vitest';
import { buildReportReferenceLines } from '../reportPriceLevelsChartParts';

describe('reportPriceLevelsChartParts', () => {
  it('merges equal price levels and keeps the highest-priority style', () => {
    const lines = buildReportReferenceLines(
      { idealBuy: 100, secondaryBuy: null, stopLoss: 90, takeProfit: 100 },
      { takeProfitLine: '止盈', idealBuyLine: '理想买入', secondaryBuyLine: '二次买入', stopLossLine: '止损' },
    );

    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatchObject({ y: 100, label: '止盈/理想买入 100', stroke: '#10b981' });
    expect(lines[1]).toMatchObject({ y: 90, label: '止损 90' });
  });

  it('returns an empty list when no level is set', () => {
    expect(buildReportReferenceLines(
      { idealBuy: null, secondaryBuy: null, stopLoss: null, takeProfit: null },
      { takeProfitLine: '止盈', idealBuyLine: '理想买入', secondaryBuyLine: '二次买入', stopLossLine: '止损' },
    )).toEqual([]);
  });
});
