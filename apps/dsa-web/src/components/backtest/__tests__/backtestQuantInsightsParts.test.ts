import { describe, expect, it } from 'vitest';
import {
  fmtRatio,
  fmtSignedPct,
  fmtUnsignedPct,
  parseAdviceBreakdown,
  usesLegacyPerSampleCompounding,
} from '../backtestQuantInsightsParts';

describe('backtestQuantInsightsParts', () => {
  it('formats signed, unsigned and ratio metrics', () => {
    expect(fmtSignedPct(12.345)).toBe('+12.35%');
    expect(fmtUnsignedPct(12.345)).toBe('12.35%');
    expect(fmtRatio(1.2)).toBe('1.20');
    expect(fmtSignedPct(null)).toBe('--');
  });

  it('detects legacy engines and parses sorted advice buckets', () => {
    expect(usesLegacyPerSampleCompounding('v1.1')).toBe(true);
    expect(usesLegacyPerSampleCompounding('v2')).toBe(false);
    expect(parseAdviceBreakdown({ buy: { total: 4, win: 2, loss: 1, neutral: 1, win_rate_pct: 50 } }))
      .toEqual([{ advice: 'buy', total: 4, win: 2, loss: 1, neutral: 1, winRatePct: 50 }]);
  });
});
