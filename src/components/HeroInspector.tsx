"use client";

import { useState } from "react";
import { Layers } from "lucide-react";
import { INSPECTOR_LAYERS } from "@/data/content";

/** Interactive coded product preview showing live section architecture and spacing tokens. */
export function HeroInspector() {
  const [selectedId, setSelectedId] = useState(INSPECTOR_LAYERS[0].id);
  const activeLayer =
    INSPECTOR_LAYERS.find((layer) => layer.id === selectedId) ??
    INSPECTOR_LAYERS[0];

  return (
    <div className="rounded-[16px] border border-[var(--hairline)] bg-[var(--bg-card)] p-2 shadow-[var(--shadow-card)]">
      <div className="flex h-10 items-center justify-between border-b border-[var(--hairline)] px-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-5 w-5 items-center justify-center text-[var(--text-muted)]">
            <Layers size={16} strokeWidth={1.5} aria-hidden="true" />
          </span>
          <span className="font-mono text-[12px] text-[var(--text-secondary)]">
            src/app/page.tsx
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-[var(--accent)]"
          />
          <span className="font-mono text-[12px] tabular-nums text-[var(--text-muted)]">
            4 layers
          </span>
        </div>
      </div>

      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-12">
        <div
          role="listbox"
          aria-label="Page sections"
          className="flex flex-col gap-1 rounded-[8px] bg-[var(--bg-raised)] p-2 sm:col-span-5"
        >
          {INSPECTOR_LAYERS.map((layer) => {
            const isSelected = layer.id === activeLayer.id;
            return (
              <button
                key={layer.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => setSelectedId(layer.id)}
                className={`flex h-9 w-full items-center gap-2 rounded-[4px] px-2 text-left transition-[background-color,color] duration-150 [transition-timing-function:var(--ease-craft)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)] ${
                  isSelected
                    ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[var(--shadow-card)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span
                  className={`font-mono text-[12px] tabular-nums ${
                    isSelected
                      ? "font-medium text-[var(--accent)]"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  {layer.index}
                </span>
                <span className="truncate text-[13px] font-medium">
                  {layer.name}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col justify-between rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-page)] p-4 sm:col-span-7">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[12px] text-[var(--accent)]">
                {activeLayer.file}
              </span>
              <span className="font-mono text-[12px] text-[var(--text-muted)]">
                {activeLayer.renderMode}
              </span>
            </div>

            <p className="mt-2 text-[14px] leading-5 text-[var(--text-secondary)]">
              {activeLayer.summary}
            </p>

            <div className="mt-3 flex items-center justify-between border-t border-[var(--hairline)] pt-3">
              <span className="text-[12px] text-[var(--text-muted)]">
                Spacing cadence
              </span>
              <span className="font-mono text-[12px] tabular-nums text-[var(--text-primary)]">
                {activeLayer.paddingToken}
              </span>
            </div>
          </div>

          <pre className="mt-4 overflow-x-auto rounded-[8px] bg-[var(--bg-well)] p-3 font-mono text-[12px] leading-5 text-[#efe9de]">
            <code>{activeLayer.lines.join("\n")}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
