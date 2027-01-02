import { Button, InlineAlert } from '../../components/common';
import type { ScreeningMessage, ScreeningPageCopy } from './screeningPageUtils';
import type React from 'react';

export interface StockScreeningStatusSectionProps {
  available: boolean;
  copy: ScreeningPageCopy;
  enabled: boolean;
  enabling: boolean;
  error: string;
  handleEnable: () => Promise<void>;
  setStatusAttempt: React.Dispatch<React.SetStateAction<number>>;
  setStatusError: (next: ScreeningMessage | null) => void;
  setStatusState: React.Dispatch<React.SetStateAction<"loading" | "ready" | "error">>;
  statusError: string;
  statusState: "loading" | "ready" | "error";
}

export const StockScreeningStatusSection: React.FC<StockScreeningStatusSectionProps> = ({
  available,
  copy,
  enabled,
  enabling,
  error,
  handleEnable,
  setStatusAttempt,
  setStatusError,
  setStatusState,
  statusError,
  statusState,
}) => (
  <>
  {statusState === 'loading' ? (
    <InlineAlert variant="info" message={copy.loadingConfig} />
  ) : null}

  {statusState === 'error' ? (
    <InlineAlert
      variant="warning"
      title={copy.statusLoadFailed}
      message={statusError}
      action={
        <Button size="sm" onClick={() => {
          setStatusState('loading');
          setStatusError(null);
          setStatusAttempt((attempt) => attempt + 1);
        }}>
          {copy.retry}
        </Button>
      }
    />
  ) : null}

  {statusState === 'ready' && !enabled ? (
    <InlineAlert
      variant="info"
      title={copy.disabled}
      message={copy.enableHint}
      action={
        <Button size="sm" isLoading={enabling} loadingText={copy.enabling} onClick={() => void handleEnable()}>
          {copy.enable}
        </Button>
      }
    />
  ) : null}

  {statusState === 'ready' && enabled && !available ? (
    <InlineAlert
      variant="warning"
      title={copy.screeningUnavailable}
      message={copy.unavailableHint}
    />
  ) : null}

  {error ? <InlineAlert variant="danger" title={copy.requestFailed} message={error} /> : null}
  </>
);
