import type React from 'react';
import type { ParsedApiError } from '../../api/error';
import type { UsageDashboard, UsagePeriod } from '../../api/usage';
import { ApiErrorAlert, PageHeader } from '../../components/common';
import type { UiTextKey, UiTextParams } from '../../i18n/uiText';
import { cn } from '../../utils/cn';
import { PERIOD_LABEL_KEYS, PERIOD_OPTIONS } from './tokenUsagePageUtils';
import { RefreshCw } from 'lucide-react';

export interface TokenUsagePageHeaderProps {
  dashboard: UsageDashboard | null;
  error: ParsedApiError | null;
  loadDashboard: () => Promise<void>;
  loading: boolean;
  period: UsagePeriod;
  setPeriod: React.Dispatch<React.SetStateAction<UsagePeriod>>;
  t: (key: UiTextKey, params?: UiTextParams) => string;
}

export const TokenUsagePageHeader: React.FC<TokenUsagePageHeaderProps> = ({
  dashboard,
  error,
  loadDashboard,
  loading,
  period,
  setPeriod,
  t,
}) => (
  <>
    <PageHeader
      eyebrow={t('usage.eyebrow')}
      title={t('usage.title')}
      description={t('usage.description')}
      actions={(
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-border/70 bg-card/70 p-1">
            {PERIOD_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setPeriod(option)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-sm transition-colors',
                  period === option
                    ? 'bg-cyan text-background shadow-soft-card'
                    : 'text-secondary-text hover:bg-hover hover:text-foreground'
                )}
              >
                {t(PERIOD_LABEL_KEYS[option])}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn-secondary inline-flex items-center gap-2"
            onClick={() => void loadDashboard()}
            disabled={loading}
          >
            <RefreshCw className={cn('h-4 w-4', loading ? 'animate-spin' : '')} />
            {t('usage.refresh')}
          </button>
        </div>
      )}
    />

    {error ? <ApiErrorAlert error={error} actionLabel={t('common.retry')} onAction={() => void loadDashboard()} /> : null}

    {loading && !dashboard ? (
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-28 animate-pulse rounded-2xl border border-border/70 bg-card/60" />
        ))}
      </div>
    ) : null}
  </>
);
