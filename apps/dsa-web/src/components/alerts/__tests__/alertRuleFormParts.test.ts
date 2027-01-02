import { describe, expect, it } from 'vitest';
import {
  defaultAlertTypeForScope,
  isPortfolioScope,
  MARKET_ALERT_TYPE_OPTIONS,
  optionsForScope,
} from '../alertRuleFormParts';

describe('alertRuleFormParts', () => {
  it('selects sensible defaults and scope helpers', () => {
    expect(isPortfolioScope('portfolio_holdings')).toBe(true);
    expect(isPortfolioScope('watchlist')).toBe(false);
    expect(defaultAlertTypeForScope('market')).toBe('market_light_status');
    expect(defaultAlertTypeForScope('portfolio_account')).toBe('portfolio_stop_loss');
    expect(defaultAlertTypeForScope('single_symbol')).toBe('price_cross');
  });

  it('returns the scoped option list for the active language', () => {
    expect(optionsForScope('market', 'zh')).toBe(MARKET_ALERT_TYPE_OPTIONS);
    expect(optionsForScope('single_symbol', 'en').length).toBeGreaterThan(0);
  });
});
