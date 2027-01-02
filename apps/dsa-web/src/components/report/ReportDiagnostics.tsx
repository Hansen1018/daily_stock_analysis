import type React from 'react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Activity, Check, ChevronDown, Copy, TriangleAlert, Workflow } from 'lucide-react';
import { AnalysisContextSummary } from './AnalysisContextSummary';
import { historyApi } from '../../api/history';
import { formatUiText, UI_TEXT } from '../../i18n/uiText';
import type { RunDiagnosticSummary } from '../../types/analysis';
import { copyTextToClipboard } from '../../utils/clipboard';
import { normalizeReportLanguage } from '../../utils/reportLanguage';
import { Badge, Button, Card, StatusDot } from '../common';
import { type ReportDiagnosticsProps, TEXT, OVERALL_STATUS_STYLE, COMPONENT_STATUS_STYLE, INPUT_KEYS, getOrderedComponents } from './reportDiagnosticsParts';
/**
 * Collapsed report diagnostics for self-hosted troubleshooting.
 */
export const ReportDiagnostics: React.FC<ReportDiagnosticsProps> = ({
  recordId,
  summary,
  overview,
  language = 'zh',
  onOpenRunFlow,
}) => {
  const reportLanguage = normalizeReportLanguage(language);
  const text = TEXT[reportLanguage];
  const runFlowText = UI_TEXT[reportLanguage === 'ko' ? 'en' : reportLanguage];
  const [fetchState, setFetchState] = useState<{
    recordId?: number;
    summary: RunDiagnosticSummary | null;
    failed: boolean;
  }>({
    summary: null,
    failed: false,
  });
  const [copyState, setCopyState] = useState<{ key: string; status: 'idle' | 'copied' | 'failed' }>({
    key: '',
    status: 'idle',
  });
  const resetCopiedTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const copyTokenRef = useRef(0);

  useEffect(() => {
    if (summary || !recordId) {
      return undefined;
    }

    let active = true;
    void historyApi.getDiagnostics(recordId)
      .then((result) => {
        if (active) {
          setFetchState({
            recordId,
            summary: result,
            failed: false,
          });
        }
      })
      .catch(() => {
        if (active) {
          setFetchState({
            recordId,
            summary: null,
            failed: true,
          });
        }
      });

    return () => {
      active = false;
    };
  }, [recordId, summary]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      copyTokenRef.current += 1;
      if (resetCopiedTimerRef.current !== null) {
        window.clearTimeout(resetCopiedTimerRef.current);
        resetCopiedTimerRef.current = null;
      }
    };
  }, []);

  const fetchedForRecord = recordId !== undefined && fetchState.recordId === recordId
    ? fetchState
    : null;
  const loadedSummary = summary ?? fetchedForRecord?.summary ?? null;
  const loadFailed = !summary && Boolean(fetchedForRecord?.failed);
  const isLoading = Boolean(recordId && !summary && !fetchedForRecord);

  const hasInputs = Boolean(overview?.blocks?.length);
  const visibleSummary = useMemo<RunDiagnosticSummary | null>(() => {
    if (loadedSummary) {
      return loadedSummary;
    }
    if (!hasInputs && !isLoading && !loadFailed) {
      return null;
    }
    return {
      status: 'unknown',
      statusLabel: text.overall.unknown,
      reason: isLoading ? text.loading : text.unavailable,
      components: {},
      copyText: '',
    };
  }, [hasInputs, isLoading, loadFailed, loadedSummary, text]);

  const copyIdentity = `${recordId ?? ''}\u0000${visibleSummary?.copyText ?? ''}`;
  const [prevCopyIdentity, setPrevCopyIdentity] = useState(copyIdentity);
  if (prevCopyIdentity !== copyIdentity) {
    setPrevCopyIdentity(copyIdentity);
    setCopyState({ key: copyIdentity, status: 'idle' });
  }

  // Invalidate prior-content copy attempts synchronously on commit so a delayed
  // passive effect cannot cancel a click fired right after diagnostics load.
  useLayoutEffect(() => {
    copyTokenRef.current += 1;
    if (resetCopiedTimerRef.current !== null) {
      window.clearTimeout(resetCopiedTimerRef.current);
      resetCopiedTimerRef.current = null;
    }
  }, [copyIdentity]);

  if (!visibleSummary) {
    return null;
  }

  const components = getOrderedComponents(visibleSummary.components);
  const inputCards = new Map<string, React.ReactNode>();
  const serviceCards: React.ReactNode[] = [];
  for (const component of components) {
    const inputKey = INPUT_KEYS[component.key];
    const details = component.details;
    const recorded = details?.analysisInputStatus ?? details?.analysis_input_status;
    const block = overview?.blocks?.find(item => item.key === inputKey);
    const status = block?.status ?? recorded;
    // Agent searches can run after the input snapshot. Keep the run's news
    // diagnosis authoritative, including when it confirms later delivery.
    const missingNews = component.key === 'news' && component.status === 'degraded'
      && recorded === 'missing' && !(details?.evidenceScope ?? details?.evidence_scope);
    const inputStatus = typeof status === 'string' && Object.hasOwn(text.input, status)
      ? text.input[status as keyof typeof text.input] : text.input.unknown;
    const chipSources = component.key === 'chip' ? details?.successfulSources ?? details?.successful_sources : null;
    const chipOutcome = Array.isArray(chipSources) && component.status === 'degraded'
      ? (chipSources.length ? text.chip.recovered : text.chip.unavailable) : null;
    const estimatedChip = component.key === 'chip' && (component.status === 'degraded' || component.status === 'ok')
      && (status === 'estimated' || recorded === 'estimated') && chipOutcome !== text.chip.unavailable;
    const componentLabel = estimatedChip ? text.chip.estimated : chipOutcome ?? (text.component[component.status] || component.status);
    const showInput = inputKey && component.status !== 'skipped'
      && (status || (component.status !== 'unknown' && !chipOutcome));
    const style = estimatedChip && component.status === 'degraded'
      ? { variant: 'info', tone: 'info' } as const
      : COMPONENT_STATUS_STYLE[component.status] ?? COMPONENT_STATUS_STYLE.unknown;
    const card = (
      <div key={component.key} className="home-subpanel min-w-0 p-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="break-words text-sm font-medium text-foreground">{component.label}</span>
            {showInput && (
              <span className="text-xs text-secondary-text">
                {component.key === 'chip' && status === 'missing' && (component.status === 'ok' || chipOutcome === text.chip.recovered)
                  ? text.chip.later : estimatedChip && status === 'estimated' ? text.input.available : inputStatus}
              </span>
            )}
          </div>
          <Badge variant={style.variant} className="shrink-0 gap-1.5 shadow-none">
            <StatusDot tone={style.tone} className="h-1.5 w-1.5" />
            {componentLabel}
          </Badge>
        </div>
        <p className="mt-1 break-words text-xs leading-5 text-secondary-text">
          {!estimatedChip && block?.source && !component.message?.toLowerCase().includes(block.source.toLowerCase()) && `${block.source} · `}
          {component.message}{missingNews && ` ${text.missingNews}`}
        </p>
      </div>
    );
    const key = inputKey ?? component.key;
    if (inputKey || key === 'news' || overview?.blocks?.some(item => item.key === key)) {
      inputCards.set(key, card);
    } else {
      serviceCards.push(card);
    }
  }
  const inputIssues = overview?.blocks?.filter(block =>
    !inputCards.has(block.key) && ['missing', 'fetch_failed'].includes(block.status)).length ?? 0;
  const issues = inputIssues + components.filter(({ status }) => status === 'failed' || status === 'degraded').length;
  const gaps = components.filter(({ status }) => status === 'unknown').length;
  const incomplete = visibleSummary.status === 'normal' && (gaps > 0 || issues > 0);
  const statusStyle = OVERALL_STATUS_STYLE[incomplete ? 'unknown' : visibleSummary.status] || OVERALL_STATUS_STYLE.unknown;
  const statusLabel = incomplete ? text.incomplete : text.overall[visibleSummary.status] || visibleSummary.statusLabel || text.overall.unknown;
  const reason = typeof visibleSummary.reason === 'string' ? visibleSummary.reason.trim() : '';
  const showReason = reason && reason !== statusLabel && reason !== visibleSummary.statusLabel && reason !== text.overall[visibleSummary.status]
    && !components.some(({ message }) => message === reason);
  const hasCopyText = Boolean(visibleSummary.copyText && !isLoading);
  const advancedPayload = {
    initialInputs: hasInputs ? {
      counts: overview?.counts,
      newsResultCount: overview?.metadata?.newsResultCount,
      blocks: overview?.blocks.map(({ key, status, source, warnings, missingReasons }) =>
        ({ key, status, source, warnings, missingReasons })),
    } : undefined,
    traceId: visibleSummary.traceId,
    taskId: visibleSummary.taskId,
    queryId: visibleSummary.queryId,
    stockCode: visibleSummary.stockCode,
    triggerSource: visibleSummary.triggerSource,
    components: components.reduce<Record<string, Record<string, unknown>>>((payload, component) => {
      payload[component.key] = {
        status: component.status,
        message: component.message,
        details: component.details || {},
      };
      return payload;
    }, {}),
  };
  const hasAdvancedPayload = Boolean(
    hasInputs || visibleSummary.traceId
    || visibleSummary.taskId
    || visibleSummary.queryId
    || visibleSummary.stockCode
    || visibleSummary.triggerSource
    || components.some((component) => component.details && Object.keys(component.details).length > 0),
  );

  const copyDiagnostics = async () => {
    if (!hasCopyText) {
      return;
    }

    const token = ++copyTokenRef.current;
    const targetIdentity = copyIdentity;
    const ok = await copyTextToClipboard(visibleSummary.copyText, {
      shouldFallback: () => mountedRef.current && copyTokenRef.current === token,
    });
    if (!mountedRef.current || copyTokenRef.current !== token) {
      return;
    }
    setCopyState({ key: targetIdentity, status: ok ? 'copied' : 'failed' });
    if (!ok) {
      console.error('Copy diagnostics failed: clipboard unavailable');
    }
    if (resetCopiedTimerRef.current !== null) {
      window.clearTimeout(resetCopiedTimerRef.current);
    }
    resetCopiedTimerRef.current = window.setTimeout(() => {
      resetCopiedTimerRef.current = null;
      if (!mountedRef.current || copyTokenRef.current !== token) {
        return;
      }
      setCopyState({ key: targetIdentity, status: 'idle' });
    }, 2000);
  };
  const copyStatus = copyState.key === copyIdentity ? copyState.status : 'idle';
  const copyButtonLabel =
    copyStatus === 'copied'
      ? text.copied
      : copyStatus === 'failed'
        ? text.copyFailed
        : text.copy;

  return (
    <Card variant="bordered" padding="none" className="home-panel-card text-left">
      <details data-testid="run-diagnostics" className="group">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cyan/10 text-cyan">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="label-uppercase mr-2 hidden sm:inline">{text.eyebrow}</span>
              <span className="text-base font-semibold text-foreground">
                {text.title}
              </span>
              {(issues > 0 || gaps > 0) && (
                <span className="block text-xs text-secondary-text">
                  {[issues && `${text.issues} ${issues}`, gaps && `${text.gaps} ${gaps}`].filter(Boolean).join(' · ')}
                </span>
              )}
            </span>
          </div>
          <span className="flex shrink-0 items-center gap-2">
            {isLoading ? (
              <span className="home-spinner h-3.5 w-3.5 animate-spin border-2" aria-hidden="true" />
            ) : null}
            <Badge variant={statusStyle.variant} className="gap-1.5 shadow-none">
              <StatusDot tone={statusStyle.tone} className="h-1.5 w-1.5" />
              {statusLabel}
            </Badge>
            <span className="sr-only">
              {text.scope}
            </span>
            <ChevronDown className="h-4 w-4 text-muted-text transition-transform group-open:rotate-180" aria-hidden="true" />
          </span>
        </summary>

        <div className="home-divider @container space-y-3 border-t px-4 pb-4 pt-3">
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            {showReason && <p className="min-w-0 text-sm leading-6 text-foreground">{reason}</p>}
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {recordId !== undefined && onOpenRunFlow ? (
                <Button
                  variant="ghost"
                  size="xsm"
                  onClick={() => onOpenRunFlow(recordId)}
                  aria-label={formatUiText(runFlowText['runFlow.openHistoryAria'], { recordId })}
                >
                  <Workflow className="h-3.5 w-3.5" aria-hidden="true" />
                  {runFlowText['runFlow.open']}
                </Button>
              ) : null}
              <Button
                variant="ghost"
                size="xsm"
                disabled={!hasCopyText}
                onClick={() => void copyDiagnostics()}
                aria-label={copyButtonLabel}
                className={`shrink-0 ${copyStatus === 'failed' ? 'text-danger' : ''}`}
              >
                {copyStatus === 'copied' ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : copyStatus === 'failed' ? (
                  <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copyButtonLabel}
              </Button>
            </div>
          </div>

          <AnalysisContextSummary overview={overview} cards={inputCards} language={reportLanguage} />
          {serviceCards.length > 0 && (
            <div className="grid grid-cols-1 gap-2 @min-[32rem]:grid-cols-3">
              {serviceCards}
            </div>
          )}
          {!components.length && !hasInputs && (
            <p className="home-subpanel p-3 text-sm text-secondary-text">{text.noComponents}</p>
          )}

          {hasAdvancedPayload ? (
            <details className="home-subpanel group/advanced p-3">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                <span className="text-sm font-medium text-foreground">{text.advanced}</span>
                <ChevronDown className="h-4 w-4 text-muted-text transition-transform group-open/advanced:rotate-180" aria-hidden="true" />
              </summary>
              <pre className="home-trace-pre home-trace-pre-content mt-3 max-h-80 overflow-auto rounded-lg bg-base p-3 text-left font-mono text-xs text-foreground">
                {JSON.stringify(advancedPayload, null, 2)}
              </pre>
            </details>
          ) : null}
        </div>
      </details>
    </Card>
  );
};
