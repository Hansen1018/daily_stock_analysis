import { AlertRuleForm } from '../../components/alerts/AlertRuleForm';
import { AlertRuleList } from '../../components/alerts/AlertRuleList';
import type { AlertRuleBusyAction, AlertRuleEnabledFilter, AlertTypeFilter } from '../../components/alerts/AlertRuleList';
import { InlineAlert } from '../../components/common';
import type { AlertRuleCreateRequest, AlertRuleItem, AlertRuleTestResponse } from '../../types/alerts';
import { renderTestResultMessage } from './alertsPageComponents';
import { PAGE_SIZE, testVariant } from './alertsPageUtils';
import type React from 'react';

export interface AlertsPageRuleColumnsProps {
  alertTypeFilter: AlertTypeFilter;
  busyRules: Record<number, AlertRuleBusyAction>;
  createLoading: boolean;
  enabledFilter: AlertRuleEnabledFilter;
  handleCreateRule: (payload: AlertRuleCreateRequest) => Promise<boolean>;
  handleDeleteRule: (rule: AlertRuleItem) => Promise<void>;
  handleTestRule: (rule: AlertRuleItem) => Promise<void>;
  handleToggleEnabled: (rule: AlertRuleItem) => Promise<void>;
  rules: AlertRuleItem[];
  rulesLoading: boolean;
  rulesPage: number;
  rulesTotal: number;
  setAlertTypeFilter: React.Dispatch<React.SetStateAction<AlertTypeFilter>>;
  setEnabledFilter: React.Dispatch<React.SetStateAction<AlertRuleEnabledFilter>>;
  setRulesPage: React.Dispatch<React.SetStateAction<number>>;
  testResult: { ruleId: number; response: AlertRuleTestResponse; } | null;
}

export const AlertsPageRuleColumns: React.FC<AlertsPageRuleColumnsProps> = ({
  alertTypeFilter,
  busyRules,
  createLoading,
  enabledFilter,
  handleCreateRule,
  handleDeleteRule,
  handleTestRule,
  handleToggleEnabled,
  rules,
  rulesLoading,
  rulesPage,
  rulesTotal,
  setAlertTypeFilter,
  setEnabledFilter,
  setRulesPage,
  testResult,
}) => (
  <div className="grid items-stretch gap-5 xl:grid-cols-[380px_minmax(0,1fr)]">
    <AlertRuleForm onSubmit={handleCreateRule} isSubmitting={createLoading} />
    <div className="flex h-full min-h-0 flex-col gap-4">
      <AlertRuleList
        className="flex h-full min-h-0 flex-col"
        rules={rules}
        total={rulesTotal}
        page={rulesPage}
        pageSize={PAGE_SIZE}
        isLoading={rulesLoading}
        enabledFilter={enabledFilter}
        alertTypeFilter={alertTypeFilter}
        onEnabledFilterChange={(value) => {
          setEnabledFilter(value);
          setRulesPage(1);
        }}
        onAlertTypeFilterChange={(value) => {
          setAlertTypeFilter(value);
          setRulesPage(1);
        }}
        onPageChange={setRulesPage}
        onToggleEnabled={(rule) => void handleToggleEnabled(rule)}
        onDelete={(rule) => void handleDeleteRule(rule)}
        onTest={(rule) => void handleTestRule(rule)}
        busyRules={busyRules}
      />
      {testResult ? (
        <InlineAlert
          title="测试结果"
          variant={testVariant(testResult.response)}
          message={renderTestResultMessage(testResult.response)}
        />
      ) : null}
    </div>
  </div>
);
