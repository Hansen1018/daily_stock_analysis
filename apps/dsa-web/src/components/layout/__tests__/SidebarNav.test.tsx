import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { SidebarNav } from '../SidebarNav';

const mockLogout = vi.fn().mockResolvedValue(undefined);

const completionBadgeState = { value: true };

vi.mock('../../../contexts/AuthContext', () => ({
  useAuth: () => ({
    authEnabled: true,
    logout: mockLogout,
  }),
}));

vi.mock('../../../stores/agentChatStore', () => ({
  useAgentChatStore: (selector: (state: { completionBadge: boolean }) => unknown) =>
    selector({ completionBadge: completionBadgeState.value }),
}));

describe('SidebarNav', () => {
  it('orders the analysis flow as screening, stock analysis, then chat', () => {
    render(<MemoryRouter initialEntries={['/']}><SidebarNav /></MemoryRouter>);

    const screeningLink = screen.getByRole('link', { name: '选股' });
    expect(screeningLink).toHaveAttribute('href', '/screening');
    expect(screeningLink.querySelector('svg')).toHaveClass('lucide-list-filter');
    expect(screeningLink.querySelector('svg')).not.toHaveClass('lucide-search');
    const hrefs = screen.getAllByRole('link').map((link) => link.getAttribute('href'));
    expect(hrefs.slice(0, 5)).toEqual(['/screening', '/', '/chat', '/portfolio', '/decision-signals']);
    expect(screen.getByText('分析流程')).toBeInTheDocument();
    expect(screen.getByText('组合与验证')).toBeInTheDocument();
    expect(screen.getByText('系统')).toBeInTheDocument();
  });

  it('shows the shared completion badge only when chat completion is pending', () => {
    completionBadgeState.value = true;

    const { rerender } = render(
      <MemoryRouter initialEntries={['/chat']}>
        <SidebarNav />
      </MemoryRouter>,
    );

    expect(screen.getByTestId('chat-completion-badge')).toBeInTheDocument();
    expect(screen.getByLabelText('问股有新消息')).toBeInTheDocument();

    completionBadgeState.value = false;
    rerender(
      <MemoryRouter initialEntries={['/chat']}>
        <SidebarNav />
      </MemoryRouter>,
    );

    expect(screen.queryByTestId('chat-completion-badge')).not.toBeInTheDocument();

    completionBadgeState.value = true;
  });

  it('renders labels and group titles in the expanded sidebar', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <SidebarNav variant="rail" expanded />
      </MemoryRouter>,
    );

    const homeLink = screen.getByRole('link', { name: '首页' });
    expect(homeLink).toHaveClass('dsa-side-link', 'font-medium');
    expect(homeLink.querySelector('span')).not.toHaveClass('sr-only');
    expect(screen.getByText('分析流程')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '折叠侧边栏' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('renders the collapsed rail with icon-only links, separators, and pinned settings', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <SidebarNav variant="rail" />
      </MemoryRouter>,
    );

    const homeLink = screen.getByRole('link', { name: '首页' });
    expect(homeLink.querySelector('span')).toHaveClass('sr-only');
    expect(screen.queryByText('分析流程')).not.toBeInTheDocument();
    expect(document.querySelector('.dsa-sidebar-rail')).toBeInTheDocument();

    const nav = screen.getByRole('navigation', { name: '主导航' });
    expect(nav).toHaveClass('min-h-0', 'overflow-y-auto');
    const settings = screen.getByRole('link', { name: '设置' });
    expect(settings).toHaveClass('shrink-0');
    expect(settings.closest('.dsa-side-pinned')).toBeInTheDocument();
    expect(nav).not.toContainElement(settings);
    expect(nav).not.toContainElement(screen.getByRole('button', { name: '退出' }));

    const toggle = screen.getByRole('button', { name: '展开侧边栏' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveAttribute('aria-controls', 'desktop-sidebar');
  });

  it('toggles the rail through the header button and shows the expanded label', () => {
    const onToggleExpanded = vi.fn();
    const { rerender } = render(
      <MemoryRouter initialEntries={['/chat']}>
        <SidebarNav variant="rail" expanded={false} onToggleExpanded={onToggleExpanded} />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: '展开侧边栏' }));
    expect(onToggleExpanded).toHaveBeenCalledTimes(1);

    rerender(
      <MemoryRouter initialEntries={['/chat']}>
        <SidebarNav variant="rail" expanded onToggleExpanded={onToggleExpanded} />
      </MemoryRouter>,
    );

    const collapse = screen.getByRole('button', { name: '折叠侧边栏' });
    expect(collapse).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(collapse);
    expect(onToggleExpanded).toHaveBeenCalledTimes(2);
  });

  it('shows the route label tooltip for collapsed rail links', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <SidebarNav variant="rail" />
      </MemoryRouter>,
    );

    fireEvent.focus(screen.getByRole('link', { name: '选股' }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent('选股');
  });

  it('renders the alerts navigation item and marks it active', () => {
    render(
      <MemoryRouter initialEntries={['/alerts']}>
        <SidebarNav />
      </MemoryRouter>,
    );

    const alertsLink = screen.getByRole('link', { name: '告警' });
    expect(alertsLink).toHaveAttribute('href', '/alerts');
    expect(alertsLink).toHaveClass('font-medium');
  });

  it('renders the AI signals navigation item and marks it active', () => {
    render(
      <MemoryRouter initialEntries={['/decision-signals']}>
        <SidebarNav />
      </MemoryRouter>,
    );

    const signalsLink = screen.getByRole('link', { name: 'AI 建议' });
    expect(signalsLink).toHaveAttribute('href', '/decision-signals');
    expect(signalsLink).toHaveClass('font-medium');
  });

  it('renders the data center navigation item and marks it active', () => {
    render(
      <MemoryRouter initialEntries={['/data']}>
        <SidebarNav />
      </MemoryRouter>,
    );

    const link = screen.getByRole('link', { name: '数据中心' });
    expect(link).toHaveAttribute('href', '/data');
    expect(link).toHaveClass('font-medium');
  });

  it.each(['/settings?category=system', '/settings/'])(
    'explicitly confirms settings draft loss before logout at %s', async (path) => {
      mockLogout.mockClear();
      render(<MemoryRouter initialEntries={[path]}><SidebarNav /></MemoryRouter>);
      fireEvent.click(screen.getByRole('button', { name: '退出' }));
      expect(await screen.findByText(/退出会丢弃本页未保存的设置/)).toBeInTheDocument();
      expect(screen.getByText(/已发出的保存请求不会因退出而撤销/)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: '取消' }));
      expect(mockLogout).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: '退出' }));
      fireEvent.click(screen.getByRole('button', { name: '确认退出' }));
      expect(mockLogout).toHaveBeenCalledTimes(1);
    },
  );

  it('opens the logout confirmation and confirms logout', async () => {
    render(
      <MemoryRouter initialEntries={['/chat']}>
        <SidebarNav />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: '退出' }));

    expect(await screen.findByRole('heading', { name: '退出登录' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '确认退出' }));
    expect(mockLogout).toHaveBeenCalled();
  });
});
