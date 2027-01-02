import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Toolbar } from '../Toolbar';

describe('Toolbar', () => {
  it('renders left and right slots', () => {
    render(
      <Toolbar
        left={<span>筛选</span>}
        right={<button type="button">刷新</button>}
      />,
    );

    expect(screen.getByText('筛选')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '刷新' })).toBeInTheDocument();
  });
});
