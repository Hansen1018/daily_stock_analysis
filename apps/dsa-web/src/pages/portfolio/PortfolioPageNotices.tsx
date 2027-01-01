import type { ParsedApiError } from '../../api/error';
import { ApiErrorAlert, InlineAlert } from '../../components/common';
import type { PortfolioPageText } from './portfolioPageUtils';
import type React from 'react';

export interface PortfolioPageNoticesProps {
  error: ParsedApiError | null;
  positionAnalysisMessage: string | null;
  postWriteVerificationFailed: boolean;
  preferenceSaveFailureKind: "cleared" | "readonly" | null;
  restoredAccountFallback: boolean;
  riskWarning: string | null;
  setError: React.Dispatch<React.SetStateAction<ParsedApiError | null>>;
  text: PortfolioPageText;
  writeWarning: string | null;
}

export const PortfolioPageNotices: React.FC<PortfolioPageNoticesProps> = ({
  error,
  positionAnalysisMessage,
  postWriteVerificationFailed,
  preferenceSaveFailureKind,
  restoredAccountFallback,
  riskWarning,
  setError,
  text,
  writeWarning,
}) => (
  <>
  {error ? <ApiErrorAlert error={error} onDismiss={() => setError(null)} /> : null}
  {postWriteVerificationFailed ? (
    <InlineAlert variant="warning" message={text.postWriteVerificationFailed} />
  ) : null}
  {restoredAccountFallback ? (
    <InlineAlert
      variant="warning"
      title={text.restoredAccountFallbackTitle}
      message={text.restoredAccountFallbackMessage}
    />
  ) : null}
  {preferenceSaveFailureKind ? (
    <InlineAlert
      variant="warning"
      title={text.preferenceSaveWarningTitle}
      message={
        preferenceSaveFailureKind === 'cleared'
          ? text.preferenceSaveWarningCleared
          : text.preferenceSaveWarningReadOnly
      }
    />
  ) : null}
  {riskWarning ? (
    <InlineAlert
      variant="warning"
      title={text.riskDegraded}
      message={riskWarning}
    />
  ) : null}
  {writeWarning ? (
    <InlineAlert
      variant="warning"
      title={text.operationHint}
      message={writeWarning}
    />
  ) : null}
  {positionAnalysisMessage ? (
    <InlineAlert
      variant="success"
      title={text.analysisTask}
      message={positionAnalysisMessage}
    />
  ) : null}
  </>
);
