import type React from 'react';
import { useRef, useState } from 'react';
import { History, X } from 'lucide-react';
import { useUiLanguage } from '../../contexts/UiLanguageContext';
import { type DailyHistoryPanelProps, DailyHistoryList } from './dailyHistoryPanelParts';
/**
 * 首页历史区「日期回看」面板（issue #1661，G1a 方案一）。
 * 日期口径 = 北京时间（Asia/Shanghai）的分析生成日期；同股同日多份取最新一份
 * （analysis_count 标注份数，逐份下钻留待下期）；列表按日期 key 重挂载 +
 * AbortController 守卫竞态；只读，无删除/写操作入口。
 */
const DailyHistoryPanel: React.FC<DailyHistoryPanelProps> = ({
  selectedRecordId = null,
  onSelectRecord,
  dateKey: controlledDateKey,
  onDateKeyChange,
  scrollMemory: controlledScrollMemory,
  marketReviewEntry = null,
  className = '',
}) => {
  const { t } = useUiLanguage();
  // issue #2789：默认不按日期筛选（空串 = 全量历史倒序），日期变为可选过滤器
  const [internalDateKey, setInternalDateKey] = useState('');
  const dateKey = controlledDateKey ?? internalDateKey;
  const internalScrollMemory = useRef<Record<string, number>>({});
  const scrollMemory = controlledScrollMemory ?? internalScrollMemory;

  const changeDate = (nextDateKey: string) => {
    setInternalDateKey(nextDateKey);
    onDateKeyChange?.(nextDateKey);
  };

  return (
    <div data-testid="daily-history-panel" className={`flex min-h-0 flex-col gap-2 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <label className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-secondary-text">
          <History className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          {t('historyDaily.dateLabel')}
        </label>
        <div className="flex items-center gap-1">
          <input
            type="date"
            data-testid="daily-history-date-input"
            value={dateKey}
            onChange={(event) => {
              // 空值（浏览器日期控件清除）同样回到全量视图
              changeDate(event.target.value);
            }}
            aria-label={t('historyDaily.dateLabel')}
            className="h-8 rounded-lg border border-subtle bg-base/40 px-2 text-xs text-foreground focus:border-primary/50 focus:outline-none"
          />
          {dateKey ? (
            <button
              type="button"
              data-testid="daily-history-date-clear"
              onClick={() => changeDate('')}
              aria-label={t('historyDaily.clearDate')}
              title={t('historyDaily.clearDate')}
              className="h-8 shrink-0 cursor-pointer rounded-lg border border-subtle bg-base/40 px-2 text-xs text-muted-text transition-colors hover:text-foreground focus:border-primary/50 focus:outline-none"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>
      <p className="text-[10px] leading-snug text-muted-text">{t('historyDaily.tzHint')}</p>
      {marketReviewEntry ? (
        <button
          type="button"
          data-testid={`daily-history-market-entry-${marketReviewEntry.id}`}
          aria-pressed={selectedRecordId === marketReviewEntry.id}
          className={`home-subpanel flex min-w-0 w-full cursor-pointer items-center gap-2 px-3 py-2 text-left transition-colors ${
            selectedRecordId === marketReviewEntry.id ? 'home-subpanel-selected' : ''
          }`}
          onClick={() => onSelectRecord(marketReviewEntry.id)}
        >
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
            {marketReviewEntry.name}
          </span>
          {marketReviewEntry.createdAt ? (
            <span className="shrink-0 font-mono text-[11px] text-muted-text">
              {marketReviewEntry.createdAt.slice(0, 10)}
            </span>
          ) : null}
        </button>
      ) : null}
      <DailyHistoryList
        // 按日期 key 重挂载：状态初始化即重置，旧日期的迟到响应落在新挂载之外，天然隔离
        key={dateKey}
        dateKey={dateKey}
        selectedRecordId={selectedRecordId}
        onSelectRecord={onSelectRecord}
        scrollMemory={scrollMemory}
        className="flex-1"
      />
    </div>
  );
};
export default DailyHistoryPanel;
