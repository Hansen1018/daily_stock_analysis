import type React from 'react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { historyApi } from '../../api/history';
import type { ReportLanguage } from '../../types/analysis';
import { copyTextToClipboard } from '../../utils/clipboard';
import { markdownToPlainText } from '../../utils/markdown';
import { getReportText, normalizeReportLanguage } from '../../utils/reportLanguage';
import { ReportMarkdownBody } from './ReportMarkdownBody';
import {
  ReportMarkdownPanelErrorState,
  ReportMarkdownPanelHeader,
  ReportMarkdownPanelLoadingState,
} from './reportMarkdownPanelParts';

export interface ReportMarkdownPanelProps {
  recordId: number;
  stockName: string;
  stockCode: string;
  onRequestClose: () => void;
  reportLanguage?: ReportLanguage;
}

type CopyType = 'markdown' | 'text';
type CopyStatus = 'copied' | 'failed';
type CopyFeedback = {
  type: CopyType;
  status: CopyStatus;
  contentKey: string;
};

export const ReportMarkdownPanel: React.FC<ReportMarkdownPanelProps> = ({
  recordId,
  stockName,
  stockCode,
  onRequestClose,
  reportLanguage = 'zh',
}) => {
  const text = getReportText(normalizeReportLanguage(reportLanguage));
  const loadReportFailedText = text.loadReportFailed;
  const [content, setContent] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<CopyFeedback | null>(null);
  const contentKey = `${recordId}\u0000${content}`;
  const [prevContentKey, setPrevContentKey] = useState(contentKey);
  if (prevContentKey !== contentKey) {
    setPrevContentKey(contentKey);
    setCopyFeedback(null);
  }
  const mountedRef = useRef(true);
  const copyTokenRef = useRef(0);
  const copyResetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      copyTokenRef.current += 1;
      if (copyResetTimerRef.current !== null) {
        window.clearTimeout(copyResetTimerRef.current);
        copyResetTimerRef.current = null;
      }
    };
  }, []);

  // Invalidate prior-content copy attempts synchronously on commit so a delayed
  // passive effect cannot cancel a click fired right after content renders.
  useLayoutEffect(() => {
    copyTokenRef.current += 1;
    if (copyResetTimerRef.current !== null) {
      window.clearTimeout(copyResetTimerRef.current);
      copyResetTimerRef.current = null;
    }
  }, [contentKey]);

  const handleCopy = useCallback(async (type: CopyType) => {
    if (!content) return;
    const token = ++copyTokenRef.current;
    if (copyResetTimerRef.current !== null) {
      window.clearTimeout(copyResetTimerRef.current);
      copyResetTimerRef.current = null;
    }
    setCopyFeedback(null);

    const isAttemptCurrent = () =>
      mountedRef.current && copyTokenRef.current === token;

    let ok = false;
    try {
      const value = type === 'markdown' ? content : markdownToPlainText(content);
      ok = await copyTextToClipboard(value, {
        shouldFallback: isAttemptCurrent,
      });
      if (!ok && isAttemptCurrent()) {
        console.error('Copy failed: clipboard unavailable');
      }
    } catch (err) {
      if (isAttemptCurrent()) {
        console.error('Copy failed:', err);
      }
      ok = false;
    }

    if (!isAttemptCurrent()) {
      return;
    }

    setCopyFeedback({
      type,
      status: ok ? 'copied' : 'failed',
      contentKey,
    });

    copyResetTimerRef.current = window.setTimeout(() => {
      copyResetTimerRef.current = null;
      if (!mountedRef.current || copyTokenRef.current !== token) {
        return;
      }
      setCopyFeedback(null);
    }, 2000);
  }, [content, contentKey]);

  const handleCopyMarkdown = useCallback(() => {
    void handleCopy('markdown');
  }, [handleCopy]);

  const handleCopyPlainText = useCallback(() => {
    void handleCopy('text');
  }, [handleCopy]);

  useEffect(() => {
    let isMounted = true;

    const fetchMarkdown = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const markdownContent = await historyApi.getMarkdown(recordId);
        if (isMounted) {
          setContent(markdownContent);
        }
      } catch (err) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : loadReportFailedText);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchMarkdown();

    return () => {
      isMounted = false;
    };
  }, [recordId, loadReportFailedText]);

  const activeCopyFeedback =
    copyFeedback && copyFeedback.contentKey === contentKey ? copyFeedback : null;
  const markdownCopyStatus =
    activeCopyFeedback?.type === 'markdown' ? activeCopyFeedback.status : 'idle';
  const plainTextCopyStatus =
    activeCopyFeedback?.type === 'text' ? activeCopyFeedback.status : 'idle';
  const markdownButtonLabel =
    markdownCopyStatus === 'copied'
      ? text.copied
      : markdownCopyStatus === 'failed'
        ? text.copyFailed
        : text.copyMarkdownSource;
  const plainTextButtonLabel =
    plainTextCopyStatus === 'copied'
      ? text.copied
      : plainTextCopyStatus === 'failed'
        ? text.copyFailed
        : text.copyPlainText;

  return (
    <>
      <ReportMarkdownPanelHeader
        recordId={recordId}
        stockName={stockName}
        stockCode={stockCode}
        reportLanguage={reportLanguage}
        text={text}
        isLoading={isLoading}
        content={content}
        markdownCopyStatus={markdownCopyStatus}
        plainTextCopyStatus={plainTextCopyStatus}
        markdownButtonLabel={markdownButtonLabel}
        plainTextButtonLabel={plainTextButtonLabel}
        onCopyMarkdown={handleCopyMarkdown}
        onCopyPlainText={handleCopyPlainText}
      />

      {isLoading ? (
        <ReportMarkdownPanelLoadingState message={text.loadingReport} />
      ) : error ? (
        <ReportMarkdownPanelErrorState
          error={error}
          dismissText={text.dismiss}
          onRequestClose={onRequestClose}
        />
      ) : (
        <ReportMarkdownBody content={content} />
      )}

      <div className="home-divider mt-6 flex justify-end border-t pt-4">
        <button
          type="button"
          onClick={onRequestClose}
          className="home-surface-button rounded-lg px-4 py-2 text-sm text-secondary-text hover:text-foreground"
        >
          {text.dismiss}
        </button>
      </div>
    </>
  );
};
