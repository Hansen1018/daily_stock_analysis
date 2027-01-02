import type { ParsedApiError } from '../../api/error';
import { ApiErrorAlert, InlineAlert, PageHeader } from '../../components/common';
import type { RuleTestFeedback } from './alertsPageUtils';
import type React from 'react';

export interface AlertsPageHeaderProps {
  createError: ParsedApiError | null;
  createSuccess: string | null;
  rulesError: ParsedApiError | null;
  ruleSources: { legacyConfigured: number; legacyEffective: number; } | null | undefined;
  setCreateError: React.Dispatch<React.SetStateAction<ParsedApiError | null>>;
  setCreateSuccess: React.Dispatch<React.SetStateAction<string | null>>;
  setRulesError: React.Dispatch<React.SetStateAction<ParsedApiError | null>>;
  setTestFeedback: React.Dispatch<React.SetStateAction<Record<number, RuleTestFeedback>>>;
  testFeedback: Record<number, RuleTestFeedback>;
}

export const AlertsPageHeader: React.FC<AlertsPageHeaderProps> = ({
  createError,
  createSuccess,
  rulesError,
  ruleSources,
  setCreateError,
  setCreateSuccess,
  setRulesError,
  setTestFeedback,
  testFeedback,
}) => (
  <>
  <PageHeader
    eyebrow="Alert Center"
    title="告警中心"
    description="管理事件告警、日线技术指标、自选股、持仓/账户联动和大盘红绿灯规则，执行一次性测试，并查看后台评估任务记录的触发历史。"
  />

  {createError ? <ApiErrorAlert error={createError} onDismiss={() => setCreateError(null)} /> : null}
  {createSuccess ? (
    <InlineAlert
      title="创建成功"
      message={createSuccess}
      variant="success"
      action={(
        <button type="button" className="text-sm underline" onClick={() => setCreateSuccess(null)}>
          关闭
        </button>
      )}
    />
  ) : null}
  {rulesError ? <ApiErrorAlert error={rulesError} onDismiss={() => setRulesError(null)} /> : null}
  {Object.entries(testFeedback).map(([ruleIdStr, feedback]) => {
    const targetRuleId = Number(ruleIdStr);
    const dismissFeedback = () => {
      setTestFeedback((previous) => {
        if (!(targetRuleId in previous)) return previous;
        const next = { ...previous };
        delete next[targetRuleId];
        return next;
      });
    };
    if (feedback.kind === 'warning') {
      return (
        <InlineAlert
          key={`test-feedback-${ruleIdStr}`}
          title={feedback.title}
          message={feedback.message}
          variant="warning"
          action={(
            <button type="button" className="text-sm underline" onClick={dismissFeedback}>
              关闭
            </button>
          )}
        />
      );
    }
    return (
      <ApiErrorAlert
        key={`test-feedback-${ruleIdStr}`}
        error={feedback.error}
        onDismiss={dismissFeedback}
      />
    );
  })}
  {!rulesError && ruleSources && ruleSources.legacyConfigured > 0 ? (
    <InlineAlert
      title="存在环境变量告警规则"
      variant="warning"
      message={`环境变量配置了 ${ruleSources.legacyConfigured} 条有效规则，按当前启用的页面规则去重后有 ${ruleSources.legacyEffective} 条可供后台轮询。此数量不受页面筛选影响，也不表示后台轮询已启动。页面仅管理数据库规则；删除或禁用页面规则不会停用环境规则。若需停用，请在部署配置中修改 AGENT_EVENT_ALERT_RULES_JSON 并重新加载配置。`}
    />
  ) : null}
  </>
);
