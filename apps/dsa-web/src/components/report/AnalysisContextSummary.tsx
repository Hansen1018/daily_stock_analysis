import type React from 'react';
import { normalizeReportLanguage } from '../../utils/reportLanguage';
import { Badge, StatusDot } from '../common';
import { type AnalysisContextSummaryProps, STATUS_STYLE, QUALITY_STYLE, TEXT, MISSING_REASON_LABELS, STATUS_FALLBACK_GUIDANCE, formatLimitation, formatMissingReason } from './analysisContextSummaryParts';
export const AnalysisContextSummary: React.FC<AnalysisContextSummaryProps> = ({
  overview,
  cards,
  language = 'zh',
}) => {
  const reportLanguage = normalizeReportLanguage(language);
  const text = TEXT[reportLanguage];

  if (!overview || !overview.blocks?.length) {
    return cards?.size ? (
      <div className="grid grid-cols-1 gap-2 @min-[32rem]:grid-cols-2">{Array.from(cards.values())}</div>
    ) : null;
  }

  const initialKeys = new Set(overview.blocks.map(block => block.key));
  const triggerSource = overview.metadata?.triggerSource?.trim();
  const quality = overview.dataQuality;
  const qualityLevel = quality?.level || undefined;
  const qualityStyle = qualityLevel ? QUALITY_STYLE[qualityLevel] : undefined;
  const qualityLabel = qualityLevel ? text.qualityLevel[qualityLevel] : undefined;
  const limitations = quality?.limitations?.filter(item => !cards?.has(item.split(':')[0].trim()))
    .map((item) => formatLimitation(item, reportLanguage, text)) || [];

  return (
    <div data-testid="analysis-context-summary">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        {typeof quality?.overallScore === 'number' ? (
          <Badge variant={qualityStyle?.variant || 'default'} className="gap-1.5 shadow-none">
            {qualityStyle ? <StatusDot tone={qualityStyle.tone} className="h-1.5 w-1.5" /> : null}
            {text.qualityScore} {quality.overallScore}/100{qualityLabel ? ` ${qualityLabel}` : ''}
          </Badge>
        ) : null}
        {triggerSource ? (
          <span className="home-accent-chip px-2 py-0.5 text-xs text-muted-text">
            {text.triggerSource}: {triggerSource}
          </span>
        ) : null}
      </div>

      {limitations.length ? (
        <div className="mb-3 home-subpanel p-3 text-xs leading-5 text-muted-text">
          <span className="font-medium text-foreground">{text.limitations}: </span>
          {limitations.join(', ')}
        </div>
      ) : null}

      {overview.warnings?.length ? (
        <div className="mb-3 home-subpanel p-3 text-xs leading-5 text-warning">
          <span className="font-medium">{text.warnings}: </span>
          {overview.warnings.join(', ')}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-2 @min-[32rem]:grid-cols-2">
        {overview.blocks.map((block) => {
          if (cards?.has(block.key)) return cards.get(block.key);
          const style = STATUS_STYLE[block.status] || STATUS_STYLE.missing;
          const hasMissingReasons = Boolean(block.missingReasons?.length);
          const detail = hasMissingReasons
            ? block.missingReasons
              ?.map((reason) => formatMissingReason(
                reason,
                reportLanguage,
                block.status,
              ))
              .join('; ')
            : block.key === 'news' && block.status === 'missing'
              ? MISSING_REASON_LABELS[reportLanguage].news_context_missing
              : STATUS_FALLBACK_GUIDANCE[reportLanguage][block.status];
          return (
            <div key={block.key} className="home-subpanel min-w-0 p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{block.label}</p>
                  <p className="mt-1 break-words text-xs text-secondary-text">
                    {text.source}: {block.source || text.sourceUnavailable}
                  </p>
                </div>
                <Badge variant={style.variant} className="shrink-0 gap-1.5 shadow-none">
                  <StatusDot tone={style.tone} className="h-1.5 w-1.5" />
                  {text.status[block.status] || block.status}
                </Badge>
              </div>

              {block.warnings?.length ? (
                <p className="mt-2 text-xs leading-5 text-warning">
                  {text.warnings}: {block.warnings.join(', ')}
                </p>
              ) : null}
              {detail ? (
                <p className="mt-2 text-xs leading-5 text-muted-text">
                  {text.missingReasons}: {detail}
                </p>
              ) : null}
            </div>
          );
        })}
        {cards && Array.from(cards, ([key, card]) => initialKeys.has(key) ? null : card)}
      </div>
    </div>
  );
};
