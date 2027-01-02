import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Card } from '../Card';

describe('Card', () => {
  it('renders title, subtitle and children with the legacy variant metadata', () => {
    const { container } = render(
      <Card title="标题" subtitle="SUBTITLE" variant="bordered" padding="lg">
        <p>内容</p>
      </Card>,
    );

    expect(screen.getByRole('heading', { level: 2, name: '标题' })).toBeInTheDocument();
    expect(screen.getByText('SUBTITLE')).toBeInTheDocument();
    expect(screen.getByText('内容')).toBeInTheDocument();
    expect(container.firstChild).toHaveAttribute('data-variant', 'bordered');
    expect(container.firstChild).toHaveClass('p-6');
  });

  it('supports hoverable state and forwards className', () => {
    const { container } = render(<Card hoverable className="custom-card">内容</Card>);

    expect(container.firstChild).toHaveClass('terminal-card-hover', 'custom-card');
  });
});
