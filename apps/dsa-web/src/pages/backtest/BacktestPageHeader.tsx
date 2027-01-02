import type { ParsedApiError } from '../../api/error';
import { ApiErrorAlert } from '../../components/common';
import type { UiLanguage } from '../../i18n/uiText';
import type { BacktestPhaseFilter, BacktestRunResponse } from '../../types/backtest';
import { RunSummary } from './backtestPageComponents';
import { BACKTEST_COMPACT_INPUT_CLASS, BACKTEST_INPUT_CLASS } from './backtestPageUtils';
import type { BacktestText } from './backtestPageUtils';
import type React from 'react';

export interface BacktestPageHeaderProps {
  analysisDateFrom: string;
  analysisDateTo: string;
  codeFilter: string;
  evalDays: string;
  evalDaysEditedRef: React.RefObject<boolean>;
  forceRerun: boolean;
  handleFilter: () => void;
  handleKeyDown: (e: React.KeyboardEvent) => void;
  handleRun: () => Promise<void>;
  handleShowNextDay: () => void;
  isLoadingPerf: boolean;
  isLoadingResults: boolean;
  isNextDayValidation: boolean;
  isRunning: boolean;
  language: UiLanguage;
  phaseFilter: BacktestPhaseFilter;
  phaseFilterOptions: { value: BacktestPhaseFilter; label: string; }[];
  runError: ParsedApiError | null;
  runResult: BacktestRunResponse | null;
  setAnalysisDateFrom: React.Dispatch<React.SetStateAction<string>>;
  setAnalysisDateTo: React.Dispatch<React.SetStateAction<string>>;
  setCodeFilter: React.Dispatch<React.SetStateAction<string>>;
  setEvalDays: React.Dispatch<React.SetStateAction<string>>;
  setForceRerun: React.Dispatch<React.SetStateAction<boolean>>;
  setPhaseFilter: React.Dispatch<React.SetStateAction<BacktestPhaseFilter>>;
  text: BacktestText;
}

export const BacktestPageHeader: React.FC<BacktestPageHeaderProps> = ({
  analysisDateFrom,
  analysisDateTo,
  codeFilter,
  evalDays,
  evalDaysEditedRef,
  forceRerun,
  handleFilter,
  handleKeyDown,
  handleRun,
  handleShowNextDay,
  isLoadingPerf,
  isLoadingResults,
  isNextDayValidation,
  isRunning,
  language,
  phaseFilter,
  phaseFilterOptions,
  runError,
  runResult,
  setAnalysisDateFrom,
  setAnalysisDateTo,
  setCodeFilter,
  setEvalDays,
  setForceRerun,
  setPhaseFilter,
  text,
}) => (
  <header className="flex-shrink-0 border-b border-white/5 px-3 py-3 sm:px-4">
    <div className="flex max-w-5xl flex-wrap items-center gap-2">
      <div className="relative min-w-0 flex-[1_1_220px]">
        <input
          type="text"
          value={codeFilter}
          onChange={(e) => setCodeFilter(e.target.value.toUpperCase())}
          onKeyDown={handleKeyDown}
          placeholder={text.codePlaceholder}
          disabled={isRunning}
          className={BACKTEST_INPUT_CLASS}
        />
      </div>
      <button
        type="button"
        onClick={handleFilter}
        disabled={isLoadingResults}
        className="btn-secondary flex items-center gap-1.5 whitespace-nowrap"
      >
        {text.filter}
      </button>
      <div className="flex items-center gap-2 whitespace-nowrap lg:w-40 lg:justify-between">
        <span className="text-xs text-muted-text">{text.evalWindow}</span>
        <input
          type="number"
          min={1}
          max={120}
          value={evalDays}
          onChange={(e) => {
            evalDaysEditedRef.current = true;
            setEvalDays(e.target.value);
          }}
          onKeyDown={handleKeyDown}
          placeholder="10"
          disabled={isRunning}
          className={`${BACKTEST_COMPACT_INPUT_CLASS} w-24 text-center tabular-nums`}
        />
      </div>
      <div className="flex items-center gap-2 whitespace-nowrap">
        <span className="text-xs text-muted-text">{text.phase}</span>
        <select
          aria-label={text.phase}
          value={phaseFilter}
          onChange={(e) => setPhaseFilter(e.target.value as BacktestPhaseFilter)}
          disabled={isRunning}
          className={`${BACKTEST_COMPACT_INPUT_CLASS} w-28`}
        >
          {phaseFilterOptions.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>
      <div className="flex items-center gap-2 whitespace-nowrap">
        <span className="text-xs text-muted-text">{text.startDate}</span>
        <input
          type="date"
          aria-label={text.startDateAria}
          value={analysisDateFrom}
          onChange={(e) => setAnalysisDateFrom(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isRunning}
          className={`${BACKTEST_COMPACT_INPUT_CLASS} w-40 text-center tabular-nums`}
        />
      </div>
      <div className="flex items-center gap-2 whitespace-nowrap">
        <span className="text-xs text-muted-text">{text.endDate}</span>
        <input
          type="date"
          aria-label={text.endDateAria}
          value={analysisDateTo}
          onChange={(e) => setAnalysisDateTo(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isRunning}
          className={`${BACKTEST_COMPACT_INPUT_CLASS} w-40 text-center tabular-nums`}
        />
      </div>
      <button
        type="button"
        onClick={handleShowNextDay}
        disabled={isLoadingResults || isLoadingPerf}
        className={`backtest-force-btn ${isNextDayValidation ? 'active' : ''}`}
      >
        <span className="dot" />
        {text.oneDayValidation}
      </button>
      <button
        type="button"
        onClick={() => setForceRerun(!forceRerun)}
        disabled={isRunning}
        className={`backtest-force-btn ${forceRerun ? 'active' : ''}`}
      >
        <span className="dot" />
        {text.forceRerun}
      </button>
      <button
        type="button"
        onClick={handleRun}
        disabled={isRunning}
        className="btn-primary flex items-center gap-1.5 whitespace-nowrap"
      >
        {isRunning ? (
          <>
            <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            {text.running}
          </>
        ) : (
          text.runBacktest
        )}
      </button>
    </div>
    {runResult && (
      <div className="mt-2 max-w-4xl">
        <RunSummary data={runResult} language={language} />
      </div>
    )}
    {runError && (
      <ApiErrorAlert error={runError} className="mt-2 max-w-4xl" />
    )}
    <p className="mt-2 text-xs text-muted-text">
      {isNextDayValidation
        ? text.oneDayModeDescription
        : text.windowModeDescription}
    </p>
  </header>
);
