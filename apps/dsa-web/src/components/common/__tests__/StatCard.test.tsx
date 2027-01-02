import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StatCard } from '../StatCard';

describe('StatCard', () => {
  it('renders label, value, hint and icon with the default tone', () => {
    const { container } = render(
      <StatCard
        label="Total Return"
        value="+12.4%"
        hint="vs last month"
        icon={<span data-testid="stat-icon" />}
      />,
    );

    expect(screen.getByText('Total Return')).toBeInTheDocument();
    expect(screen.getByText('+12.4%')).toBeInTheDocument();
    expect(screen.getByText('vs last month')).toBeInTheDocument();
    expect(screen.getByTestId('stat-icon')).toBeInTheDocument();
    expect(container.firstChild).toHaveClass('border-subtle');
  });

  it('applies a tone class and custom className', () => {
    const { container } = render(
      <StatCard label="Loss" value="-3%" tone="danger" className="custom-stat" />,
    );

    expect(container.firstChild).toHaveClass('border-danger/18', 'custom-stat');
  });
});
