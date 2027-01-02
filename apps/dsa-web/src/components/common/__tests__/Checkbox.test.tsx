import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Checkbox } from '../Checkbox';

describe('Checkbox', () => {
  it('renders a labeled checkbox and toggles its unchecked state', () => {
    render(<Checkbox label="启用通知" />);

    const checkbox = screen.getByRole('checkbox', { name: '启用通知' });
    expect(checkbox).not.toBeChecked();
    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();
  });

  it('keeps the legacy native onChange event API', () => {
    const onChange = vi.fn();
    render(<Checkbox label="启用通知" onChange={onChange} />);

    fireEvent.click(screen.getByRole('checkbox', { name: '启用通知' }));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0].target.checked).toBe(true);
  });

  it('supports controlled onCheckedChange without flipping its own state', () => {
    const onCheckedChange = vi.fn();
    const { rerender } = render(
      <Checkbox label="启用通知" checked={false} onCheckedChange={onCheckedChange} />,
    );

    fireEvent.click(screen.getByRole('checkbox', { name: '启用通知' }));
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    expect(screen.getByRole('checkbox', { name: '启用通知' })).not.toBeChecked();

    rerender(<Checkbox label="启用通知" checked onCheckedChange={onCheckedChange} />);
    expect(screen.getByRole('checkbox', { name: '启用通知' })).toBeChecked();
  });

  it('does not toggle when disabled', () => {
    const onChange = vi.fn();
    render(<Checkbox label="启用通知" disabled onChange={onChange} />);

    fireEvent.click(screen.getByRole('checkbox', { name: '启用通知' }));

    expect(screen.getByRole('checkbox', { name: '启用通知' })).toBeDisabled();
    expect(onChange).not.toHaveBeenCalled();
  });
});
