import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { alertsApi } from '../api/alerts';
import type { ParsedApiError } from '../api/error';
import { getParsedApiError } from '../api/error';
import { type AlertRuleBusyAction, type AlertRuleEnabledFilter, type AlertTypeFilter } from '../components/alerts/AlertRuleList';
import { AppPage } from '../components/common';
import type { AlertNotificationItem, AlertRuleCreateRequest, AlertRuleItem, AlertRuleListResponse, AlertRuleTestResponse, AlertTriggerItem } from '../types/alerts';
import { PAGE_SIZE, enabledFilterToQuery, alertTypeFilterToQuery, type RuleTestFeedback, buildOutOfOrderTestFeedback } from './alerts/alertsPageUtils';
import { AlertsPageHeader } from './alerts/AlertsPageHeader';
import { AlertsPageRuleColumns } from './alerts/AlertsPageRuleColumns';
import { AlertsPageTriggerHistory } from './alerts/AlertsPageTriggerHistory';
import { AlertsPageNotifications } from './alerts/AlertsPageNotifications';


const AlertsPage: React.FC = () => {
  useEffect(() => {
    document.title = '告警中心 - DSA';
  }, []);

  const [rules, setRules] = useState<AlertRuleItem[]>([]);
  const [rulesTotal, setRulesTotal] = useState(0);
  const [ruleSources, setRuleSources] = useState<AlertRuleListResponse['ruleSources']>(null);
  const [rulesPage, setRulesPage] = useState(1);
  const [enabledFilter, setEnabledFilter] = useState<AlertRuleEnabledFilter>('all');
  const [alertTypeFilter, setAlertTypeFilter] = useState<AlertTypeFilter>('all');
  const [rulesLoading, setRulesLoading] = useState(false);
  const [rulesError, setRulesError] = useState<ParsedApiError | null>(null);
  const [rulesLoaded, setRulesLoaded] = useState(false);
  const [rulesRefreshKey, setRulesRefreshKey] = useState(0);

  const [triggers, setTriggers] = useState<AlertTriggerItem[]>([]);
  const [triggersLoading, setTriggersLoading] = useState(false);
  const [triggersError, setTriggersError] = useState<ParsedApiError | null>(null);

  const [notifications, setNotifications] = useState<AlertNotificationItem[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState<ParsedApiError | null>(null);

  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState<ParsedApiError | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);
  const [busyRules, setBusyRules] = useState<Record<number, AlertRuleBusyAction>>({});
  const [testResult, setTestResult] = useState<{ ruleId: number; response: AlertRuleTestResponse } | null>(null);
  const [testFeedback, setTestFeedback] = useState<Record<number, RuleTestFeedback>>({});
  const mountedRef = useRef(true);
  const rulesRequestIdRef = useRef(0);
  const triggersRequestIdRef = useRef(0);
  const notificationsRequestIdRef = useRef(0);
  const testRequestIdRef = useRef(0);
  const activeTestRuleIdRef = useRef<number | null>(null);
  const ruleTestEpochRef = useRef<Record<number, number>>({});
  const createInFlightRef = useRef(false);
  const busyRuleIdsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      rulesRequestIdRef.current += 1;
      triggersRequestIdRef.current += 1;
      notificationsRequestIdRef.current += 1;
      testRequestIdRef.current += 1;
      activeTestRuleIdRef.current = null;
      ruleTestEpochRef.current = {};
      busyRuleIdsRef.current = new Set();
    };
  }, []);

  const setRuleBusy = useCallback((ruleId: number, action: AlertRuleBusyAction) => {
    busyRuleIdsRef.current.add(ruleId);
    setBusyRules((previous) => ({ ...previous, [ruleId]: action }));
  }, []);

  const clearRuleBusy = useCallback((ruleId: number) => {
    busyRuleIdsRef.current.delete(ruleId);
    if (!mountedRef.current) return;
    setBusyRules((previous) => {
      if (!(ruleId in previous)) return previous;
      const next = { ...previous };
      delete next[ruleId];
      return next;
    });
  }, []);

  const loadRules = useCallback(async () => {
    const requestId = rulesRequestIdRef.current + 1;
    rulesRequestIdRef.current = requestId;
    const isLatestRequest = () => mountedRef.current && rulesRequestIdRef.current === requestId;
    const requestedPage = rulesPage;
    const baseQuery = {
      enabled: enabledFilterToQuery(enabledFilter),
      alertType: alertTypeFilterToQuery(alertTypeFilter),
      pageSize: PAGE_SIZE,
    };
    setRulesLoading(true);
    try {
      let response = await alertsApi.listRules({ ...baseQuery, page: requestedPage });
      if (!isLatestRequest()) return null;
      const lastPage = Math.max(1, Math.ceil(response.total / PAGE_SIZE));
      if (response.items.length === 0 && response.total > 0 && requestedPage > lastPage) {
        setRulesPage(lastPage);
        response = await alertsApi.listRules({ ...baseQuery, page: lastPage });
        if (!isLatestRequest()) return null;
      }
      setRules(response.items);
      setRulesTotal(response.total);
      setRuleSources(response.ruleSources ?? null);
      setRulesError(null);
      setRulesLoaded(true);
      return response;
    } catch (error) {
      if (!isLatestRequest()) return null;
      setRulesError(getParsedApiError(error));
      return null;
    } finally {
      if (isLatestRequest()) {
        setRulesLoading(false);
      }
    }
  }, [alertTypeFilter, enabledFilter, rulesPage]);

  const loadTriggers = useCallback(async () => {
    const requestId = triggersRequestIdRef.current + 1;
    triggersRequestIdRef.current = requestId;
    const isLatestRequest = () => mountedRef.current && triggersRequestIdRef.current === requestId;
    setTriggersLoading(true);
    try {
      const response = await alertsApi.listTriggers({ page: 1, pageSize: PAGE_SIZE });
      if (!isLatestRequest()) return;
      setTriggers(response.items);
      setTriggersError(null);
    } catch (error) {
      if (!isLatestRequest()) return;
      setTriggersError(getParsedApiError(error));
    } finally {
      if (isLatestRequest()) {
        setTriggersLoading(false);
      }
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    const requestId = notificationsRequestIdRef.current + 1;
    notificationsRequestIdRef.current = requestId;
    const isLatestRequest = () => mountedRef.current && notificationsRequestIdRef.current === requestId;
    setNotificationsLoading(true);
    try {
      const response = await alertsApi.listNotifications({ page: 1, pageSize: PAGE_SIZE });
      if (!isLatestRequest()) return;
      setNotifications(response.items);
      setNotificationsError(null);
    } catch (error) {
      if (!isLatestRequest()) return;
      setNotificationsError(getParsedApiError(error));
    } finally {
      if (isLatestRequest()) {
        setNotificationsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadRules();
  }, [loadRules, rulesRefreshKey]);

  useEffect(() => {
    if (!rulesLoaded) return;
    void loadTriggers();
    void loadNotifications();
  }, [loadNotifications, loadTriggers, rulesLoaded]);

  const handleCreateRule = async (payload: AlertRuleCreateRequest) => {
    if (createInFlightRef.current) return false;
    createInFlightRef.current = true;
    setCreateLoading(true);
    setCreateError(null);
    setCreateSuccess(null);
    try {
      const created = await alertsApi.createRule(payload);
      if (!mountedRef.current) return false;
      setCreateSuccess(`已创建告警规则「${created.name}」`);
      setRulesPage(1);
      setRulesRefreshKey((value) => value + 1);
      return true;
    } catch (error) {
      if (!mountedRef.current) return false;
      setCreateError(getParsedApiError(error));
      return false;
    } finally {
      createInFlightRef.current = false;
      if (mountedRef.current) {
        setCreateLoading(false);
      }
    }
  };

  const handleToggleEnabled = async (rule: AlertRuleItem) => {
    if (busyRuleIdsRef.current.has(rule.id)) return;
    setRuleBusy(rule.id, 'toggle');
    try {
      if (rule.enabled) {
        await alertsApi.disableRule(rule.id);
      } else {
        await alertsApi.enableRule(rule.id);
      }
      if (!mountedRef.current) return;
      setRulesRefreshKey((value) => value + 1);
    } catch (error) {
      if (!mountedRef.current) return;
      setRulesError(getParsedApiError(error));
    } finally {
      clearRuleBusy(rule.id);
    }
  };

  const handleDeleteRule = async (rule: AlertRuleItem) => {
    if (busyRuleIdsRef.current.has(rule.id)) return;
    setRuleBusy(rule.id, 'delete');
    try {
      await alertsApi.deleteRule(rule.id);
      if (!mountedRef.current) return;
      ruleTestEpochRef.current[rule.id] = (ruleTestEpochRef.current[rule.id] ?? 0) + 1;
      if (activeTestRuleIdRef.current === rule.id) {
        testRequestIdRef.current += 1;
        activeTestRuleIdRef.current = null;
      }
      setTestResult((current) => (current?.ruleId === rule.id ? null : current));
      setTestFeedback((previous) => {
        if (!(rule.id in previous)) return previous;
        const next = { ...previous };
        delete next[rule.id];
        return next;
      });
      setRulesRefreshKey((value) => value + 1);
    } catch (error) {
      if (!mountedRef.current) return;
      setRulesError(getParsedApiError(error));
    } finally {
      clearRuleBusy(rule.id);
    }
  };

  const handleTestRule = async (rule: AlertRuleItem) => {
    if (busyRuleIdsRef.current.has(rule.id)) return;
    const requestId = testRequestIdRef.current + 1;
    testRequestIdRef.current = requestId;
    const ruleEpoch = (ruleTestEpochRef.current[rule.id] ?? 0) + 1;
    ruleTestEpochRef.current[rule.id] = ruleEpoch;
    activeTestRuleIdRef.current = rule.id;
    setRuleBusy(rule.id, 'test');
    setTestResult(null);
    setTestFeedback((previous) => {
      if (!(rule.id in previous)) return previous;
      const next = { ...previous };
      delete next[rule.id];
      return next;
    });
    try {
      const result = await alertsApi.testRule(rule.id);
      if (!mountedRef.current || ruleTestEpochRef.current[rule.id] !== ruleEpoch) {
        return;
      }
      if (testRequestIdRef.current !== requestId) {
        const feedback = buildOutOfOrderTestFeedback(rule, result);
        if (feedback) {
          setTestFeedback((previous) => ({
            ...previous,
            [rule.id]: feedback,
          }));
        }
        return;
      }
      setTestResult({ ruleId: rule.id, response: result });
    } catch (error) {
      if (!mountedRef.current || ruleTestEpochRef.current[rule.id] !== ruleEpoch) return;
      const parsedError = getParsedApiError(error);
      setTestFeedback((previous) => ({
        ...previous,
        [rule.id]: { kind: 'error', error: parsedError },
      }));
    } finally {
      if (testRequestIdRef.current === requestId) {
        activeTestRuleIdRef.current = null;
      }
      clearRuleBusy(rule.id);
    }
  };

  return (
    <AppPage className="space-y-5">
      <AlertsPageHeader
        createError={createError}
        createSuccess={createSuccess}
        rulesError={rulesError}
        ruleSources={ruleSources}
        setCreateError={setCreateError}
        setCreateSuccess={setCreateSuccess}
        setRulesError={setRulesError}
        setTestFeedback={setTestFeedback}
        testFeedback={testFeedback}
      />

      <AlertsPageRuleColumns
        alertTypeFilter={alertTypeFilter}
        busyRules={busyRules}
        createLoading={createLoading}
        enabledFilter={enabledFilter}
        handleCreateRule={handleCreateRule}
        handleDeleteRule={handleDeleteRule}
        handleTestRule={handleTestRule}
        handleToggleEnabled={handleToggleEnabled}
        rules={rules}
        rulesLoading={rulesLoading}
        rulesPage={rulesPage}
        rulesTotal={rulesTotal}
        setAlertTypeFilter={setAlertTypeFilter}
        setEnabledFilter={setEnabledFilter}
        setRulesPage={setRulesPage}
        testResult={testResult}
      />

      <AlertsPageTriggerHistory
        setTriggersError={setTriggersError}
        triggers={triggers}
        triggersError={triggersError}
        triggersLoading={triggersLoading}
      />

      <AlertsPageNotifications
        notifications={notifications}
        notificationsError={notificationsError}
        notificationsLoading={notificationsLoading}
        setNotificationsError={setNotificationsError}
      />
    </AppPage>
  );
};

export default AlertsPage;
