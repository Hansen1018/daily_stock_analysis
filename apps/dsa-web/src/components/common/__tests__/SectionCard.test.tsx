import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SectionCard } from '../SectionCard';

describe('SectionCard', () => {
  it('renders title, subtitle, actions and children', () => {
    render(
      <SectionCard
        title="基础设置"
        subtitle="SETTINGS"
        actions={<button type="button">编辑</button>}
      >
        <p>内容</p>
      </SectionCard>,
    );

    expect(screen.getByRole('heading', { level: 2, name: '基础设置' })).toBeInTheDocument();
    expect(screen.getByText('SETTINGS')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '编辑' })).toBeInTheDocument();
    expect(screen.getByText('内容')).toBeInTheDocument();
  });
});
