import type React from 'react';
import type { UsageDashboard } from '../../api/usage';
import { Card, EmptyState, StatCard } from '../../components/common';
import type { UiLanguage, UiTextKey, UiTextParams } from '../../i18n/uiText';
import { ModelUsageCard } from './tokenUsagePageComponents';
import { formatDateTime, formatNumber, getCallTypeLabel } from './tokenUsagePageUtils';
import { Activity, Clock3, Cpu, Database, Gauge } from 'lucide-react';

export interface TokenUsagePageContentProps {
  dashboard: UsageDashboard | null;
  language: UiLanguage;
  largestCallTypeTotal: number;
  t: (key: UiTextKey, params?: UiTextParams) => string;
}

export const TokenUsagePageContent: React.FC<TokenUsagePageContentProps> = ({
  dashboard,
  language,
  largestCallTypeTotal,
  t,
}) => (
    dashboard ? (
      <>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <StatCard label={t('usage.totalTokens')} value={formatNumber(dashboard.totalTokens, language)} hint={t('usage.dateRange', { from: dashboard.fromDate, to: dashboard.toDate })} icon={<Database className="h-5 w-5" />} tone="primary" />
          <StatCard label={t('usage.totalCalls')} value={formatNumber(dashboard.totalCalls, language)} hint={t('usage.totalCallsHint')} icon={<Activity className="h-5 w-5" />} />
          <StatCard label={t('usage.promptTokens')} value={formatNumber(dashboard.totalPromptTokens, language)} hint={t('usage.promptTokensHint')} icon={<Cpu className="h-5 w-5" />} />
          <StatCard label={t('usage.completionTokens')} value={formatNumber(dashboard.totalCompletionTokens, language)} hint={t('usage.completionTokensHint')} icon={<Gauge className="h-5 w-5" />} />
        </div>

        {dashboard.totalCalls === 0 ? (
          <EmptyState title={t('usage.emptyTitle')} description={t('usage.emptyDescription')} />
        ) : (
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(360px,0.75fr)]">
            <section className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground">{t('usage.modelUsage')}</h2>
                <p className="mt-1 text-sm text-secondary-text">{t('usage.modelUsageDescription')}</p>
              </div>
              <div className="grid gap-4">
                {dashboard.byModel.map((model) => (
                  <ModelUsageCard key={model.model} model={model} language={language} t={t} />
                ))}
              </div>
            </section>

            <section className="space-y-4">
              <Card title={t('usage.callTypeTitle')} subtitle={t('usage.breakdown')} className="rounded-lg">
                <div className="space-y-4">
                  {dashboard.byCallType.map((item) => (
                    <div key={item.callType}>
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <span className="font-medium text-foreground">{getCallTypeLabel(item.callType, t)}</span>
                        <span className="text-secondary-text">{formatNumber(item.totalTokens, language)} tokens</span>
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-border/70">
                        <div
                          className="h-full rounded-full bg-cyan"
                          style={{ width: `${Math.max(4, (item.totalTokens / largestCallTypeTotal) * 100)}%` }}
                        />
                      </div>
                      <p className="mt-1 text-xs text-secondary-text">
                        {t('usage.callTypeDetail', {
                          calls: formatNumber(item.calls, language),
                          prompt: formatNumber(item.promptTokens, language),
                          completion: formatNumber(item.completionTokens, language),
                        })}
                      </p>
                    </div>
                  ))}
                </div>
              </Card>
            </section>
          </div>
        )}

        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-foreground">{t('usage.recentCalls')}</h2>
              <p className="mt-1 text-sm text-secondary-text">{t('usage.recentCallsDescription')}</p>
            </div>
            <Clock3 className="h-5 w-5 text-secondary-text" />
          </div>
          <div className="overflow-hidden rounded-2xl border border-border/70 bg-card/75 shadow-soft-card">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border/70 text-sm">
                <thead className="bg-surface-2/70 text-left text-xs uppercase tracking-[0.16em] text-secondary-text">
                  <tr>
                    <th className="px-4 py-3 font-medium">{t('usage.table.time')}</th>
                    <th className="px-4 py-3 font-medium">{t('usage.table.type')}</th>
                    <th className="px-4 py-3 font-medium">{t('usage.table.model')}</th>
                    <th className="px-4 py-3 text-right font-medium">Prompt</th>
                    <th className="px-4 py-3 text-right font-medium">Completion</th>
                    <th className="px-4 py-3 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {dashboard.recentCalls.length ? dashboard.recentCalls.map((item) => (
                    <tr key={item.id} className="hover:bg-hover/60">
                      <td className="whitespace-nowrap px-4 py-3 text-secondary-text">{formatDateTime(item.calledAt, language)}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-foreground">{getCallTypeLabel(item.callType, t)}</td>
                      <td className="min-w-56 px-4 py-3">
                        <div className="max-w-[18rem] truncate font-medium text-foreground">{item.model}</div>
                        {item.stockCode ? <div className="text-xs text-secondary-text">{item.stockCode}</div> : null}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-secondary-text">{formatNumber(item.promptTokens, language)}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-secondary-text">{formatNumber(item.completionTokens, language)}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-foreground">{formatNumber(item.totalTokens, language)}</td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-secondary-text">{t('usage.noRecentCalls')}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </>
    ) : null
);
