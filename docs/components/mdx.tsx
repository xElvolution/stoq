import defaultMdxComponents from 'fumadocs-ui/mdx';
import { Callout } from 'fumadocs-ui/components/callout';
import { Card, Cards } from 'fumadocs-ui/components/card';
import { Step, Steps } from 'fumadocs-ui/components/steps';
import { Tab, Tabs } from 'fumadocs-ui/components/tabs';
import { Accordion, Accordions } from 'fumadocs-ui/components/accordion';
import type { MDXComponents } from 'mdx/types';
import type { ReactNode } from 'react';

/** A formula or worked line, set apart in glass. */
function Formula({ children, note }: { children: ReactNode; note?: string }) {
  return (
    <div className="glass my-5 rounded-[18px] px-5 py-4">
      <div className="overflow-x-auto font-mono text-[15px] font-semibold leading-relaxed text-[#e4d4ff]">{children}</div>
      {note ? <p className="mt-2 !mb-0 text-[13px] text-[#b4a3cd]">{note}</p> : null}
    </div>
  );
}

/** A short list of facts: label on the left, value on the right. */
function Facts({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="glass my-5 divide-y divide-[rgba(218,204,238,0.09)] overflow-hidden rounded-[18px]">
      {rows.map(([k, v]) => (
        <div key={k} className="flex flex-col gap-0.5 px-5 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
          <dt className="text-[14px] leading-snug text-[#b4a3cd]">{k}</dt>
          <dd className="!m-0 text-[14px] font-semibold leading-snug text-[#f3ecff] [overflow-wrap:anywhere] sm:max-w-[68%] sm:text-right">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A Solana address in a block that wraps on phones. */
function Addr({ children }: { children: ReactNode }) {
  return <code className="addr">{children}</code>;
}

/** Devnet status chip row for the top of a feature page. */
function Status({ items }: { items: string[] }) {
  return (
    <div className="mb-6 flex flex-wrap gap-2">
      {items.map((i) => (
        <span key={i} className="rounded-full border border-[rgba(201,162,255,0.28)] bg-[rgba(153,69,255,0.14)] px-3 py-1 text-[13px] font-semibold text-[#e4d4ff]">{i}</span>
      ))}
    </div>
  );
}

export function getMDXComponents(components?: MDXComponents) {
  return {
    ...defaultMdxComponents,
    Callout, Card, Cards, Step, Steps, Tab, Tabs, Accordion, Accordions,
    Formula, Facts, Addr, Status,
    ...components,
  } satisfies MDXComponents;
}

export const useMDXComponents = getMDXComponents;

declare global {
  type MDXProvidedComponents = ReturnType<typeof getMDXComponents>;
}
