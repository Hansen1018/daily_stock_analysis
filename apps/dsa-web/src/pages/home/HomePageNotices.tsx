import type React from 'react';
import { X } from 'lucide-react';
import type { ParsedApiError } from '../../api/error';
import type { UiTextKey, UiTextParams } from '../../i18n/uiText';
import type { MarketReviewPayload, ReportLanguage } from '../../types/analysis';
import { ApiErrorAlert, InlineAlert } from '../../components/common';
import { MarketReviewReportView } from '../../components/report/MarketReviewReportView';
import type { DeepLinkFallbackNotice, MarketReviewNotice } from './homePageUtils';

export interface HomePageNoticesProps {
  deepLinkFallbackNotice: DeepLinkFallbackNotice | null;
  deepLinkFallbackMessage: string;
  setDeepLinkFallbackNotice: React.Dispatch<React.SetStateAction<DeepLinkFallbackNotice | null>>;
  marketReviewNotice: MarketReviewNotice;
  marketReviewError: ParsedApiError | null;
  setMarketReviewError: React.Dispatch<React.SetStateAction<ParsedApiError | null>>;
  marketReviewReport: string | null;
  marketReviewPayload: MarketReviewPayload | null;
  liveMarketReviewLanguage: ReportLanguage;
  error: ParsedApiError | null;
  clearError: () => void;
  t: (key: UiTextKey, params?: UiTextParams) => string;
}

export const HomePageNotices: React.FC<HomePageNoticesProps> = ({
  deepLinkFallbackNotice,
  deepLinkFallbackMessage,
  setDeepLinkFallbackNotice,
  marketReviewNotice,
  marketReviewError,
  setMarketReviewError,
  marketReviewReport,
  marketReviewPayload,
  liveMarketReviewLanguage,
  error,
  clearError,
  t,
}) => (
  <>
            {deepLinkFallbackNotice ? (
              <div className="mb-3" data-testid="deep-link-fallback-notice">
                <InlineAlert
                  variant="warning"
                  title={t('home.deepLinkFallbackTitle')}
                  message={deepLinkFallbackMessage}
                  action={(
                    <button
                      type="button"
                      onClick={() => setDeepLinkFallbackNotice(null)}
                      aria-label={t('common.close')}
                      className="-my-1 -mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg opacity-70 transition-colors hover:bg-warning/15 hover:opacity-100"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                  className="rounded-xl px-3 py-2 text-xs shadow-none"
                />
              </div>
            ) : null}

            {marketReviewNotice ? (
              <div className="mb-3">
                <InlineAlert
                  variant={marketReviewNotice.variant}
                  title={marketReviewNotice.title}
                  message={marketReviewNotice.message}
                  className="rounded-xl px-3 py-2 text-xs shadow-none"
                />
              </div>
            ) : null}

            {marketReviewError ? (
              <div className="mb-3">
                <ApiErrorAlert
                  error={marketReviewError}
                  className="mb-1"
                  onDismiss={() => setMarketReviewError(null)}
                />
              </div>
            ) : null}

            {marketReviewReport ? (
              <MarketReviewReportView
                content={marketReviewReport}
                payload={marketReviewPayload}
                reportLanguage={liveMarketReviewLanguage}
                className="mb-3"
              />
            ) : null}

            {error ? (
              <ApiErrorAlert
                error={error}
                className="mb-3"
                onDismiss={clearError}
              />
            ) : null}
  </>
);
