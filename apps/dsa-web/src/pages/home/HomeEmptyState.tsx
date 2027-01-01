import type React from 'react';
import { FileText, Sparkles } from 'lucide-react';
import type { UiTextKey, UiTextParams } from '../../i18n/uiText';
import { Button, EmptyState } from '../../components/common';
import { Button as UiButton } from '../../components/ui/button';

interface HomeEmptyStateProps {
  t: (key: UiTextKey, params?: UiTextParams) => string;
  setupNeedsAction: boolean;
  hasLegacyHistoryEntries: boolean;
  isAnalyzing: boolean;
  onOpenSettings: () => void;
  onPreviewSample: () => void;
  onQuickTry: (code: string, label: string) => void;
}

export const HomeEmptyState: React.FC<HomeEmptyStateProps> = ({
  t,
  setupNeedsAction,
  hasLegacyHistoryEntries,
  isAnalyzing,
  onOpenSettings,
  onPreviewSample,
  onQuickTry,
}) => (
  <div className="flex min-h-full flex-col items-center justify-center gap-6 py-6">
    <EmptyState
      title={t('home.startAnalysisTitle')}
      description={setupNeedsAction ? t('home.setupEmptyHint') : t('home.startAnalysisDescription')}
      className="max-w-xl border-dashed"
      icon={(
        <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      )}
    />
    {setupNeedsAction ? (
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button
          type="button"
          variant="primary"
          size="md"
          onClick={onOpenSettings}
        >
          {t('home.openSettings')}
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="md"
          onClick={onPreviewSample}
        >
          <FileText className="h-4 w-4" aria-hidden="true" />
          {t('home.previewSampleReport')}
        </Button>
      </div>
    ) : (
      <div className="w-full max-w-2xl space-y-4">
        {!hasLegacyHistoryEntries ? (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs text-muted-text">
              <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              {t('home.quickTryLabel')}
            </span>
            {[
              { code: '600519', label: t('home.quickTryMoutai') },
              { code: 'hk00700', label: t('home.quickTryTencent') },
              { code: 'AAPL', label: t('home.quickTryApple') },
              { code: '2330.TW', label: t('home.quickTryTsmc') },
            ].map((chip) => (
              <UiButton
                key={chip.code}
                type="button"
                variant="outline"
                size="sm"
                aria-label={`${chip.code} ${chip.label}`}
                disabled={isAnalyzing}
                onClick={() => onQuickTry(chip.code, chip.label)}
                className="h-auto items-center gap-1.5 rounded-full border border-subtle bg-surface/70 px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-primary/10 hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span className="num font-mono">{chip.code}</span>
                <span className="text-muted-text">{chip.label}</span>
              </UiButton>
            ))}
          </div>
        ) : null}
        <div className="flex justify-center">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onPreviewSample}
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            {t('home.previewSampleReport')}
          </Button>
        </div>
      </div>
    )}
  </div>
);
