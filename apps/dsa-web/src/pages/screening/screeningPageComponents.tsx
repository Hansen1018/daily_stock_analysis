import type React from 'react';
import { evidenceLabel, factorText } from './screeningPageUtils';
import type { ScreeningExplanationItem } from '../../api/screening';
import { useUiLanguage } from '../../contexts/UiLanguageContext';
import { SCREENING_TEXT } from '../../locales/screening';

export const ExplanationItems = ({ items, emptyText }: { items?: ScreeningExplanationItem[]; emptyText: string }) => {
  const { language } = useUiLanguage();
  if (!items?.length) return <p className="mt-1 text-sm leading-6 text-foreground">{emptyText}</p>;
  return (
    <ul className="mt-2 space-y-2">
      {items.map((item, index) => (
        <li key={`${item.code}-${item.source}-${index}`} className="rounded-lg border border-border/50 bg-background/30 p-2">
          <p className="text-sm leading-6 text-foreground">{factorText(language, item.text)}</p>
          <p className="mt-1 text-xs text-secondary-text">
            {SCREENING_TEXT[language].sourceLabel}{evidenceLabel(language, item.source || 'unknown')} {SCREENING_TEXT[language].qualityLabel}{evidenceLabel(language, item.quality || 'unknown')}
          </p>
        </li>
      ))}
    </ul>
  );
};

export const ScreenAlertMessage: React.FC<{ messages: string[] }> = ({ messages }) => {
  if (messages.length <= 1) {
    return <span>{messages[0]}</span>;
  }
  return (
    <ul className="list-disc space-y-1 pl-4">
      {messages.map((message) => (
        <li key={message}>{message}</li>
      ))}
    </ul>
  );
};

export const MiniSparkline: React.FC<{ score?: number | null; selected?: boolean }> = ({ score, selected }) => {
  const normalizedScore = Number.isFinite(Number(score)) ? Math.max(0, Math.min(100, Number(score))) : 65;
  const lift = Math.max(0, Math.min(16, normalizedScore / 7));
  const path = `M2 35 C12 ${32 - lift / 4}, 16 ${34 - lift / 2}, 24 ${28 - lift / 3} S38 ${29 - lift}, 46 ${23 - lift / 2} S62 ${24 - lift}, 72 ${16 - lift / 3} S86 ${15 - lift}, 94 ${7}`;
  return (
    <svg className="h-8 w-20" viewBox="0 0 96 40" aria-hidden="true">
      <path d={`${path} L94 40 L2 40 Z`} fill={selected ? 'rgba(249,115,22,0.14)' : 'rgba(59,130,246,0.12)'} />
      <path d={path} fill="none" stroke={selected ? '#f97316' : '#3b82f6'} strokeLinecap="round" strokeWidth="2" />
    </svg>
  );
};
