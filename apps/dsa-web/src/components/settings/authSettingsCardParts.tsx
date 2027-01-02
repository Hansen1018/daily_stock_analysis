import type { UiTextKey } from '../../i18n/uiText';



export function createNextModeLabel(authEnabled: boolean, desiredEnabled: boolean, t: (key: UiTextKey) => string) {
  if (authEnabled && !desiredEnabled) {
    return t('settings.disableAuth');
  }
  if (!authEnabled && desiredEnabled) {
    return t('settings.enableAuth');
  }
  return authEnabled ? t('settings.keepAuthEnabled') : t('settings.keepAuthDisabled');
}
