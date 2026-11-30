"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { SHOWCASE_TABS } from "@/data/content";

/** Interactive workbench switching codebase views and copying snippets in place. */
export function Showcase() {
  const [activeId, setActiveId] = useState(SHOWCASE_TABS[0].id);
  const [copied, setCopied] = useState(false);

  const activeTab =
    SHOWCASE_TABS.find((tab) => tab.id === activeId) ?? SHOWCASE_TABS[0];

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(activeTab.codeSnippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section
      id="showcase"
      className="scroll-mt-14 border-b border-[var(--hairline)] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl">
            <h2 className="text-[28px] font-normal leading-[1.15] tracking-[-0.01em] text-[var(--text-primary)] sm:text-[32px]">
              Interactive workbench
            </h2>
            <p className="mt-3 text-[15px] leading-6 text-[var(--text-secondary)]">
              Switch between structure, content schema, and local commands in
              place
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Workbench views"
            className="inline-flex flex-wrap gap-1 rounded-[12px] border border-[var(--hairline)] bg-[var(--bg-raised)] p-1"
          >
            {SHOWCASE_TABS.map((tab) => {
              const isSelected = tab.id === activeTab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    setActiveId(tab.id);
                    setCopied(false);
                  }}
                  className={`inline-flex h-9 items-center gap-2 rounded-[8px] px-3 text-[14px] font-medium transition-[background-color,color] duration-150 [transition-timing-function:var(--ease-craft)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)] ${
                    isSelected
                      ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[var(--shadow-card)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <kbd className="inline-flex h-5 items-center rounded-[4px] border border-[var(--hairline)] px-2 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                    {tab.shortcut}
                  </kbd>
                </button>
              );
            })}
          </div>
        </div>

        <div
          role="tabpanel"
          className="mt-8 grid grid-cols-1 gap-8 rounded-[16px] border border-[var(--hairline)] bg-[var(--bg-card)] p-6 sm:p-8 lg:grid-cols-12"
        >
          <div className="flex flex-col justify-center lg:col-span-5">
            <h3 className="text-[20px] font-medium leading-7 text-[var(--text-primary)]">
              {activeTab.headline}
            </h3>
            <p className="mt-3 text-[14px] leading-6 text-[var(--text-secondary)]">
              {activeTab.description}
            </p>
            <ul className="mt-6 space-y-2 text-[14px] leading-5 text-[var(--text-primary)]">
              {activeTab.highlights.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center text-[var(--accent)]">
                    <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-[8px] bg-[var(--bg-well)]">
              <div className="flex h-10 items-center justify-between border-b border-white/10 px-4">
                <span className="font-mono text-[12px] text-[#aaa398]">
                  {activeTab.label}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex h-7 items-center gap-2 rounded-[4px] px-2 font-mono text-[12px] text-[#aaa398] transition-[color,background-color] duration-150 [transition-timing-function:var(--ease-craft)] hover:bg-white/10 hover:text-[#efe9de] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)]"
                >
                  {copied ? (
                    <Check size={14} strokeWidth={1.5} aria-hidden="true" />
                  ) : (
                    <Copy size={14} strokeWidth={1.5} aria-hidden="true" />
                  )}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
              </div>
              <pre className="overflow-x-auto p-5 font-mono text-[13px] leading-6 text-[#efe9de]">
                <code>{activeTab.codeSnippet}</code>
              </pre>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
