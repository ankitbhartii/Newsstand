"use client";

import { Highlighter, Trash2, X } from "lucide-react";
import type { NewspaperPage, ReaderHighlight } from "@/data/epaper";

interface HighlightsDrawerProps {
  open: boolean;
  pages: NewspaperPage[];
  highlights: ReaderHighlight[];
  onClose: () => void;
  onJumpToPage: (pageIndex: number) => void;
  onRemoveHighlight: (id: string) => void;
}

function getDotClass(color: ReaderHighlight["color"]): string {
  if (color === "amber") return "bg-amber-400";
  if (color === "cobalt") return "bg-blue-500";
  return "bg-emerald-500";
}

/** Side drawer listing all saved highlights and margin notes for the active issue. */
export function HighlightsDrawer({
  open,
  pages,
  highlights,
  onClose,
  onJumpToPage,
  onRemoveHighlight,
}: HighlightsDrawerProps) {
  if (!open) {
    return null;
  }

  const pageIndexById = new Map<string, number>();
  pages.forEach((p, idx) => pageIndexById.set(p.id, idx));

  const issueHighlights = highlights.filter((h) => pageIndexById.has(h.pageId));

  return (
    <aside
      aria-label="Saved highlights and notes"
      className="animate-craft-rise fixed inset-y-0 right-0 z-30 flex w-72 shrink-0 flex-col border-l border-[var(--hairline)] bg-[var(--bg-card)] shadow-2xl md:static md:z-auto md:shadow-none"
    >
      <div className="flex h-12 items-center justify-between border-b border-[var(--hairline)] px-4">
        <div className="flex items-center gap-2">
          <Highlighter
            size={15}
            strokeWidth={1.5}
            aria-hidden="true"
            className="text-[var(--accent)]"
          />
          <span className="text-[13px] font-medium text-[var(--text-primary)]">
            Highlights ({issueHighlights.length})
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close highlights drawer"
          className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
        >
          <X size={15} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>

      <div className="subtle-scrollbar flex-1 overflow-y-auto p-3">
        {issueHighlights.length === 0 ? (
          <p className="p-2 text-[13px] leading-5 text-[var(--text-muted)]">
            Click any word in the newspaper to highlight it or attach a margin
            note
          </p>
        ) : (
          <div className="space-y-2">
            {issueHighlights.map((item) => {
              const pageIdx = pageIndexById.get(item.pageId) ?? 0;
              const pageNum = pages[pageIdx]?.pageNumber ?? pageIdx + 1;
              return (
                <div
                  key={item.id}
                  className="rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-page)] p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onJumpToPage(pageIdx)}
                      className="flex items-center gap-2 text-left"
                    >
                      <span
                        aria-hidden="true"
                        className={`h-2.5 w-2.5 shrink-0 rounded-full ${getDotClass(
                          item.color
                        )}`}
                      />
                      <span className="font-serif text-[17px] leading-tight text-[var(--text-primary)] hover:text-[var(--accent)]">
                        {item.word}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onRemoveHighlight(item.id)}
                      aria-label={`Remove highlight ${item.word}`}
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--negative)]"
                    >
                      <Trash2 size={13} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  </div>

                  {item.note && (
                    <p className="mt-2 text-[12px] leading-5 text-[var(--text-primary)]">
                      {item.note}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => onJumpToPage(pageIdx)}
                    className="mt-2 font-mono text-[11px] text-[var(--text-muted)] hover:text-[var(--accent)]"
                  >
                    Page {String(pageNum).padStart(2, "0")}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
