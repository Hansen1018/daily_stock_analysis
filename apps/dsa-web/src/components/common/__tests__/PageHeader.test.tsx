import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PageHeader } from '../PageHeader';

describe('PageHeader', () => {
  it('renders eyebrow, h1 title, description and actions', () => {
    render(
      <PageHeader
        eyebrow="MARKET"
        title="大盘复盘"
        description="查看今日市场"
        actions={<button type="button">刷新</button>}
      />,
    );

    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByText('MARKET')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: '大盘复盘' })).toBeInTheDocument();
    expect(screen.getByText('查看今日市场')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '刷新' })).toBeInTheDocument();
  });

  it('renders minimal content and forwards className', () => {
    const { container } = render(<PageHeader title="标题" className="custom-header" />);

    expect(container.firstChild).toHaveClass('glass-panel-lg', 'custom-header');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
