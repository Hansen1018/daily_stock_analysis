import type React from 'react';
import { PageHeader } from '../../components/common';
import type { UiTextKey, UiTextParams } from '../../i18n/uiText';
import { cn } from '../../utils/cn';
import { RefreshCw } from 'lucide-react';

export interface DecisionSignalsPageHeaderProps {
  loading: boolean;
  loadOutcomeStats: () => Promise<void>;
  loadSignals: () => Promise<void>;
  t: (key: UiTextKey, params?: UiTextParams) => string;
}

export const DecisionSignalsPageHeader: React.FC<DecisionSignalsPageHeaderProps> = ({
  loading,
  loadOutcomeStats,
  loadSignals,
  t,
}) => (
    <PageHeader
      eyebrow={t('decisionSignals.activeOnly')}
      title={t('decisionSignals.title')}
      description={t('decisionSignals.description')}
      actions={(
        <button
          type="button"
          className="btn-secondary inline-flex items-center gap-2"
          onClick={() => {
            void loadSignals();
            void loadOutcomeStats();
          }}
          disabled={loading}
        >
          <RefreshCw className={cn('h-4 w-4', loading ? 'animate-spin' : '')} />
          {t('decisionSignals.refresh')}
        </button>
      )}
    />
);
