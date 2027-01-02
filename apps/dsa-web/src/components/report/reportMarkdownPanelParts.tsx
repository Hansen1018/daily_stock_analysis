import type React from 'react';
import type { ReportLanguage } from '../../types/analysis';
import { Tooltip } from '../common/Tooltip';
import { ShareImageButton } from './ShareImageButton';

export type ReportMarkdownCopyStatus = 'idle' | 'copied' | 'failed';

export interface ReportMarkdownPanelHeaderProps {
  recordId: number;
  stockName: string;
  stockCode: string;
  reportLanguage: ReportLanguage;
  text: {
    fullReport: string;
    copied: string;
    copyFailed: string;
    copyMarkdownSource: string;
    copyPlainText: string;
  };
  isLoading: boolean;
  content: string;
  markdownCopyStatus: ReportMarkdownCopyStatus;
  plainTextCopyStatus: ReportMarkdownCopyStatus;
  markdownButtonLabel: string;
  plainTextButtonLabel: string;
  onCopyMarkdown: () => void;
  onCopyPlainText: () => void;
}

const ReportMarkdownCopyIcon: React.FC<{
  status: ReportMarkdownCopyStatus;
  kind: 'markdown' | 'text';
}> = ({ status, kind }) => {
  if (status === 'copied') {
    return (
      <svg className="h-6 w-6 text-success" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
      </svg>
    );
  }
  if (status === 'failed') {
    return (
      <svg className="h-6 w-6 text-danger" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
    );
  }
  if (kind === 'markdown') {
    return (
      <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
      </svg>
    );
  }
  return (
    <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 010.293.707V19a2 2 0 01-2 2z" />
    </svg>
  );
};

export const ReportMarkdownPanelHeader: React.FC<ReportMarkdownPanelHeaderProps> = ({
  recordId,
  stockName,
  stockCode,
  reportLanguage,
  text,
  isLoading,
  content,
  markdownCopyStatus,
  plainTextCopyStatus,
  markdownButtonLabel,
  plainTextButtonLabel,
  onCopyMarkdown,
  onCopyPlainText,
}) => {
  const copyDisabled = isLoading || !content;

  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <div className="flex flex-1 items-center gap-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--home-action-report-bg)] text-[var(--home-action-report-text)]">
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        </div>
        <div>
          <h2 className="text-base font-semibold text-foreground">{stockName || stockCode}</h2>
          <p className="text-xs text-muted-text">{text.fullReport}</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <ShareImageButton
          recordId={recordId}
          reportTitle={`${stockName || stockCode}-${stockCode}`}
          reportLanguage={reportLanguage}
        />
        <Tooltip content={markdownButtonLabel}>
          <span className="inline-flex">
            <button
              type="button"
              onClick={onCopyMarkdown}
              disabled={copyDisabled}
              className={`home-surface-button flex h-10 w-10 items-center justify-center rounded-lg disabled:opacity-50 ${
                markdownCopyStatus === 'failed'
                  ? 'text-danger hover:text-danger'
                  : 'text-secondary-text hover:text-foreground'
              }`}
              aria-label={markdownButtonLabel}
            >
              <ReportMarkdownCopyIcon status={markdownCopyStatus} kind="markdown" />
            </button>
          </span>
        </Tooltip>

        <Tooltip content={plainTextButtonLabel}>
          <span className="inline-flex">
            <button
              type="button"
              onClick={onCopyPlainText}
              disabled={copyDisabled}
              className={`home-surface-button flex h-10 w-10 items-center justify-center rounded-lg disabled:opacity-50 ${
                plainTextCopyStatus === 'failed'
                  ? 'text-danger hover:text-danger'
                  : 'text-secondary-text hover:text-foreground'
              }`}
              aria-label={plainTextButtonLabel}
            >
              <ReportMarkdownCopyIcon status={plainTextCopyStatus} kind="text" />
            </button>
          </span>
        </Tooltip>
      </div>
    </div>
  );
};

export const ReportMarkdownPanelLoadingState: React.FC<{ message: string }> = ({ message }) => (
  <div className="flex h-64 flex-col items-center justify-center">
    <div className="home-spinner h-10 w-10 animate-spin border-[3px]" />
    <p className="mt-4 text-sm text-secondary-text">{message}</p>
  </div>
);

export const ReportMarkdownPanelErrorState: React.FC<{
  error: string;
  dismissText: string;
  onRequestClose: () => void;
}> = ({ error, dismissText, onRequestClose }) => (
  <div className="flex h-64 flex-col items-center justify-center">
    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-danger/10">
      <svg className="h-6 w-6 text-danger" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
    </div>
    <p className="text-sm text-danger">{error}</p>
    <button
      type="button"
      onClick={onRequestClose}
      className="home-surface-button mt-4 rounded-lg px-4 py-2 text-sm text-secondary-text"
    >
      {dismissText}
    </button>
  </div>
);
