import type React from 'react';
import { Button, EmptyState, InlineAlert, Loading, PageHeader } from '../../components/common';
import type { UiTextKey, UiTextParams } from '../../i18n/uiText';
import type { DataCapabilityOverview } from '../../types/dataCapability';
import { Database, RefreshCw, Settings2 } from 'lucide-react';
import { Link } from 'react-router-dom';

export interface DataCenterPageHeaderProps {
  error: string;
  load: () => Promise<void>;
  loading: boolean;
  overview: DataCapabilityOverview | null;
  t: (key: UiTextKey, params?: UiTextParams) => string;
}

export const DataCenterPageHeader: React.FC<DataCenterPageHeaderProps> = ({
  error,
  load,
  loading,
  overview,
  t,
}) => (
  <>
  <PageHeader eyebrow="Data Center" title={t('dataCenter.title')} description={t('dataCenter.description')} />

  <div className="flex justify-end gap-2">
    <Link
      to="/settings"
      className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-transparent px-3 text-sm font-medium text-secondary-text transition-all hover:bg-hover hover:text-foreground"
    >
      <Settings2 className="h-4 w-4" />{t('dataCenter.openSettings')}
    </Link>
    <Button size="sm" variant="secondary" isLoading={loading} loadingText={t('dataCenter.refreshing')} onClick={() => void load()}>
      <RefreshCw className="h-4 w-4" />{t('dataCenter.refresh')}
    </Button>
  </div>

  {error ? (
    <InlineAlert
      variant="danger"
      title={t('dataCenter.loadErrorTitle')}
      message={error}
      action={<Button size="sm" variant="secondary" onClick={() => void load()}>{t('common.retry')}</Button>}
    />
  ) : null}

  {loading && !overview ? <Loading label={t('dataCenter.loading')} /> : null}

  {!loading && !error && overview && overview.providers.length === 0 && overview.datasets.length === 0 ? (
    <EmptyState icon={<Database className="h-6 w-6" />} title={t('dataCenter.emptyTitle')} description={t('dataCenter.emptyDescription')} />
  ) : null}
  </>
);
