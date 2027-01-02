import { describe, expect, it } from 'vitest';
import type { DecisionSignalItem } from '../../../types/decisionSignals';
import {
  formatConfidence,
  formatEntryRange,
  formatNumber,
  formatPercent,
  hasDisplayValue,
} from '../decisionSignalDisplayParts';

describe('decisionSignalDisplayParts', () => {
  it('formats numbers, percentages and confidence values', () => {
    expect(formatNumber(12.5)).toBe('12.5');
    expect(formatNumber(null)).toBe('-');
    expect(formatPercent(40)).toBe('40%');
    expect(formatConfidence(0.5)).toBe('50%');
    expect(hasDisplayValue('12')).toBe(true);
    expect(hasDisplayValue('-')).toBe(false);
  });

  it('formats the entry range from low and high bounds', () => {
    const item = { entryLow: 10, entryHigh: 20 } as DecisionSignalItem;
    expect(formatEntryRange(item)).toBe('10 - 20');
    expect(formatEntryRange({ entryLow: 10, entryHigh: null } as DecisionSignalItem)).toBe('10');
  });
});
