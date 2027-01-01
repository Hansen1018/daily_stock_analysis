import React, { useState } from 'react';
import { BarChart3, ChevronRight, LogOut } from 'lucide-react';
import { Tooltip as TooltipPrimitive } from 'radix-ui';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useAgentChatStore } from '../../stores/agentChatStore';
import { useUiLanguage } from '../../contexts/UiLanguageContext';
import { APP_ROUTES, NAV_GROUPS, type AppRouteMeta } from '../../routes';
import { cn } from '../../utils/cn';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { StatusDot } from '../common/StatusDot';

type SidebarNavProps = {
  collapsed?: boolean;
  expanded?: boolean;
  onToggleExpanded?: () => void;
  onNavigate?: () => void;
  variant?: 'default' | 'rail';
};

const SETTINGS_ROUTE = APP_ROUTES.find((route) => route.key === 'settings');

export const SidebarNav: React.FC<SidebarNavProps> = ({
  expanded = false,
  onToggleExpanded,
  onNavigate,
  variant = 'default',
}) => {
  const { authEnabled, logout } = useAuth();
  const location = useLocation();
  const { t } = useUiLanguage();
  const completionBadge = useAgentChatStore((state) => state.completionBadge);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  // `variant="rail"` is the desktop V2 sidebar: an icon rail by default that can
  // expand to the full 240px menu. `variant="default"` is used inside the mobile
  // drawer and always renders the full menu.
  const isDesktopRail = variant === 'rail';
  const isRailCollapsed = isDesktopRail && !expanded;
  const showLabels = !isRailCollapsed;
  const logoLabel = t('layout.appFallbackTitle');

  const isRouteActive = (route: AppRouteMeta) => (
    route.exact
      ? location.pathname === route.to
      : location.pathname === route.to || location.pathname.startsWith(`${route.to}/`)
  );

  const renderLink = (route: AppRouteMeta, className?: string) => {
    const label = t(route.labelKey);
    const Icon = route.icon;
    const active = isRouteActive(route);
    const link = (
      <NavLink
        to={route.to}
        end={route.exact}
        onClick={onNavigate}
        aria-label={label}
        className={cn(
          'dsa-side-link shrink-0',
          active ? 'font-medium active' : '',
          className,
        )}
      >
        <Icon
          className={cn('shrink-0', active ? 'text-primary' : 'text-current')}
          aria-hidden="true"
        />
        <span className={showLabels ? 'truncate' : 'sr-only'}>{label}</span>
        {route.badge === 'completion' && completionBadge ? (
          <StatusDot
            tone="info"
            data-testid="chat-completion-badge"
            className={cn(
              'absolute border-2 border-background',
              isRailCollapsed
                ? 'right-1.5 top-1.5 h-2 w-2'
                : 'right-2 top-1/2 -translate-y-1/2',
            )}
            aria-label={t('layout.newChatMessage')}
          />
        ) : null}
      </NavLink>
    );

    if (!isRailCollapsed) {
      return <React.Fragment key={route.key}>{link}</React.Fragment>;
    }

    return (
      <TooltipPrimitive.Root key={route.key}>
        <TooltipPrimitive.Trigger asChild>
          {link}
        </TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            side="right"
            sideOffset={10}
            className="z-[200] inline-flex h-6 items-center whitespace-nowrap rounded-[6px] border border-border bg-popover px-2 text-[11.5px] font-medium leading-none text-popover-foreground shadow-none"
          >
            {label}
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    );
  };

  return (
    <TooltipPrimitive.Provider delayDuration={200}>
      <div
        className={cn(
          'flex h-full min-h-0 w-full flex-col',
          isRailCollapsed ? 'dsa-sidebar-rail' : '',
        )}
      >
        <div
          className={cn(
            'dsa-side-header flex shrink-0 items-center',
            isRailCollapsed
              ? 'mb-1.5 flex-col justify-center gap-1.5 border-b border-border/70 px-0 pb-2 pt-0.5'
              : 'mb-2 min-h-8 gap-2 px-1.5 py-0.5',
          )}
        >
          <div
            className="dsa-side-brand flex items-center justify-center rounded-[6px] bg-primary/12 text-primary h-7 w-7 min-w-7"
            aria-hidden="true"
          >
            <BarChart3 className="h-[15px] w-[15px]" />
          </div>
          {showLabels ? (
            <p className="min-w-0 truncate text-[13px] font-semibold leading-none tracking-[0.01em] text-foreground">
              DSA
            </p>
          ) : (
            <span className="sr-only">{logoLabel}</span>
          )}
          {isDesktopRail ? (
            <button
              type="button"
              onClick={onToggleExpanded}
              aria-label={expanded ? t('layout.collapseSidebar') : t('layout.expandSidebar')}
              aria-expanded={expanded}
              aria-controls="desktop-sidebar"
              className={cn(
                'dsa-side-toggle inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-hover hover:text-foreground',
                expanded ? 'ml-auto' : '',
              )}
            >
              <ChevronRight
                className={cn('h-3.5 w-3.5 transition-transform', expanded ? 'rotate-180' : '')}
                aria-hidden="true"
              />
            </button>
          ) : null}
        </div>

        <nav
          className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overflow-x-hidden"
          aria-label={t('layout.mainNav')}
        >
          {NAV_GROUPS.map((group, groupIndex) => (
            <React.Fragment key={group.key}>
              {showLabels ? (
                <p
                  className="dsa-side-group-title select-none"
                >
                  {t(group.labelKey)}
                </p>
              ) : groupIndex > 0 ? (
                <div className="my-2 h-px w-5 shrink-0 self-center bg-border/80" aria-hidden="true" />
              ) : null}
              {group.items
                .filter((route) => route.key !== 'settings')
                .map((route) => renderLink(route))}
            </React.Fragment>
          ))}
        </nav>

        <div className="dsa-side-pinned mt-2 flex shrink-0 flex-col gap-0.5 border-t border-border/70 pt-2">
          {SETTINGS_ROUTE ? renderLink(SETTINGS_ROUTE) : null}
          {authEnabled ? (
            <button
              type="button"
              onClick={() => setShowLogoutConfirm(true)}
              className="dsa-side-link shrink-0"
              aria-label={t('layout.logout')}
            >
              <LogOut className="shrink-0" aria-hidden="true" />
              <span className={showLabels ? 'truncate' : 'sr-only'}>{t('layout.logout')}</span>
            </button>
          ) : null}
        </div>

        <ConfirmDialog
          isOpen={showLogoutConfirm}
          title={t('layout.logoutTitle')}
          message={t(/^\/settings\/?$/.test(location.pathname) ? 'layout.logoutSettingsMessage' : 'layout.logoutMessage')}
          confirmText={t('layout.logoutConfirm')}
          cancelText={t('common.cancel')}
          isDanger
          onConfirm={() => {
            setShowLogoutConfirm(false);
            onNavigate?.();
            void logout();
          }}
          onCancel={() => setShowLogoutConfirm(false)}
        />
      </div>
    </TooltipPrimitive.Provider>
  );
};
