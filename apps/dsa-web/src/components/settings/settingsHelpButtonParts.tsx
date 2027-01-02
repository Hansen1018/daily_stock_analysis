/* eslint-disable react-refresh/only-export-components -- shared helper module is co-located with its rendering components */
import type { SystemConfigFieldSchema } from '../../types/systemConfig';
import type React from 'react';



export interface SettingsHelpButtonProps {
  fieldKey: string;
  title: string;
  schema?: SystemConfigFieldSchema;
  helpKey?: string;
  examples?: string[];
  docs?: SystemConfigFieldSchema['docs'];
  description?: string;
}



export const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');



export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
}



export function hasItems<T>(items: T[] | undefined): items is T[] {
  return Boolean(items?.length);
}



export function HelpSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  if (!children) {
    return null;
  }

  return (
    <section className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-text">{title}</h3>
      {children}
    </section>
  );
}



export function HelpList({ items }: { items?: string[] }) {
  if (!hasItems(items)) {
    return null;
  }

  return (
    <ul className="space-y-1.5 text-sm leading-6 text-secondary-text">
      {items.map((item) => (
        <li className="flex gap-2" key={item}>
          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan/70" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}



export function CodeExamples({ examples }: { examples?: string[] }) {
  if (!hasItems(examples)) {
    return null;
  }

  return (
    <div className="space-y-2">
      {examples.map((example) => (
        <code
          className="block whitespace-pre-wrap break-words rounded-lg border border-border/70 bg-background/70 px-3 py-2 font-mono text-xs leading-5 text-foreground"
          key={example}
        >
          {example}
        </code>
      ))}
    </div>
  );
}
