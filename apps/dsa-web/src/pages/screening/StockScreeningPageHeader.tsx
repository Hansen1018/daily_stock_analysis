import type React from 'react';
import { Tooltip } from '../../components/common/Tooltip';
import type { UiLanguage } from '../../i18n/uiText';
import type { ScreeningPageCopy } from './screeningPageUtils';
import { Compass, ExternalLink, PlusCircle } from 'lucide-react';

export interface StockScreeningPageHeaderProps {
  copy: ScreeningPageCopy;
  isScreeningEnabled: boolean;
  language: UiLanguage;
  statusText: string;
}

export const StockScreeningPageHeader: React.FC<StockScreeningPageHeaderProps> = ({
  copy,
  isScreeningEnabled,
  language,
  statusText,
}) => (
  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
    <div className="flex items-center gap-3">
      <span className="grid h-7 w-7 place-items-center rounded-full border-2 border-cyan text-cyan shadow-[0_0_24px_hsl(var(--primary)/0.18)]">
        <PlusCircle className="h-4 w-4" />
      </span>
      <h1 className="text-2xl font-bold tracking-normal text-foreground">{copy.title}</h1>
    </div>

    <div className="flex flex-wrap items-center gap-2">
      <Tooltip content={copy.alphaSiftTooltip} side="bottom">
        <a
          href={
            language === 'en'
              ? 'https://alphasift.zhulinsen.tech/?lang=en&utm_source=dsa_web_screening'
              : 'https://alphasift.zhulinsen.tech/?lang=zh&utm_source=dsa_web_screening'
          }
          target="_blank"
          rel="noopener noreferrer"
          aria-label={copy.alphaSiftAria}
          className="inline-flex w-fit items-center gap-2 rounded-2xl border border-border/70 bg-card/80 px-4 py-2 text-sm font-bold text-foreground shadow-soft-card transition-colors hover:border-cyan/50 hover:text-cyan"
        >
          <Compass className="h-4 w-4 text-cyan" aria-hidden="true" />
          <span>{copy.alphaSiftLabel}</span>
          <ExternalLink className="h-3.5 w-3.5 text-muted-text" aria-hidden="true" />
        </a>
      </Tooltip>

      <div className="inline-flex w-fit items-center gap-2 rounded-2xl border border-border/70 bg-card/80 px-4 py-2 text-sm shadow-soft-card">
        <span className={`h-2.5 w-2.5 rounded-full ${isScreeningEnabled ? 'bg-success' : 'bg-warning'}`} />
        <span className="font-medium text-secondary-text">{statusText}</span>
      </div>
    </div>
  </div>
);
