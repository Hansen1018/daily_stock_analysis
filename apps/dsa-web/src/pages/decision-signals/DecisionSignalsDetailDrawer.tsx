import type { ParsedApiError } from '../../api/error';
import { Drawer } from '../../components/common';
import { DecisionSignalDetails } from '../../components/decision-signals/DecisionSignalDisplay';
import type { UiTextKey, UiTextParams } from '../../i18n/uiText';
import type { DecisionSignalFeedbackItem, DecisionSignalFeedbackValue, DecisionSignalOutcomeItem } from '../../types/decisionSignals';
import { STATUS_ACTIONS, STATUS_ACTION_CONFIRM_KEYS, STATUS_ACTION_LABEL_KEYS } from './decisionSignalsPageUtils';
import type { PendingStatusChange, SelectedSignal } from './decisionSignalsPageUtils';
import type React from 'react';

export interface DecisionSignalsDetailDrawerProps {
  feedbackSaving: boolean;
  handleFeedbackSubmit: (feedbackValue: DecisionSignalFeedbackValue) => Promise<void>;
  renderReassessPanel: () => React.ReactNode;
  selected: SelectedSignal | null;
  selectedFeedback: DecisionSignalFeedbackItem | null;
  selectedFeedbackError: ParsedApiError | null;
  selectedFeedbackLoading: boolean;
  selectedOutcomes: DecisionSignalOutcomeItem[];
  selectedOutcomesError: ParsedApiError | null;
  selectedOutcomesLoading: boolean;
  setPendingStatus: React.Dispatch<React.SetStateAction<PendingStatusChange | null>>;
  setSelected: React.Dispatch<React.SetStateAction<SelectedSignal | null>>;
  statusUpdating: boolean;
  t: (key: UiTextKey, params?: UiTextParams) => string;
}

export const DecisionSignalsDetailDrawer: React.FC<DecisionSignalsDetailDrawerProps> = ({
  feedbackSaving,
  handleFeedbackSubmit,
  renderReassessPanel,
  selected,
  selectedFeedback,
  selectedFeedbackError,
  selectedFeedbackLoading,
  selectedOutcomes,
  selectedOutcomesError,
  selectedOutcomesLoading,
  setPendingStatus,
  setSelected,
  statusUpdating,
  t,
}) => (
  <Drawer
    isOpen={Boolean(selected)}
    onClose={() => setSelected(null)}
    title={t('decisionSignals.detailTitle')}
    width="max-w-3xl"
  >
    {selected ? (
      <div className="space-y-4">
        {renderReassessPanel()}
        <DecisionSignalDetails
          item={selected.item}
          outcomes={selectedOutcomes}
          outcomesLoading={selectedOutcomesLoading}
          outcomesError={selectedOutcomesError?.message ?? null}
          feedback={selectedFeedback}
          feedbackLoading={selectedFeedbackLoading}
          feedbackSaving={feedbackSaving}
          feedbackError={selectedFeedbackError?.message ?? null}
          onFeedbackSubmit={handleFeedbackSubmit}
          actions={STATUS_ACTIONS.map((status) => (
            <button
              key={status}
              type="button"
              className="btn-secondary !px-3 !py-1.5 !text-xs"
              onClick={() => setPendingStatus({
                item: selected.item,
                status,
                message: t(STATUS_ACTION_CONFIRM_KEYS[status]),
              })}
              disabled={statusUpdating || selected.item.status === status}
            >
              {t(STATUS_ACTION_LABEL_KEYS[status])}
            </button>
          ))}
        />
      </div>
    ) : null}
  </Drawer>
);
