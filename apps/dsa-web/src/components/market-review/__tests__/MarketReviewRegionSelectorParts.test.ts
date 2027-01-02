import { describe, expect, it } from 'vitest';
import {
  formatMarketReviewRegions,
  toggleMarketReviewRegion,
} from '../marketReviewRegionSelectorParts';

const labels = {
  cn: 'A 股',
  hk: '港股',
  us: '美股',
  jp: '日股',
  kr: '韩股',
  tw: '台股',
  au: '澳股',
};

describe('marketReviewRegionSelectorParts', () => {
  it('formats labels in canonical order', () => {
    expect(formatMarketReviewRegions(['cn', 'jp'], labels)).toBe('A 股 + 日股');
  });

  it('toggles regions canonically and keeps at least one selected', () => {
    expect(toggleMarketReviewRegion(['us'], 'cn')).toEqual(['cn', 'us']);
    expect(toggleMarketReviewRegion(['cn', 'us'], 'cn')).toEqual(['us']);
    expect(toggleMarketReviewRegion(['us'], 'us')).toBeNull();
  });
});
