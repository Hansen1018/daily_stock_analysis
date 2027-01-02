import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Loading } from '../Loading';

describe('Loading', () => {
  it('renders the default localized label and a custom label', () => {
    const { container, rerender } = render(<Loading />);
    expect(screen.getByText('正在加载')).toBeInTheDocument();

    rerender(<Loading label="加载报告" className="custom-loading" />);
    expect(screen.getByText('加载报告')).toBeInTheDocument();
    expect(container.firstChild).toHaveClass('custom-loading');
  });
});
