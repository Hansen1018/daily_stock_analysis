import type React from 'react';
import type { NavigateFunction } from 'react-router-dom';
import { X } from 'lucide-react';
import type { UiTextKey, UiTextParams } from '../../i18n/uiText';
import { Button, InlineAlert } from '../../components/common';

export interface HomePageBannersProps {
  localizedInputError: string | undefined;
  localizedDuplicateError: string | null;
  duplicateBannerVisible: boolean;
  dismissDuplicateBanner: () => void;
  setupNeedsAction: boolean;
  setupMissingLabels: string;
  navigate: NavigateFunction;
  t: (key: UiTextKey, params?: UiTextParams) => string;
}

export const HomePageBanners: React.FC<HomePageBannersProps> = ({
  localizedInputError,
  localizedDuplicateError,
  duplicateBannerVisible,
  dismissDuplicateBanner,
  setupNeedsAction,
  setupMissingLabels,
  navigate,
  t,
}) => (
  <>
        {localizedInputError || (localizedDuplicateError && duplicateBannerVisible) ? (
          <div className="px-3 pb-2 md:px-4">
            {localizedInputError ? (
              <InlineAlert
                variant="danger"
                title={t('home.inputInvalid')}
                message={localizedInputError}
                className="rounded-xl px-3 py-2 text-xs shadow-none"
              />
            ) : null}
            {!localizedInputError && localizedDuplicateError && duplicateBannerVisible ? (
              <InlineAlert
                variant="warning"
                title={t('home.duplicateTask')}
                message={localizedDuplicateError}
                action={(
                  <button
                    type="button"
                    onClick={dismissDuplicateBanner}
                    aria-label={t('common.close')}
                    className="-my-1 -mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg opacity-70 transition-colors hover:bg-warning/15 hover:opacity-100"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
                className="rounded-xl px-3 py-2 text-xs shadow-none"
              />
            ) : null}
          </div>
        ) : null}

        {setupNeedsAction ? (
          <div className="px-3 pb-2 md:px-4">
            <InlineAlert
              variant="warning"
              title={t('home.setupIncomplete')}
              message={
                setupMissingLabels
                  ? t('home.setupMissingWithLabels', { labels: setupMissingLabels })
                  : t('home.setupMissingGeneric')
              }
              action={(
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate('/settings')}
                >
                  {t('home.goSettings')}
                </Button>
              )}
              className="rounded-xl px-3 py-2 text-xs shadow-none"
            />
          </div>
        ) : null}
  </>
);
