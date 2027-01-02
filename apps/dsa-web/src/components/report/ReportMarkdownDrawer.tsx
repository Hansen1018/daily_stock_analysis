import type React from 'react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getReportText, normalizeReportLanguage } from '../../utils/reportLanguage';
import { Drawer } from '../common/Drawer';
import { type ReportMarkdownDrawerProps, ReportMarkdownDrawerErrorBoundary, ReportMarkdownLoadingState, ReportMarkdownChunkErrorState } from './reportMarkdownDrawerParts';
export const ReportMarkdownDrawer: React.FC<ReportMarkdownDrawerProps> = ({
  recordId,
  stockName,
  stockCode,
  onClose,
  reportLanguage = 'zh',
}) => {
  const [isOpen, setIsOpen] = useState(true);
  const text = getReportText(normalizeReportLanguage(reportLanguage));
  const closeTimerRef = useRef<number | null>(null);
  const isClosingRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const LazyReportMarkdownPanel = useMemo(
    () => lazy(() => import('./ReportMarkdownPanel').then((m) => ({ default: m.ReportMarkdownPanel }))),
    [],
  );

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
      onCloseRef.current();
    }
  }, []);

  const handleClose = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    setIsOpen(false);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onCloseRef.current();
    }, 300);
  }, []);

  return (
    <Drawer
      isOpen={isOpen}
      onClose={handleClose}
      width="max-w-3xl"
      zIndex={100}
      backdropClassName="bg-background/56 backdrop-blur-[2px]"
    >
      <ReportMarkdownDrawerErrorBoundary
        resetKey={recordId}
        fallback={(
          <ReportMarkdownChunkErrorState
            message={text.loadReportFailed}
            dismissText={text.dismiss}
            onRequestClose={handleClose}
          />
        )}
      >
        <Suspense fallback={<ReportMarkdownLoadingState message={text.loadingReport} />}>
          <LazyReportMarkdownPanel
            recordId={recordId}
            stockName={stockName}
            stockCode={stockCode}
            reportLanguage={reportLanguage}
            onRequestClose={handleClose}
          />
        </Suspense>
      </ReportMarkdownDrawerErrorBoundary>
    </Drawer>
  );
};
