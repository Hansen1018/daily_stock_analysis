import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Collapsible } from '../Collapsible';

describe('Collapsible', () => {
  it('starts closed and toggles its content by trigger', () => {
    render(<Collapsible title="高级"> <p>内容</p> </Collapsible>);

    expect(screen.queryByText('内容')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /高级/ }));
    expect(screen.getByText('内容')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /高级/ }));
    expect(screen.queryByText('内容')).not.toBeInTheDocument();
  });

  it('supports defaultOpen and an icon', () => {
    render(<Collapsible title="高级" defaultOpen icon={<span data-testid="icon" />}>内容</Collapsible>);

    expect(screen.getByText('内容')).toBeInTheDocument();
    expect(screen.getByTestId('icon')).toBeInTheDocument();
  });
});
