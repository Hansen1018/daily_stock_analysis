import type { ParsedApiError } from '../../api/error';
import { ApiErrorAlert, Card, EmptyState } from '../../components/common';
import { DecisionSignalCard } from '../../components/decision-signals/DecisionSignalDisplay';
import type { UiTextKey, UiTextParams } from '../../i18n/uiText';
import type { DecisionSignalItem } from '../../types/decisionSignals';
import type { SelectedSignal, StockContext } from './decisionSignalsPageUtils';
import { Activity } from 'lucide-react';
import type React from 'react';

export interface DecisionSignalsLatestCardProps {
  activeStockContext: StockContext | null;
  latestError: ParsedApiError | null;
  latestItems: DecisionSignalItem[];
  latestLoading: boolean;
  latestSearched: boolean;
  selected: SelectedSignal | null;
  setSelected: React.Dispatch<React.SetStateAction<SelectedSignal | null>>;
  t: (key: UiTextKey, params?: UiTextParams) => string;
}

export const DecisionSignalsLatestCard: React.FC<DecisionSignalsLatestCardProps> = ({
  activeStockContext,
  latestError,
  latestItems,
  latestLoading,
  latestSearched,
  selected,
  setSelected,
  t,
}) => (
    <Card title={t('decisionSignals.latestTitle')} subtitle={t('decisionSignals.latestDescription')} padding="md">
      {!activeStockContext ? (
        <EmptyState
          className="border-none bg-transparent py-6 shadow-none"
          title={t('decisionSignals.stockContextGuideTitle')}
          description={t('decisionSignals.stockContextGuideDescription')}
          icon={<Activity className="h-6 w-6" />}
        />
      ) : null}
      {latestError ? <ApiErrorAlert className="mt-3" error={latestError} /> : null}
      {latestSearched && !latestLoading && !latestError && latestItems.length === 0 ? (
        <EmptyState
          className="mt-4 border-none bg-transparent py-6 shadow-none"
          title={t('decisionSignals.noLatestTitle')}
          description={t('decisionSignals.noLatestDescription')}
          icon={<Activity className="h-6 w-6" />}
        />
      ) : null}
      {latestLoading ? <p className="mt-3 text-sm text-secondary-text">{t('common.loading')}...</p> : null}
      {latestItems.length > 0 ? (
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          {latestItems.map((item) => (
            <DecisionSignalCard
              key={item.id}
              item={item}
              onSelect={(selectedItem) => setSelected({ source: 'latest', item: selectedItem })}
              selected={selected?.item.id === item.id}
            />
          ))}
        </div>
      ) : null}
    </Card>
);
