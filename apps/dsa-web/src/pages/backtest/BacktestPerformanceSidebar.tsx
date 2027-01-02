import type React from 'react';
import { EmptyState } from '../../components/common';
import type { UiLanguage } from '../../i18n/uiText';
import type { PerformanceMetrics } from '../../types/backtest';
import { PerformanceCard } from './backtestPageComponents';
import type { BacktestText } from './backtestPageUtils';

export interface BacktestPerformanceSidebarProps {
  codeFilter: string;
  isLoadingPerf: boolean;
  language: UiLanguage;
  overallPerf: PerformanceMetrics | null;
  stockPerf: PerformanceMetrics | null;
  text: BacktestText;
}

export const BacktestPerformanceSidebar: React.FC<BacktestPerformanceSidebarProps> = ({
  codeFilter,
  isLoadingPerf,
  language,
  overallPerf,
  stockPerf,
  text,
}) => (
    <div className="flex max-h-[38vh] flex-col gap-3 overflow-y-auto lg:max-h-none lg:w-60 lg:flex-shrink-0">
      {isLoadingPerf ? (
        <div className="flex items-center justify-center py-8">
          <div className="backtest-spinner sm" />
        </div>
      ) : overallPerf ? (
        <PerformanceCard metrics={overallPerf} title={text.overallPerformance} language={language} />
      ) : (
        <EmptyState
          title={text.noMetricsTitle}
          description={text.noMetricsDescription}
          className="h-full min-h-[12rem] border-dashed bg-card/45 shadow-none"
        />
      )}

      {stockPerf && (
        <PerformanceCard metrics={stockPerf} title={`${stockPerf.code || codeFilter}`} language={language} />
      )}
    </div>
);
