/* eslint-disable react-refresh/only-export-components -- shared helper module is co-located with its rendering components */
import { useUiLanguage } from '../../contexts/UiLanguageContext';
import type { GenerationBackendStatus, SystemConfigUpdateItem } from '../../types/systemConfig';
import { Badge } from '../common';
import { CheckCircle2, CircleAlert, CircleDashed } from 'lucide-react';
import type React from 'react';



export type Translate = ReturnType<typeof useUiLanguage>['t'];



export interface GenerationBackendStatusPanelProps {
  items: SystemConfigUpdateItem[];
  maskToken: string;
  disabled?: boolean;
}



export function getHealthLabel(status: GenerationBackendStatus, t: Translate) {
  if (status.healthStatus === 'passed') return t('settings.generationBackendHealthPassed');
  if (status.healthStatus === 'failed') return t('settings.generationBackendHealthFailed');
  if (status.healthStatus === 'skipped') return t('settings.generationBackendHealthSkipped');
  return status.available ? t('settings.generationBackendRunnable') : t('settings.generationBackendNeedsAction');
}



export function getHealthIcon(status: GenerationBackendStatus) {
  if (status.healthStatus === 'passed') {
    return <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />;
  }
  if (!status.available || status.healthStatus === 'failed') {
    return <CircleAlert className="h-4 w-4 text-warning" aria-hidden="true" />;
  }
  return <CircleDashed className="h-4 w-4 text-muted-text" aria-hidden="true" />;
}



export const BackendStatusRow: React.FC<{ title: string; status: GenerationBackendStatus | null | undefined; t: Translate }> = ({
  title,
  status,
  t,
}) => {
  if (!status) {
    return null;
  }

  return (
    <div className="rounded-xl border settings-border bg-background/35 px-4 py-3">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {getHealthIcon(status)}
            <span className="text-sm font-semibold text-foreground">{title}</span>
            <Badge variant={status.available ? 'success' : 'warning'} size="sm">
              {getHealthLabel(status, t)}
            </Badge>
            <Badge variant="history" size="sm">
              {status.backendId}
            </Badge>
          </div>
          <p className="mt-2 text-xs leading-5 text-muted-text">
            {status.backendType === 'local_cli'
              ? t('settings.generationBackendLocalCliDescription')
              : t('settings.generationBackendLiteLLMDescription')}
          </p>
          {status.lastErrorMessage ? (
            <p className="mt-2 text-xs leading-5 text-warning">
              {status.lastErrorCode ? `${status.lastErrorCode}: ` : ''}
              {status.lastErrorMessage}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Badge variant={status.supportsJson ? 'success' : 'history'} size="sm">JSON</Badge>
          <Badge variant={status.supportsStream ? 'success' : 'history'} size="sm">Stream</Badge>
          <Badge variant={status.supportsTools ? 'success' : 'warning'} size="sm">
            {status.supportsTools ? t('settings.generationBackendToolsSupported') : t('settings.generationBackendGenerationOnly')}
          </Badge>
          <Badge variant="history" size="sm">{t('settings.generationBackendConcurrency', { count: status.maxConcurrency })}</Badge>
        </div>
      </div>
    </div>
  );
};
