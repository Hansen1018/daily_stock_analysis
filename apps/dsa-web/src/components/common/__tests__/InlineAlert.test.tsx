import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { InlineAlert } from '../InlineAlert';

describe('InlineAlert', () => {
  it('renders an alert with title, message, action and the default info tone', () => {
    render(
      <InlineAlert
        title="提示"
        message="保存成功"
        action={<button type="button">查看</button>}
      />,
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('提示');
    expect(alert).toHaveTextContent('保存成功');
    expect(alert).toHaveClass('text-cyan');
    expect(screen.getByRole('button', { name: '查看' })).toBeInTheDocument();
  });

  it('applies the warning variant class and custom className', () => {
    const { container } = render(
      <InlineAlert message="注意" variant="warning" className="custom-alert" />,
    );

    expect(container.firstChild).toHaveClass('text-warning', 'custom-alert');
  });
});
