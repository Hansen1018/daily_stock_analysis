import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AppPage } from '../AppPage';

describe('AppPage', () => {
  it('renders children in the centered page container', () => {
    const { container } = render(<AppPage className="custom-page"><p>页面</p></AppPage>);

    expect(container.firstChild).toHaveClass('mx-auto', 'custom-page');
    expect(screen.getByText('页面')).toBeInTheDocument();
  });
});
