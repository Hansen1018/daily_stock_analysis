import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usageApi, type UsageDashboard, type UsagePeriod } from '../api/usage';
import type { ParsedApiError } from '../api/error';
import { AppPage } from '../components/common';
import { useUiLanguage } from '../contexts/UiLanguageContext';
import { buildParsedError } from './token-usage/tokenUsagePageUtils';
import { TokenUsagePageHeader } from './token-usage/TokenUsagePageHeader';
import { TokenUsagePageContent } from './token-usage/TokenUsagePageContent';


const TokenUsagePage: React.FC = () => {
  const { language, t } = useUiLanguage();
  const [period, setPeriod] = useState<UsagePeriod>('month');
  const [dashboard, setDashboard] = useState<UsageDashboard | null>(null);
  const [error, setError] = useState<ParsedApiError | null>(null);
  const [loading, setLoading] = useState(true);
  const requestSeqRef = useRef(0);

  const loadDashboard = useCallback(async () => {
    const requestSeq = requestSeqRef.current + 1;
    requestSeqRef.current = requestSeq;
    setLoading(true);
    setError(null);
    try {
      const data = await usageApi.getDashboard({ period, limit: 50 });
      if (requestSeq !== requestSeqRef.current) {
        return;
      }
      setDashboard(data);
    } catch (err) {
      if (requestSeq !== requestSeqRef.current) {
        return;
      }
      setError(buildParsedError(err, t));
    } finally {
      if (requestSeq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [period, t]);

  useEffect(() => {
    void loadDashboard();
    return () => {
      requestSeqRef.current += 1;
    };
  }, [loadDashboard]);

  const largestCallTypeTotal = useMemo(() => {
    return Math.max(...(dashboard?.byCallType.map((item) => item.totalTokens) ?? [0]), 1);
  }, [dashboard]);

  return (
    <AppPage>
      <div className="space-y-5">
        <TokenUsagePageHeader
          dashboard={dashboard}
          error={error}
          loadDashboard={loadDashboard}
          loading={loading}
          period={period}
          setPeriod={setPeriod}
          t={t}
        />

        <TokenUsagePageContent
          dashboard={dashboard}
          language={language}
          largestCallTypeTotal={largestCallTypeTotal}
          t={t}
        />
      </div>
    </AppPage>
  );
};

export default TokenUsagePage;
