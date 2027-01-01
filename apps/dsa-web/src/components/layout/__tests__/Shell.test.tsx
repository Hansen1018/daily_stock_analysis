import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { UiLanguageProvider } from '../../../contexts/UiLanguageContext';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { Shell } from '../Shell';

const mockLogout = vi.fn().mockResolvedValue(undefined);

vi.mock('../../../contexts/AuthContext', () => ({
  useAuth: () => ({
    authEnabled: true,
    logout: mockLogout,
  }),
}));

vi.mock('../../../stores/agentChatStore', () => ({
  useAgentChatStore: (selector: (state: { completionBadge: boolean }) => unknown) =>
    selector({ completionBadge: true }),
}));

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-color-scheme: dark)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

const renderShell = (initialEntries: string[] = ['/chat'], child: React.ReactNode = <div>page content</div>) => (
  render(
    <MemoryRouter initialEntries={initialEntries}>
      <UiLanguageProvider>
        <ThemeProvider>
          <Shell>{child}</Shell>
        </ThemeProvider>
      </UiLanguageProvider>
    </MemoryRouter>,
  )
);

describe('Shell', () => {
  beforeEach(() => {
    window.localStorage.removeItem('dsa.sidebarExpanded');
    window.localStorage.setItem('dsa.uiLanguage', 'zh');
  });

  afterEach(() => {
    delete (window as { dsaDesktop?: unknown }).dsaDesktop;
    document.querySelectorAll('[data-test-modal]').forEach((node) => node.remove());
  });

  it('closes the mobile navigation drawer after choosing a route', () => {
    renderShell(['/chat']);

    expect(screen.queryByRole('dialog', { name: '导航菜单' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '打开导航菜单' }));

    const drawer = screen.getByRole('dialog', { name: '导航菜单' });
    fireEvent.click(within(drawer).getByRole('link', { name: '回测' }));

    expect(drawer).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: '回测' })).toHaveAttribute('aria-current', 'page');
  });

  it('shows the current route in the topbar breadcrumb without the DSA prefix', () => {
    renderShell(['/chat']);

    const breadcrumb = screen.getByTestId('topbar-breadcrumb');
    expect(breadcrumb).toHaveTextContent('问股');
    expect(breadcrumb).not.toHaveTextContent('DSA');
    expect(breadcrumb).not.toHaveTextContent('/');
    const paletteTrigger = screen.getByRole('button', { name: /打开全局快捷命令面板/ });
    expect(paletteTrigger).toBeInTheDocument();
    expect(paletteTrigger).toHaveAttribute('title', '打开全局快捷命令面板 (Ctrl/Cmd+K)');
    expect(paletteTrigger).toHaveAttribute('aria-keyshortcuts', 'Meta+K Control+K');
    expect(paletteTrigger).not.toHaveTextContent('快捷跳转');
    expect(paletteTrigger).not.toHaveTextContent('⌘K');
  });

  it('renders the topbar theme toggle and toggles between dark and light directly', async () => {
    renderShell(['/chat']);

    const themeButton = await screen.findByRole('button', { name: /切换主题，当前/ });
    expect(themeButton).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('menu', { name: '主题模式' })).not.toBeInTheDocument();

    fireEvent.click(themeButton);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '切换主题，当前浅色' })).toHaveAttribute('aria-pressed', 'false');
    });
    expect(screen.queryByRole('menu', { name: '主题模式' })).not.toBeInTheDocument();
  });

  it('opens the topbar language menu and switches the whole shell language', async () => {
    window.localStorage.setItem('dsa.uiLanguage', 'zh');
    renderShell(['/chat']);

    const languageButton = screen.getByRole('button', { name: '切换界面语言' });
    expect(languageButton).toHaveAttribute('aria-haspopup', 'menu');
    expect(languageButton).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(languageButton);
    const menu = screen.getByRole('menu', { name: '界面语言' });
    expect(within(menu).getByRole('menuitemradio', { name: '中文' })).toHaveAttribute('aria-checked', 'true');
    expect(within(menu).getByRole('menuitemradio', { name: 'English' })).toHaveAttribute('aria-checked', 'false');

    fireEvent.click(within(menu).getByRole('menuitemradio', { name: 'English' }));

    expect(screen.getByRole('button', { name: 'Switch UI language' })).toBeInTheDocument();
    expect(screen.getByTestId('topbar-breadcrumb')).toHaveTextContent('Ask');
    expect(window.localStorage.getItem('dsa.uiLanguage')).toBe('en');
    expect(screen.queryByRole('menu', { name: 'Interface language' })).not.toBeInTheDocument();
  });

  it('defaults to the 60px icon rail and expands/collapses to 240px while persisting the choice', async () => {
    renderShell(['/chat']);

    const aside = screen.getByRole('complementary', { name: '桌面侧边导航' });
    expect(aside.className).toContain('w-[60px]');
    expect(aside.className).not.toContain('w-[240px]');
    expect(window.localStorage.getItem('dsa.sidebarExpanded')).toBe('false');

    expect(screen.queryByRole('button', { name: /切换侧栏/ })).not.toBeInTheDocument();
    const expandToggle = screen.getByRole('button', { name: '展开侧边栏' });
    expect(expandToggle).toHaveAttribute('aria-expanded', 'false');
    expect(expandToggle).toHaveAttribute('aria-controls', 'desktop-sidebar');
    fireEvent.click(expandToggle);

    await waitFor(() => {
      expect(aside.className).toContain('w-[240px]');
    });
    expect(window.localStorage.getItem('dsa.sidebarExpanded')).toBe('true');
    expect(screen.getByRole('button', { name: '折叠侧边栏' })).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(screen.getByRole('button', { name: '折叠侧边栏' }));
    await waitFor(() => {
      expect(aside.className).toContain('w-[60px]');
    });
    expect(window.localStorage.getItem('dsa.sidebarExpanded')).toBe('false');

    fireEvent.click(screen.getByRole('button', { name: '展开侧边栏' }));
    await waitFor(() => expect(aside.className).toContain('w-[240px]'));
  });

  it('restores the expanded sidebar preference from localStorage', () => {
    window.localStorage.setItem('dsa.sidebarExpanded', 'true');
    renderShell(['/chat']);

    expect(screen.getByRole('complementary', { name: '桌面侧边导航' }).className).toContain('w-[240px]');
    expect(screen.getByRole('button', { name: '折叠侧边栏' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('toggles the sidebar with Ctrl+B and Meta+B but ignores editable targets, repeats, and open overlays', async () => {
    renderShell(['/chat'], <input aria-label="测试输入" />);

    const aside = screen.getByRole('complementary', { name: '桌面侧边导航' });
    fireEvent.keyDown(window, { key: 'b', ctrlKey: true });
    await waitFor(() => expect(aside.className).toContain('w-[240px]'));

    const input = screen.getByRole('textbox', { name: '测试输入' });
    fireEvent.keyDown(input, { key: 'b', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'b', ctrlKey: true, repeat: true });
    await act(async () => {});
    expect(aside.className).toContain('w-[240px]');

    fireEvent.keyDown(window, { key: 'b', metaKey: true });
    await waitFor(() => expect(aside.className).toContain('w-[60px]'));

    const modal = document.createElement('div');
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('data-test-modal', 'true');
    document.body.appendChild(modal);
    fireEvent.keyDown(window, { key: 'b', ctrlKey: true });
    await act(async () => {});
    expect(aside.className).toContain('w-[60px]');
    modal.remove();

    fireEvent.click(screen.getByRole('button', { name: /打开全局快捷命令面板/ }));
    expect(screen.getByRole('dialog', { name: '快捷跳转' })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'b', ctrlKey: true });
    await act(async () => {});
    expect(aside.className).toContain('w-[60px]');
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '快捷跳转' })).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: '打开导航菜单' }));
    expect(screen.getByRole('dialog', { name: '导航菜单' })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'b', ctrlKey: true });
    await act(async () => {});
    expect(aside.className).toContain('w-[60px]');

    fireEvent.keyDown(window, { key: 'b', ctrlKey: true });
    await act(async () => {});
    expect(aside.className).toContain('w-[60px]');
  });

  it('hides the desktop update entry outside Electron runtime', () => {
    renderShell(['/chat']);

    expect(screen.queryByRole('button', { name: '桌面端更新' })).not.toBeInTheDocument();
  });

  it('shows the desktop update entry in Electron runtime', async () => {
    (window as { dsaDesktop?: unknown }).dsaDesktop = {
      version: '3.30.0',
      getUpdateState: vi.fn().mockResolvedValue({ status: 'idle', currentVersion: '3.30.0' }),
      checkForUpdates: vi.fn(),
      openReleasePage: vi.fn(),
      onUpdateStateChange: vi.fn(() => () => undefined),
    };

    renderShell(['/chat']);

    expect(await screen.findByRole('button', { name: '桌面端更新' })).toBeInTheDocument();
  });
});
