import { cn } from '../../utils/cn';
import { InlineAlert } from '../common';
import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';



export interface SettingsPanelErrorBoundaryProps {
  title: string;
  children: ReactNode;
  resetKey?: string | number;
  className?: string;
  diagnosticHint?: ReactNode;
}



export interface SettingsPanelErrorBoundaryLabels {
  loadFailedSuffix: string;
  runtimeErrorMessage: string;
  defaultDiagnosticHint: string;
  errorSummaryPrefix: string;
  unknownRuntimeError: string;
}



export interface SettingsPanelErrorBoundaryState {
  hasError: boolean;
  errorSummary: string | null;
}



export const MAX_ERROR_SUMMARY_LENGTH = 180;



export function sanitizeUrlLikeText(value: string) {
  return value.replace(/https?:\/\/[^\s"'<>]+/gi, (match) => {
    try {
      const url = new URL(match);
      const sanitizedPath = url.pathname && url.pathname !== '/' ? '/[redacted]' : '';
      const sanitizedUrl = `${url.protocol}//${url.host}${sanitizedPath}`;
      return `${sanitizedUrl}${url.search ? '?[redacted]' : ''}${url.hash ? '#[redacted]' : ''}`;
    } catch {
      return match
        .replace(/^(https?:\/\/[^/?#\s"'<>]+)\/[^?#\s"'<>]*/i, '$1/[redacted]')
        .replace(/\?[^#\s"'<>]*/g, '?[redacted]')
        .replace(/#[^\s"'<>]*/g, '#[redacted]');
    }
  });
}



export function getSafeErrorSummary(error: unknown): string | null {
  const rawMessage = error instanceof Error
    ? error.message
    : typeof error === 'string'
      ? error
      : '';
  const normalized = rawMessage.replace(/\s+/g, ' ').trim();
  if (!normalized) {
    return null;
  }
  const sanitized = sanitizeUrlLikeText(normalized)
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, 'Bearer [redacted]')
    .replace(/\b(sk-[A-Za-z0-9_-]{8,})\b/g, '[redacted-key]')
    .replace(
      /\b([A-Z0-9_]*(?:api[_-]?key|token|secret|password|passwd|authorization|webhook(?:_url)?)\s*[:=]\s*)([^\s,;'"`]+)/gi,
      '$1[redacted]'
    );

  if (sanitized.length <= MAX_ERROR_SUMMARY_LENGTH) {
    return sanitized;
  }

  return `${sanitized.slice(0, MAX_ERROR_SUMMARY_LENGTH)}...`;
}



export class SettingsPanelErrorBoundaryImpl extends Component<
  SettingsPanelErrorBoundaryProps & { labels: SettingsPanelErrorBoundaryLabels },
  SettingsPanelErrorBoundaryState
> {
  override state: SettingsPanelErrorBoundaryState = {
    hasError: false,
    errorSummary: null,
  };

  static getDerivedStateFromError(error: unknown): SettingsPanelErrorBoundaryState {
    return {
      hasError: true,
      errorSummary: getSafeErrorSummary(error),
    };
  }

  override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error(`Settings panel runtime error: ${this.props.title}`, error, errorInfo);
  }

  override componentDidUpdate(prevProps: SettingsPanelErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorSummary: null });
    }
  }

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const resolvedErrorSummary = this.state.errorSummary || this.props.labels.unknownRuntimeError;

    return (
      <div className={cn('rounded-[1.5rem] border settings-border bg-card/94 p-5 shadow-soft-card-strong backdrop-blur-sm', this.props.className)}>
        <InlineAlert
          title={`${this.props.title}${this.props.labels.loadFailedSuffix}`}
          variant="danger"
          message={(
            <div className="space-y-2">
              <p>
                {this.props.labels.runtimeErrorMessage}
              </p>
              {this.props.diagnosticHint ? (
                <p>{this.props.diagnosticHint}</p>
              ) : (
                <p>{this.props.labels.defaultDiagnosticHint}</p>
              )}
              {resolvedErrorSummary ? (
                <p className="break-words font-mono text-xs opacity-80">
                  {this.props.labels.errorSummaryPrefix}{resolvedErrorSummary}
                </p>
              ) : null}
            </div>
          )}
        />
      </div>
    );
  }
}
