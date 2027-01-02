import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { dataCapabilityApi } from '../api/dataCapability';
import { AppPage } from '../components/common';
import { useUiLanguage } from '../contexts/UiLanguageContext';
import type { DataCapabilityOverview } from '../types/dataCapability';
import { DataCenterPageHeader } from './data-center/DataCenterPageHeader';
import { DataCenterPageOverview } from './data-center/DataCenterPageOverview';

const DataCenterPage: React.FC = () => {
  const { t } = useUiLanguage();
  const [overview, setOverview] = useState<DataCapabilityOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestGeneration = useRef(0);

  useEffect(() => {
    document.title = `${t('dataCenter.title')} - DSA`;
  }, [t]);

  const load = useCallback(async () => {
    const generation = ++requestGeneration.current;
    setLoading(true);
    setError('');
    try {
      const nextOverview = await dataCapabilityApi.getOverview();
      if (generation !== requestGeneration.current) return;
      setOverview(nextOverview);
    } catch {
      if (generation !== requestGeneration.current) return;
      setOverview(null);
      setError(t('dataCenter.loadError'));
    } finally {
      if (generation === requestGeneration.current) setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
    return () => {
      requestGeneration.current += 1;
    };
  }, [load]);

  const summary = useMemo(() => {
    const providers = overview?.providers ?? [];
    const datasets = overview?.datasets ?? [];
    return {
      configured: providers.filter((item) => item.configured).length,
      healthy: datasets.filter((item) => item.status === 'ok').length,
      attention: datasets.filter((item) => item.status !== 'ok').length,
    };
  }, [overview]);

  return (
    <AppPage className="space-y-5">
      <DataCenterPageHeader
        error={error}
        load={load}
        loading={loading}
        overview={overview}
        t={t}
      />

      <DataCenterPageOverview
        overview={overview}
        summary={summary}
        t={t}
      />
    </AppPage>
  );
};

export default DataCenterPage;
