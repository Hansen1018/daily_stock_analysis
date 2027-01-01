import type React from 'react';
import type { UiTextKey, UiTextParams } from '../../i18n/uiText';
import type { AnalysisReport, ReportLanguage } from '../../types/analysis';
import { Drawer } from '../../components/common';
import { ReportMarkdownDrawer } from '../../components/report/ReportMarkdownDrawer';
import { RunFlowPanel } from '../../components/run-flow';
import type { RunFlowDrawerState } from './homePageUtils';

export interface HomePageOverlaysProps {
  markdownDrawerOpen: boolean;
  selectedReport: AnalysisReport | null;
  reportLanguage: ReportLanguage;
  closeMarkdownDrawer: () => void;
  runFlowDrawer: RunFlowDrawerState;
  closeRunFlowDrawer: () => void;
  t: (key: UiTextKey, params?: UiTextParams) => string;
}

export const HomePageOverlays: React.FC<HomePageOverlaysProps> = ({
  markdownDrawerOpen,
  selectedReport,
  reportLanguage,
  closeMarkdownDrawer,
  runFlowDrawer,
  closeRunFlowDrawer,
  t,
}) => (
  <>
      {markdownDrawerOpen && selectedReport?.meta.id ? (
        <ReportMarkdownDrawer
          key={selectedReport.meta.id}
          recordId={selectedReport.meta.id}
          stockName={selectedReport.meta.stockName || ''}
          stockCode={selectedReport.meta.stockCode}
          reportLanguage={reportLanguage}
          onClose={closeMarkdownDrawer}
        />
      ) : null}

      {runFlowDrawer.open ? (
        <Drawer
          isOpen={runFlowDrawer.open}
          onClose={closeRunFlowDrawer}
          title={t('runFlow.drawerTitle')}
          width="max-w-[96vw]"
          zIndex={80}
        >
          <RunFlowPanel
            key={`${runFlowDrawer.source.type}-${runFlowDrawer.source.type === 'task' ? runFlowDrawer.source.taskId : runFlowDrawer.source.recordId}`}
            source={runFlowDrawer.source}
            title={runFlowDrawer.title}
          />
        </Drawer>
      ) : null}
  </>
);
