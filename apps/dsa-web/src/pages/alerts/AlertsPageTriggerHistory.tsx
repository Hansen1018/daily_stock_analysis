import type { ParsedApiError } from '../../api/error';
import { AlertTriggerHistory } from '../../components/alerts/AlertTriggerHistory';
import { ApiErrorAlert } from '../../components/common';
import type { AlertTriggerItem } from '../../types/alerts';
import type React from 'react';

export interface AlertsPageTriggerHistoryProps {
  setTriggersError: React.Dispatch<React.SetStateAction<ParsedApiError | null>>;
  triggers: AlertTriggerItem[];
  triggersError: ParsedApiError | null;
  triggersLoading: boolean;
}

export const AlertsPageTriggerHistory: React.FC<AlertsPageTriggerHistoryProps> = ({
  setTriggersError,
  triggers,
  triggersError,
  triggersLoading,
}) => (
  <>
  {triggersError ? <ApiErrorAlert error={triggersError} onDismiss={() => setTriggersError(null)} /> : null}
  <AlertTriggerHistory triggers={triggers} isLoading={triggersLoading} />
  </>
);
