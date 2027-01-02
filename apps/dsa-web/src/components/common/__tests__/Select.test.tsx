import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Select } from '../Select';

describe('Select', () => {
  it('renders label and options and reports the selected value', () => {
    const onChange = vi.fn();
    render(
      <Select
        label="模型"
        value="a"
        onChange={onChange}
        options={[{ value: 'a', label: '模型 A' }, { value: 'b', label: '模型 B' }]}
      />,
    );

    const select = screen.getByLabelText('模型');
    expect(screen.getByRole('option', { name: '模型 B' })).toBeInTheDocument();
    fireEvent.change(select, { target: { value: 'b' } });
    expect(onChange).toHaveBeenCalledWith('b');
  });

  it('shows a placeholder option and supports disabled styling', () => {
    const { container } = render(
      <Select value="" onChange={vi.fn()} options={[{ value: 'a', label: 'A' }]} placeholder="请选择" disabled />,
    );

    expect(screen.getByRole('option', { name: '请选择' })).toBeDisabled();
    expect(screen.getByRole('combobox')).toBeDisabled();
    expect(container.firstChild).toHaveClass('flex', 'flex-col');
  });
});
