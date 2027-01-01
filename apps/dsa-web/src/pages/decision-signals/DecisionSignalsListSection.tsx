import type { ParsedApiError } from '../../api/error';
import { ApiErrorAlert, EmptyState, Pagination } from '../../components/common';
import { DecisionSignalCard } from '../../components/decision-signals/DecisionSignalDisplay';
import type { UiTextKey, UiTextParams } from '../../i18n/uiText';
import type { DecisionSignalItem } from '../../types/decisionSignals';
import type { SelectedSignal } from './decisionSignalsPageUtils';
import { Activity } from 'lucide-react';
import type React from 'react';

export interface DecisionSignalsListSectionProps {
  error: ParsedApiError | null;
  items: DecisionSignalItem[];
  loading: boolean;
  loadSignals: () => Promise<void>;
  page: number;
  selected: SelectedSignal | null;
  setPage: React.Dispatch<React.SetStateAction<number>>;
  setSelected: React.Dispatch<React.SetStateAction<SelectedSignal | null>>;
  t: (key: UiTextKey, params?: UiTextParams) => string;
  total: number;
  totalPages: number;
}

export const DecisionSignalsListSection: React.FC<DecisionSignalsListSectionProps> = ({
  error,
  items,
  loading,
  loadSignals,
  page,
  selected,
  setPage,
  setSelected,
  t,
  total,
  totalPages,
}) => (
  <>
    {error ? (
      <ApiErrorAlert
        error={{ ...error, title: t('decisionSignals.errorTitle') }}
        actionLabel={t('common.retry')}
        onAction={() => void loadSignals()}
      />
    ) : null}

    <div className="flex items-center justify-between gap-3">
      <p className="text-sm text-secondary-text">{t('decisionSignals.total', { total })}</p>
      {loading ? <span className="text-xs text-secondary-text">{t('common.loading')}...</span> : null}
    </div>

    {!loading && items.length === 0 ? (
      <EmptyState
        title={t('decisionSignals.emptyTitle')}
        description={t('decisionSignals.emptyDescription')}
        icon={<Activity className="h-7 w-7" />}
      />
    ) : (
      <div className="grid gap-3 xl:grid-cols-2">
        {items.map((item) => (
          <DecisionSignalCard
            key={item.id}
            item={item}
            onSelect={(selectedItem) => setSelected({ source: 'list', item: selectedItem })}
            selected={selected?.item.id === item.id}
          />
        ))}
      </div>
    )}

    <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
  </>
);
