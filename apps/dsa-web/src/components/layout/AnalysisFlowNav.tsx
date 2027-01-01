import type React from 'react';
import { ChevronRight } from 'lucide-react';
import { Link, useInRouterContext, useLocation } from 'react-router-dom';
import { useUiLanguage } from '../../contexts/UiLanguageContext';
import type { UiTextKey } from '../../i18n/uiText';
import { ANALYSIS_FLOW, type AppRouteId } from '../../routes';
import { cn } from '../../utils/cn';

const FLOW_LABEL_KEYS: Partial<Record<AppRouteId, UiTextKey>> = {
  screening: 'layout.flow.screening',
  home: 'layout.flow.home',
  chat: 'layout.flow.chat',
};

type AnalysisFlowNavProps = {
  className?: string;
};

const AnalysisFlowNavContent: React.FC<AnalysisFlowNavProps> = ({ className }) => {
  const { pathname } = useLocation();
  const { t } = useUiLanguage();

  if (!ANALYSIS_FLOW.some((route) => route.to === pathname)) {
    return null;
  }

  return (
    <nav
      aria-label={t('layout.flow.label')}
      className={cn('flex flex-wrap items-center gap-1.5 text-xs text-secondary-text', className)}
    >
      <span className="font-medium text-muted-text">{t('layout.flow.label')}</span>
      <ol className="flex flex-wrap items-center gap-1">
        {ANALYSIS_FLOW.map((route, index) => {
          const active = route.to === pathname;
          const label = t(FLOW_LABEL_KEYS[route.key] ?? route.labelKey);
          return (
            <li key={route.key} className="flex items-center gap-1">
              {index > 0 ? <ChevronRight aria-hidden="true" className="h-3 w-3 text-muted-text" /> : null}
              <Link
                to={route.to}
                aria-current={active ? 'step' : undefined}
                className={cn(
                  'rounded px-1 py-0.5 transition-colors',
                  active ? 'font-semibold text-primary' : 'hover:text-foreground',
                )}
              >
                <span aria-hidden="true" className="mr-1 tabular-nums text-[10px] text-muted-text">
                  {route.flowStep}.
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

export const AnalysisFlowNav: React.FC<AnalysisFlowNavProps> = (props) => {
  const inRouter = useInRouterContext();
  return inRouter ? <AnalysisFlowNavContent {...props} /> : null;
};
