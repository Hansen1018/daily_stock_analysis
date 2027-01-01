import type React from 'react';
import type { UseWatchlistReturn } from '../../hooks/useWatchlist';
import type { AnalysisReport, StockBarItem, TaskInfo } from '../../types/analysis';
import { HomeStockWorkspace, type HomeWatchlistRow, type HomeWorkspaceTab, type WatchlistAnalyzeMode } from '../../components/watchlist/HomeStockWorkspace';
import { TaskPanel } from '../../components/tasks';
import type { BatchAnalyzeStatus } from './homePageUtils';

export interface HomePageSidebarProps {
  activeTasks: TaskInfo[];
  openTaskRunFlow: (task: TaskInfo) => void;
  isTaskPanelCollapsed: boolean;
  handleTaskPanelCollapsedChange: (collapsed: boolean) => void;
  sidebarWorkspaceTab: HomeWorkspaceTab;
  setSidebarWorkspaceTab: React.Dispatch<React.SetStateAction<HomeWorkspaceTab>>;
  watchlistRows: HomeWatchlistRow[];
  watchlistState: UseWatchlistReturn;
  isStockIndexReady: boolean;
  handleRefreshWatchlist: () => Promise<void>;
  handleAnalyzeWatchlist: (mode: WatchlistAnalyzeMode) => Promise<void>;
  isBatchAnalyzingWatchlist: boolean;
  batchAnalyzeStatus: BatchAnalyzeStatus;
  todayAnalysisItems: StockBarItem[];
  isLoadingTodayAnalysisItems: boolean;
  todayAnalysisLoadFailed: boolean;
  watchlistAnalyzedTodayCount: number;
  selectedReport: AnalysisReport | null;
  handleHistoryItemClick: (recordId: number) => void;
  dailyHistoryDate: string;
  setDailyHistoryDate: React.Dispatch<React.SetStateAction<string>>;
  dailyHistoryScrollMemory: React.RefObject<Record<string, number>>;
  marketReviewEntry: { id: number; name: string; createdAt: string } | null;
}

export const HomePageSidebar: React.FC<HomePageSidebarProps> = ({
  activeTasks,
  openTaskRunFlow,
  isTaskPanelCollapsed,
  handleTaskPanelCollapsedChange,
  sidebarWorkspaceTab,
  setSidebarWorkspaceTab,
  watchlistRows,
  watchlistState,
  isStockIndexReady,
  handleRefreshWatchlist,
  handleAnalyzeWatchlist,
  isBatchAnalyzingWatchlist,
  batchAnalyzeStatus,
  todayAnalysisItems,
  isLoadingTodayAnalysisItems,
  todayAnalysisLoadFailed,
  watchlistAnalyzedTodayCount,
  selectedReport,
  handleHistoryItemClick,
  dailyHistoryDate,
  setDailyHistoryDate,
  dailyHistoryScrollMemory,
  marketReviewEntry,
}) => (
      <div className="flex h-full min-h-0 flex-col gap-2 overflow-hidden">
        <TaskPanel
          tasks={activeTasks}
          onOpenRunFlow={openTaskRunFlow}
          collapsed={isTaskPanelCollapsed}
          onCollapsedChange={handleTaskPanelCollapsedChange}
        />
        <HomeStockWorkspace
          activeTab={sidebarWorkspaceTab}
          onTabChange={setSidebarWorkspaceTab}
          watchlistRows={watchlistRows}
          watchlistLoading={watchlistState.isLoading || !isStockIndexReady}
          watchlistActioning={watchlistState.isActioning}
          watchlistMessage={watchlistState.actionMessage}
          onAddToWatchlist={watchlistState.addToWatchlist}
          onRemoveFromWatchlist={watchlistState.removeFromWatchlist}
          onRefreshWatchlist={handleRefreshWatchlist}
          onAnalyzeWatchlist={handleAnalyzeWatchlist}
          isBatchAnalyzing={isBatchAnalyzingWatchlist}
          batchStatus={batchAnalyzeStatus}
          todayItems={todayAnalysisItems}
          isLoadingTodayItems={isLoadingTodayAnalysisItems}
          todayLoadError={todayAnalysisLoadFailed}
          watchlistAnalyzedTodayCount={watchlistAnalyzedTodayCount}
          selectedStockCode={selectedReport?.meta.stockCode}
          selectedAssetType={selectedReport?.meta.assetType ?? null}
          selectedRecordId={selectedReport?.meta.id}
          onHistoryItemClick={handleHistoryItemClick}
          dailyHistoryDate={dailyHistoryDate}
          onDailyHistoryDateChange={setDailyHistoryDate}
          dailyHistoryScrollMemory={dailyHistoryScrollMemory}
          marketReviewEntry={marketReviewEntry}
          className="flex-1"
        />
      </div>
);
