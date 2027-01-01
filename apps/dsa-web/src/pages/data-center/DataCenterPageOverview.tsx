import type React from 'react';
import { Badge, Card, EmptyState, InlineAlert } from '../../components/common';
import type { UiTextKey, UiTextParams } from '../../i18n/uiText';
import type { DataCapabilityOverview } from '../../types/dataCapability';
import { formatDateTime } from '../../utils/format';
import { SummaryTile } from './dataCenterPageComponents';
import { formatDatasetMarkets, formatDatasetSources, statusVariant } from './dataCenterPageUtils';
import { TriangleAlert } from 'lucide-react';

export interface DataCenterPageOverviewProps {
  overview: DataCapabilityOverview | null;
  summary: { configured: number; healthy: number; attention: number; };
  t: (key: UiTextKey, params?: UiTextParams) => string;
}

export const DataCenterPageOverview: React.FC<DataCenterPageOverviewProps> = ({
  overview,
  summary,
  t,
}) => (
  overview ? (
    <>
      {overview.warnings.length > 0 ? (
        <InlineAlert variant="warning" title={t('dataCenter.partialTitle')} message={overview.warnings.join(' · ')} />
      ) : null}

      <div className="grid gap-3 md:grid-cols-3">
        <SummaryTile label={t('dataCenter.configuredProviders')} value={summary.configured} note={`${overview.providers.length} ${t('dataCenter.totalProviders')}`} />
        <SummaryTile label={t('dataCenter.healthyDatasets')} value={summary.healthy} note={`${overview.datasets.length} ${t('dataCenter.totalDatasets')}`} />
        <SummaryTile label={t('dataCenter.attentionDatasets')} value={summary.attention} note={t('dataCenter.attentionNote')} />
      </div>

      <Card title={t('dataCenter.providers')} subtitle={formatDateTime(overview.asOf)} variant="bordered" padding="md">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {overview.providers.map((provider) => (
            <div key={provider.name} className="rounded-xl border border-border/70 bg-surface/60 p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate font-semibold text-foreground">{provider.label || provider.name}</div>
                  <div className="mt-1 font-mono text-xs text-muted-text">{provider.name}</div>
                </div>
                <Badge variant={statusVariant(provider.status)}>{provider.status}</Badge>
              </div>
              <div className="mt-3 text-xs leading-5 text-secondary-text">
                <div>{t('dataCenter.markets')}: {provider.markets.join(', ') || '--'}</div>
                <div>{t('dataCenter.datasets')}: {formatDatasetMarkets(provider.datasetMarkets) || '--'}</div>
              </div>
              {provider.warnings.length > 0 ? <div className="mt-2 text-xs text-warning">{provider.warnings.join(' · ')}</div> : null}
            </div>
          ))}
        </div>
      </Card>

      <Card title={t('dataCenter.datasetQuality')} subtitle="Quality" variant="bordered" padding="md">
        {overview.datasets.length === 0 ? (
          <EmptyState title={t('dataCenter.noDatasetQuality')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-border/60 text-xs uppercase text-muted-text">
                <tr>
                  <th className="px-3 py-2 font-medium">{t('dataCenter.dataset')}</th>
                  <th className="px-3 py-2 font-medium">{t('dataCenter.status')}</th>
                  <th className="px-3 py-2 font-medium">{t('dataCenter.source')}</th>
                  <th className="px-3 py-2 font-medium">{t('dataCenter.lastSuccess')}</th>
                  <th className="px-3 py-2 font-medium">{t('dataCenter.notes')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {overview.datasets.map((dataset) => (
                  <tr key={dataset.dataset}>
                    <td className="px-3 py-3 font-mono text-foreground">{dataset.dataset}</td>
                    <td className="px-3 py-3"><Badge variant={statusVariant(dataset.status)}>{dataset.status}</Badge></td>
                    <td className="px-3 py-3 text-secondary-text">{formatDatasetSources(dataset)}</td>
                    <td className="px-3 py-3 text-secondary-text">{dataset.lastSuccess ? formatDateTime(dataset.lastSuccess) : '--'}</td>
                    <td className="px-3 py-3 text-secondary-text">{[dataset.lastError, ...dataset.warnings].filter(Boolean).join(' · ') || '--'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title={t('dataCenter.priorities')} subtitle="Routing" variant="bordered" padding="md">
        {overview.priorities.length === 0 ? (
          <EmptyState icon={<TriangleAlert className="h-6 w-6" />} title={t('dataCenter.noPriorities')} />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {overview.priorities.map((priority) => (
              <div key={priority.scenario} className="rounded-xl border border-border/70 bg-surface/60 p-3">
                <div className="font-mono text-sm font-semibold text-foreground">{priority.scenario}</div>
                <div className="mt-2 text-sm text-secondary-text">{priority.providers.join(' → ') || '--'}</div>
                <div className="mt-1 text-xs text-muted-text">{priority.source}</div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  ) : null
);
