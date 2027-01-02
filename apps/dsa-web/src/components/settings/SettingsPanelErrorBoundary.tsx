import { useUiLanguage } from '../../contexts/UiLanguageContext';
import { type SettingsPanelErrorBoundaryProps, type SettingsPanelErrorBoundaryLabels, SettingsPanelErrorBoundaryImpl } from './settingsPanelErrorBoundaryParts';
export const SettingsPanelErrorBoundary = (props: SettingsPanelErrorBoundaryProps) => {
  const { language } = useUiLanguage();
  const labels: SettingsPanelErrorBoundaryLabels = language === 'en'
    ? {
        loadFailedSuffix: ' failed to load',
        runtimeErrorMessage: 'This settings area hit a frontend runtime error. Other settings remain usable.',
        defaultDiagnosticHint: 'Provide the release version, runtime environment, and trigger path to help diagnose the issue.',
        errorSummaryPrefix: 'Error summary: ',
        unknownRuntimeError: 'Unknown frontend runtime error',
      }
    : {
        loadFailedSuffix: '加载失败',
        runtimeErrorMessage: '该设置区域发生前端运行时异常，页面其他设置仍可继续使用。',
        defaultDiagnosticHint: '请补充 release 版本、运行环境和触发入口，便于定位问题。',
        errorSummaryPrefix: '错误摘要：',
        unknownRuntimeError: '未知前端运行时异常',
      };

  return <SettingsPanelErrorBoundaryImpl {...props} labels={labels} />;
};
