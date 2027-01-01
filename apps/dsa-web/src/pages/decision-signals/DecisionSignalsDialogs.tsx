import { ConfirmDialog, InlineAlert } from '../../components/common';
import type { UiTextKey, UiTextParams } from '../../i18n/uiText';
import type { PendingStatusChange } from './decisionSignalsPageUtils';
import type React from 'react';

export interface DecisionSignalsDialogsProps {
  handlePersistReassess: () => Promise<void>;
  handleStatusUpdate: () => Promise<void>;
  pendingStatus: PendingStatusChange | null;
  reassessPersistConfirm: boolean;
  reassessPersisting: boolean;
  setPendingStatus: React.Dispatch<React.SetStateAction<PendingStatusChange | null>>;
  setReassessPersistConfirm: React.Dispatch<React.SetStateAction<boolean>>;
  statusUpdating: boolean;
  t: (key: UiTextKey, params?: UiTextParams) => string;
}

export const DecisionSignalsDialogs: React.FC<DecisionSignalsDialogsProps> = ({
  handlePersistReassess,
  handleStatusUpdate,
  pendingStatus,
  reassessPersistConfirm,
  reassessPersisting,
  setPendingStatus,
  setReassessPersistConfirm,
  statusUpdating,
  t,
}) => (
  <>
  {statusUpdating ? (
    <InlineAlert
      className="fixed bottom-5 right-5 z-[60] max-w-sm"
      variant="info"
      title={t('common.processing')}
      message={t('decisionSignals.confirmStatusTitle')}
    />
  ) : null}

  <ConfirmDialog
    isOpen={reassessPersistConfirm}
    title={t('decisionSignals.reassessPersistConfirmTitle')}
    message={t('decisionSignals.reassessPersistConfirmMessage')}
    confirmText={t('decisionSignals.reassessPersist')}
    confirmDisabled={reassessPersisting}
    cancelDisabled={reassessPersisting}
    onConfirm={() => void handlePersistReassess()}
    onCancel={() => setReassessPersistConfirm(false)}
  />

  <ConfirmDialog
    isOpen={Boolean(pendingStatus)}
    title={t('decisionSignals.confirmStatusTitle')}
    message={pendingStatus?.message ?? ''}
    confirmText={t('common.confirm')}
    confirmDisabled={statusUpdating}
    cancelDisabled={statusUpdating}
    onConfirm={() => void handleStatusUpdate()}
    onCancel={() => setPendingStatus(null)}
  />
  </>
);
