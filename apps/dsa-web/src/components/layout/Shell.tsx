import type React from 'react';
import { useCallback, useEffect, useState } from 'react';
import { Menu, PanelLeft, Search } from 'lucide-react';
import { Outlet, useLocation } from 'react-router-dom';
import { Drawer } from '../common/Drawer';
import { SidebarNav } from './SidebarNav';
import { CommandPalette } from './CommandPalette';
import { DesktopUpdateIndicator } from './DesktopUpdateIndicator';
import { cn } from '../../utils/cn';
import { ThemeToggle } from '../theme/ThemeToggle';
import { UiLanguageToggle } from '../i18n/UiLanguageToggle';
import { useUiLanguage } from '../../contexts/UiLanguageContext';
import { APP_ROUTES } from '../../routes';

type ShellProps = {
  children?: React.ReactNode;
};

const SIDEBAR_EXPANDED_STORAGE_KEY = 'dsa.sidebarExpanded';

function readSidebarExpanded(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_EXPANDED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  if (target.isContentEditable) {
    return true;
  }
  const tagName = target.tagName;
  return tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT';
}

export const Shell: React.FC<ShellProps> = ({ children }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(readSidebarExpanded);
  const { t } = useUiLanguage();
  const location = useLocation();

  const currentRoute = APP_ROUTES.find((route) => (
    route.exact
      ? location.pathname === route.to
      : location.pathname === route.to || location.pathname.startsWith(`${route.to}/`)
  ));

  const toggleSidebar = useCallback(() => {
    setSidebarExpanded((prev) => !prev);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_EXPANDED_STORAGE_KEY, String(sidebarExpanded));
    } catch {
      // Ignore storage failures (private mode / disabled storage).
    }
  }, [sidebarExpanded]);

  useEffect(() => {
    if (!mobileOpen) {
      return undefined;
    }

    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setMobileOpen(false);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, [mobileOpen]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.repeat) {
        return;
      }
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'b') {
        return;
      }
      if (isEditableTarget(event.target)) {
        return;
      }
      if (paletteOpen || mobileOpen) {
        return;
      }
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) {
        return;
      }
      event.preventDefault();
      toggleSidebar();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen, paletteOpen, toggleSidebar]);

  const closeMobile = useCallback(() => setMobileOpen(false), []);

  return (
    <div>
      <div
        className="dsa-app-shell min-h-screen bg-background text-foreground"
        aria-hidden={paletteOpen ? true : undefined}
        inert={paletteOpen || undefined}
      >
        <div className="mx-auto flex min-h-screen w-full max-w-[1680px] px-3 py-3 sm:py-4 lg:px-5">
          <aside
            id="desktop-sidebar"
            className={cn(
              'sticky top-4 z-40 hidden shrink-0 flex-col overflow-visible rounded-[10px] border border-border/80 bg-card/85 transition-[width] duration-200 lg:flex',
              'h-[calc(100vh-2rem)] max-h-[calc(100vh-2rem)]',
              sidebarExpanded ? 'w-[240px] p-2' : 'w-[60px] px-1.5 py-2',
            )}
            aria-label={t('layout.desktopSidebar')}
          >
            <SidebarNav
              variant="rail"
              expanded={sidebarExpanded}
              onToggleExpanded={toggleSidebar}
              onNavigate={closeMobile}
            />
          </aside>

          <div className="flex min-h-screen min-w-0 flex-1 flex-col pl-2">
            <header
              className="flex h-11 flex-shrink-0 items-center justify-between gap-2 lg:h-[52px]"
              data-testid="topbar"
            >
              <div className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMobileOpen(true)}
                  className="topbar-icon-btn h-8 w-8 lg:hidden"
                  aria-label={t('layout.openNav')}
                >
                  <Menu className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={toggleSidebar}
                  className="topbar-side-toggle hidden lg:inline-flex"
                  aria-label={t('layout.toggleSidebarShortcut')}
                  aria-expanded={sidebarExpanded}
                  aria-controls="desktop-sidebar"
                >
                  <PanelLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('layout.sidebarToggleLabel')}</span>
                  <kbd className="topbar-kbd inline-flex">⌘B</kbd>
                </button>
                {currentRoute ? (
                  <span
                    data-testid="topbar-breadcrumb"
                    className="min-w-0 truncate text-[13px] font-medium text-foreground"
                  >
                    {t(currentRoute.titleKey)}
                  </span>
                ) : null}
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPaletteOpen(true)}
                  aria-label={`${t('palette.triggerLabel')} ⌘K ${t('palette.open')}`}
                  className="topbar-icon-btn h-8 w-8 gap-0 px-0 sm:w-auto sm:gap-1.5 sm:px-2"
                >
                  <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden text-[11.5px] sm:inline">{t('palette.triggerLabel')}</span>
                  <kbd className="topbar-kbd hidden sm:inline-flex">⌘K</kbd>
                </button>
                <DesktopUpdateIndicator />
                <span className="mx-1 inline-block h-5 w-px bg-border" aria-hidden="true" />
                <ThemeToggle variant="topbar" />
                <UiLanguageToggle variant="topbar" />
              </div>
            </header>

            <main className="min-h-0 min-w-0 flex-1 touch-pan-y">
              {children ?? <Outlet />}
            </main>
          </div>
        </div>

        <Drawer
          isOpen={mobileOpen}
          onClose={closeMobile}
          title={t('layout.navMenu')}
          width="max-w-xs"
          zIndex={90}
          side="left"
        >
          <SidebarNav onNavigate={closeMobile} />
        </Drawer>
      </div>

      <CommandPalette
        isOpen={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onToggle={() => setPaletteOpen((prev) => !prev)}
      />
    </div>
  );
};
