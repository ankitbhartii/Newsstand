"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import type { NewspaperPage } from "@/data/epaper";

interface IssueSearchDrawerProps {
  open: boolean;
  pages: NewspaperPage[];
  onClose: () => void;
  onJumpToPage: (pageIndex: number) => void;
}

interface SearchMatch {
  pageIndex: number;
  pageNumber: number;
  section: string;
  snippet: string;
}

/** Side drawer for full-text search across all pages in the active newspaper issue. */
export function IssueSearchDrawer({
  open,
  pages,
  onClose,
  onJumpToPage,
}: IssueSearchDrawerProps) {
  const [query, setQuery] = useState("");

  const matches = useMemo<SearchMatch[]>(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];

    const results: SearchMatch[] = [];
    pages.forEach((page, idx) => {
      const chunks: string[] = [];
      if (page.extractedText) chunks.push(page.extractedText);
      for (const a of page.articles ?? []) {
        chunks.push(a.headline, a.summary, ...a.paragraphs);
      }
      const fullText = chunks.join(" ");
      const lower = fullText.toLowerCase();
      const pos = lower.indexOf(q);
      if (pos >= 0) {
        const start = Math.max(0, pos - 40);
        const end = Math.min(fullText.length, pos + q.length + 80);
        const prefix = start > 0 ? "..." : "";
        const suffix = end < fullText.length ? "..." : "";
        results.push({
          pageIndex: idx,
          pageNumber: page.pageNumber,
          section: page.section,
          snippet: `${prefix}${fullText.slice(start, end)}${suffix}`,
        });
      }
    });

    return results;
  }, [pages, query]);

  if (!open) {
    return null;
  }

  return (
    <aside
      aria-label="Search inside issue"
      className="animate-craft-rise fixed inset-y-0 right-0 z-30 flex w-72 shrink-0 flex-col border-l border-[var(--hairline)] bg-[var(--bg-card)] shadow-2xl md:static md:z-auto md:shadow-none"
    >
      <div className="flex h-12 items-center justify-between border-b border-[var(--hairline)] px-4">
        <div className="flex items-center gap-2">
          <Search
            size={15}
            strokeWidth={1.5}
            aria-hidden="true"
            className="text-[var(--accent)]"
          />
          <span className="text-[13px] font-medium text-[var(--text-primary)]">
            Search issue
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close issue search"
          className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
        >
          <X size={15} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>

      <div className="border-b border-[var(--hairline)] p-3">
        <input
          type="search"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search headlines or text"
          className="h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--bg-page)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
        />
      </div>

      <div className="subtle-scrollbar flex-1 overflow-y-auto p-3">
        {query.trim().length < 2 ? (
          <p className="p-2 text-[13px] text-[var(--text-muted)]">
            Type at least 2 characters to search across all {pages.length} pages
          </p>
        ) : matches.length === 0 ? (
          <p className="p-2 text-[13px] text-[var(--text-muted)]">
            No matches found for &ldquo;{query.trim()}&rdquo;
          </p>
        ) : (
          <div className="space-y-2">
            {matches.map((match) => (
              <button
                key={match.pageIndex}
                type="button"
                onClick={() => onJumpToPage(match.pageIndex)}
                className="w-full rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-page)] p-3 text-left transition-[border-color] duration-150 hover:border-[var(--accent)]"
              >
                <div className="flex items-center justify-between font-mono text-[11px] text-[var(--accent)]">
                  <span>{match.section}</span>
                  <span>Page {String(match.pageNumber).padStart(2, "0")}</span>
                </div>
                <p className="mt-1.5 text-[12px] leading-5 text-[var(--text-secondary)]">
                  {match.snippet}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
