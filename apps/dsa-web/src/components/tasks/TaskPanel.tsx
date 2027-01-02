import type React from 'react';
import { useId, useState } from 'react';
import { ChevronDown, RefreshCw } from 'lucide-react';
import { Button, Card, StatusDot } from '../common';
import { DashboardPanelHeader } from '../dashboard';
import { useUiLanguage } from '../../contexts/UiLanguageContext';
import { TaskItem, type TaskPanelProps } from './taskPanelParts';
/**
 * 任务面板组件
 * 显示进行中的分析任务列表
 */
export const TaskPanel: React.FC<TaskPanelProps> = ({
  tasks,
  visible = true,
  title,
  className = '',
  onOpenRunFlow,
  collapsed,
  onCollapsedChange,
}) => {
  const { t } = useUiLanguage();
  const contentId = useId();
  const [internalCollapsed, setInternalCollapsed] = useState(false);
  // 筛选活跃任务（pending / processing / cancel requested）
  const activeTasks = tasks.filter(
    (t) => t.status === 'pending' || t.status === 'processing' || t.status === 'cancel_requested'
  );
  const isCollapsed = collapsed ?? internalCollapsed;

  // 无任务或不可见时不渲染
  if (!visible || activeTasks.length === 0) {
    return null;
  }

  const pendingCount = activeTasks.filter((t) => t.status === 'pending').length;
  const processingCount = activeTasks.filter((t) => t.status === 'processing').length;
  const cancelRequestedCount = activeTasks.filter((t) => t.status === 'cancel_requested').length;
  const averageProgress = processingCount > 0
    ? Math.round(
      activeTasks
        .filter((t) => t.status === 'processing')
        .reduce((total, task) => total + Math.max(0, Math.min(100, task.progress || 0)), 0) / processingCount,
    )
    : 0;

  const handleCollapsedChange = () => {
    const nextCollapsed = !isCollapsed;
    if (collapsed === undefined) {
      setInternalCollapsed(nextCollapsed);
    }
    onCollapsedChange?.(nextCollapsed);
  };

  return (
    <Card
      variant="bordered"
      padding="none"
      className={`home-panel-card shrink-0 overflow-hidden ${className}`}
    >
      <div className="px-3 py-3">
        <DashboardPanelHeader
          className="mb-0"
          title={title ?? t('taskPanel.title')}
          titleClassName="text-sm font-medium"
          leading={(
            <RefreshCw className="h-4 w-4 text-cyan" aria-hidden="true" />
          )}
          headingClassName="items-center"
          actions={(
            <div className="flex items-center gap-1.5">
              <div className="hidden items-center gap-2 text-xs text-muted-text sm:flex">
                {processingCount > 0 && (
                  <span className="flex items-center gap-1">
                    <StatusDot tone="info" pulse className="h-1.5 w-1.5" />
                    {t('taskPanel.processingTasks', { count: processingCount })}
                  </span>
                )}
                {pendingCount > 0 ? (
                  <span className="flex items-center gap-1">
                    <StatusDot tone="neutral" className="h-1.5 w-1.5" />
                    {t('taskPanel.pendingTasks', { count: pendingCount })}
                  </span>
                ) : null}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="xsm"
                className="h-7 w-7 px-0"
                aria-expanded={!isCollapsed}
                aria-controls={contentId}
                aria-label={isCollapsed ? t('taskPanel.expand') : t('taskPanel.collapse')}
                onClick={handleCollapsedChange}
              >
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${isCollapsed ? '-rotate-90' : ''}`}
                  aria-hidden="true"
                />
              </Button>
            </div>
          )}
        />
      </div>

      {isCollapsed ? (
        <div
          id={contentId}
          className="border-t border-subtle px-3 py-2.5 text-xs text-muted-text"
          data-testid="task-panel-collapsed-summary"
        >
          <div className="flex flex-wrap items-center gap-2">
            {processingCount > 0 ? (
              <span>{t('taskPanel.processingTasks', { count: processingCount })}</span>
            ) : null}
            {pendingCount > 0 ? (
              <span>{t('taskPanel.pendingTasks', { count: pendingCount })}</span>
            ) : null}
            {cancelRequestedCount > 0 ? (
              <span>{t('taskPanel.cancelRequestedTasks', { count: cancelRequestedCount })}</span>
            ) : null}
            {processingCount > 0 ? (
              <span>{t('taskPanel.averageProgress', { progress: averageProgress })}</span>
            ) : null}
          </div>
        </div>
      ) : (
        <div id={contentId} className="max-h-64 overflow-y-auto border-t border-subtle p-2">
          <div className="space-y-2">
            {activeTasks.map((task) => (
              <TaskItem key={task.taskId} task={task} onOpenRunFlow={onOpenRunFlow} />
            ))}
          </div>
        </div>
      )}
    </Card>
  );
};

export default TaskPanel;
