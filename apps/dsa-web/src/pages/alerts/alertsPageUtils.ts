import { createParsedApiError } from '../../api/error';
import type { ParsedApiError } from '../../api/error';
import type { AlertRuleEnabledFilter, AlertTypeFilter } from '../../components/alerts/AlertRuleList';
import type { AlertNotificationItem, AlertRuleItem, AlertRuleTargetResult, AlertRuleTestResponse, AlertType } from '../../types/alerts';

export const PAGE_SIZE = 20;
export function enabledFilterToQuery(value: AlertRuleEnabledFilter): boolean | undefined {
  if (value === 'enabled') return true;
  if (value === 'disabled') return false;
  return undefined;
}
export function alertTypeFilterToQuery(value: AlertTypeFilter): AlertType | undefined {
  return value === 'all' ? undefined : value;
}
export function testVariant(result: AlertRuleTestResponse): 'success' | 'warning' | 'danger' {
  if (result.status === 'evaluation_error') return 'danger';
  return result.triggered ? 'success' : 'warning';
}
export type RuleTestFeedback =
  | { kind: 'error'; error: ParsedApiError }
  | { kind: 'warning'; title: string; message: string };
export function isFailedTarget(item: AlertRuleTargetResult): boolean {
  return item.status === 'evaluation_error' || item.recordStatus === 'failed';
}
export function isDegradedTarget(item: AlertRuleTargetResult): boolean {
  return item.recordStatus === 'degraded' || (item.status as string) === 'degraded';
}
export function isSkippedTarget(item: AlertRuleTargetResult): boolean {
  return item.recordStatus === 'skipped' || (item.status as string) === 'skipped';
}
export function formatTargetDiagnostics(items: AlertRuleTargetResult[]): string {
  return items
    .map((item) => `${item.displayTarget ?? item.target}: ${item.message || item.recordStatus || item.status}`)
    .join('；');
}
export function buildOutOfOrderTestFeedback(
  rule: AlertRuleItem,
  result: AlertRuleTestResponse,
): RuleTestFeedback | null {
  const targetResults = result.targetResults ?? [];
  const failedTargets = targetResults.filter(isFailedTarget);
  const degradedTargets = targetResults.filter(isDegradedTarget);
  const skippedTargets = targetResults.filter(isSkippedTarget);
  const isTruncated = result.evaluatedCount != null && result.evaluatedCount > targetResults.length;
  const legacyFailedMatch =
    result.failedCount == null && isTruncated
      ? /\b([1-9]\d*)\s+failed\b/i.exec(result.message ?? '')
      : null;
  const failedCount = Math.max(
    result.failedCount ?? (legacyFailedMatch ? Number(legacyFailedMatch[1]) : 0),
    failedTargets.length,
  );
  const degradedCount = Math.max(result.degradedCount ?? 0, degradedTargets.length);
  const skippedCount = Math.max(result.skippedCount ?? 0, skippedTargets.length);
  const isMultiTarget = (result.evaluatedCount ?? targetResults.length) > 1;

  if (result.status === 'evaluation_error') {
    const failedDetails = isMultiTarget ? formatTargetDiagnostics(failedTargets) : '';
    const hiddenFailedCount = isMultiTarget ? Math.max(0, failedCount - failedTargets.length) : 0;
    const hiddenNote = hiddenFailedCount > 0
      ? (failedTargets.length > 0
        ? `另有 ${hiddenFailedCount} 个标的评估失败（超出展示上限未逐条列出）`
        : `共 ${failedCount} 个标的评估失败（超出展示上限未逐条列出）`)
      : '';
    const combinedMessage = [result.message, failedDetails, hiddenNote].filter(Boolean).join('；');
    return {
      kind: 'error',
      error: createParsedApiError({
        title: `规则「${rule.name}」测试失败`,
        message: combinedMessage || '规则测试评估失败',
        rawMessage: combinedMessage || undefined,
        category: 'unknown',
      }),
    };
  }

  if (failedCount > 0) {
    const failedDetails = formatTargetDiagnostics(failedTargets);
    const hiddenFailedCount = isMultiTarget ? Math.max(0, failedCount - failedTargets.length) : 0;
    const hiddenNote = hiddenFailedCount > 0
      ? (failedTargets.length > 0
        ? `另有 ${hiddenFailedCount} 个标的评估失败（超出展示上限未逐条列出）`
        : `共 ${failedCount} 个标的评估失败（超出展示上限未逐条列出）`)
      : '';
    const combinedMessage = [result.message, failedDetails, hiddenNote].filter(Boolean).join('；');
    return {
      kind: 'error',
      error: createParsedApiError({
        title: isMultiTarget ? `规则「${rule.name}」部分标的测试失败` : `规则「${rule.name}」测试失败`,
        message: combinedMessage || failedDetails || '部分标的测试评估失败',
        rawMessage: combinedMessage || undefined,
        category: 'unknown',
      }),
    };
  }

  const topLevelStatus = result.status as string;
  if (degradedCount > 0 || skippedCount > 0 || topLevelStatus === 'skipped' || topLevelStatus === 'degraded') {
    const diagnosticTargets = [...degradedTargets, ...skippedTargets];
    const totalDiagnosticCount = degradedCount + skippedCount;
    if (!isMultiTarget) {
      const baseMessage = result.message?.trim();
      const singleTargetMessage = diagnosticTargets[0]?.message?.trim();
      const messageParts: string[] = [];
      if (baseMessage) {
        messageParts.push(baseMessage);
      }
      if (singleTargetMessage && (!baseMessage || !baseMessage.includes(singleTargetMessage))) {
        messageParts.push(singleTargetMessage);
      }
      const isDegradedOnly =
        (degradedCount > 0 || topLevelStatus === 'degraded')
        && skippedCount === 0
        && topLevelStatus !== 'skipped';
      const fallbackMessage = isDegradedOnly ? '规则测试数据降级，未完成评估' : '规则测试已跳过，未完成评估';
      return {
        kind: 'warning',
        title: isDegradedOnly ? `规则「${rule.name}」测试数据降级` : `规则「${rule.name}」测试未评估`,
        message: messageParts.join('；') || fallbackMessage,
      };
    }

    const diagnosticDetails = formatTargetDiagnostics(diagnosticTargets);
    const hiddenDiagnosticCount = Math.max(0, totalDiagnosticCount - diagnosticTargets.length);
    const hiddenNote = hiddenDiagnosticCount > 0
      ? (diagnosticTargets.length > 0
        ? `另有 ${hiddenDiagnosticCount} 个标的降级或跳过（超出展示上限未逐条列出）`
        : `共 ${totalDiagnosticCount} 个标的降级或跳过（超出展示上限未逐条列出）`)
      : '';
    const combinedMessage = [result.message, diagnosticDetails, hiddenNote].filter(Boolean).join('；');
    return {
      kind: 'warning',
      title: `规则「${rule.name}」部分标的未完成评估`,
      message: combinedMessage || diagnosticDetails || '部分标的未完成评估',
    };
  }

  return null;
}
export const notificationChannelLabel: Record<string, string> = {
  __cooldown__: '业务冷却',
  __cooldown_read_failed__: '冷却读取失败',
  __noise_suppressed__: '通知降噪',
  __no_channel__: '无可用渠道',
  __dispatch__: '通知调度',
  __context__: '会话渠道',
};
export function formatNotificationChannel(channel: string): string {
  return notificationChannelLabel[channel] ?? channel;
}
export function formatNotificationStatus(notification: AlertNotificationItem): string {
  if (notification.success) return '成功';
  if (notification.errorCode === 'cooldown_active') return '冷却抑制';
  if (notification.errorCode === 'cooldown_read_failed') return '冷却读取失败';
  if (notification.errorCode === 'noise_suppressed') return '降噪抑制';
  if (notification.errorCode === 'no_channel') return '无渠道';
  return '失败';
}
