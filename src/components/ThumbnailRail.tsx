"use client";

import { useEffect, useRef } from "react";
import { Bookmark, X } from "lucide-react";
import { ResilientImage } from "@/components/ResilientImage";
import type { NewspaperPage } from "@/data/epaper";

interface ThumbnailRailProps {
  pages: NewspaperPage[];
  currentPageIndex: number;
  open: boolean;
  bookmarkedPageIds?: Set<string>;
  onSelectPage: (index: number) => void;
  onCloseMobile?: () => void;
}

/** Collapsible thumbnail navigation drawer listing all pages in the active edition. */
export function ThumbnailRail({
  pages,
  currentPageIndex,
  open,
  bookmarkedPageIds,
  onSelectPage,
  onCloseMobile,
}: ThumbnailRailProps) {
  const activeThumbRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    activeThumbRef.current?.scrollIntoView({
      block: "nearest",
      behavior: "smooth",
    });
  }, [open, currentPageIndex]);

  if (!open) {
    return null;
  }

  return (
    <aside
      aria-label="Page thumbnails"
      className="animate-slide-in subtle-scrollbar fixed inset-y-0 left-0 z-30 w-52 shrink-0 overflow-y-auto border-r border-[var(--hairline)] bg-[var(--bg-card)] p-3 shadow-2xl md:static md:z-auto md:shadow-none"
    >
      <div className="mb-3 flex items-center justify-between px-1">
        <span className="text-[12px] font-medium text-[var(--text-secondary)]">
          Pages
        </span>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[12px] tabular-nums text-[var(--text-muted)]">
            {pages.length}
          </span>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close page thumbnails"
              className="inline-flex h-6 w-6 items-center justify-center rounded-[4px] text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] md:hidden"
            >
              <X size={14} strokeWidth={1.5} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {pages.map((page, index) => {
          const isSelected = index === currentPageIndex;
          return (
            <button
              key={page.id}
              ref={isSelected ? activeThumbRef : null}
              type="button"
              onClick={() => {
                onSelectPage(index);
                if (onCloseMobile && window.innerWidth < 768) {
                  onCloseMobile();
                }
              }}
              aria-current={isSelected ? "page" : undefined}
              className={`group flex flex-col rounded-[8px] border p-2 text-left transition-[border-color,background-color] duration-150 [transition-timing-function:var(--ease-craft)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)] ${
                isSelected
                  ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                  : "border-[var(--hairline)] bg-[var(--bg-page)] hover:border-[var(--hairline-strong)]"
              }`}
            >
              <div className="flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-[4px] border border-[var(--hairline)] bg-[var(--bg-card)]">
                {page.kind === "uploaded" && (page.thumbnailUrl || page.imageUrl) ? (
                  <ResilientImage
                    src={page.thumbnailUrl || page.imageUrl || ""}
                    fallbackSrc={page.imageUrl}
                    alt={`Page ${page.pageNumber}`}
                    loading="lazy"
                    decoding="async"
                    fallbackLabel={`P.${page.pageNumber}`}
                    fallbackClassName="h-full w-full"
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col justify-between p-2">
                    <div className="space-y-1">
                      <div className="h-1.5 w-3/4 rounded-xs bg-[var(--text-primary)]/70" />
                      <div className="h-1 w-full rounded-xs bg-[var(--text-muted)]/40" />
                      <div className="h-1 w-5/6 rounded-xs bg-[var(--text-muted)]/40" />
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      <div className="h-8 rounded-xs bg-[var(--bg-raised)]" />
                      <div className="h-8 rounded-xs bg-[var(--bg-raised)]" />
                    </div>
                    <div className="space-y-1">
                      <div className="h-1 w-full rounded-xs bg-[var(--text-muted)]/30" />
                      <div className="h-1 w-2/3 rounded-xs bg-[var(--text-muted)]/30" />
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="truncate text-[12px] font-medium text-[var(--text-primary)]">
                  {page.section}
                </span>
                <span className="flex items-center gap-1">
                  {bookmarkedPageIds?.has(page.id) && (
                    <Bookmark
                      size={11}
                      strokeWidth={1.5}
                      fill="currentColor"
                      aria-label="Bookmarked"
                      className="text-[var(--accent)]"
                    />
                  )}
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      isSelected
                        ? "font-medium text-[var(--accent)]"
                        : "text-[var(--text-muted)]"
                    }`}
                  >
                    {String(page.pageNumber).padStart(2, "0")}
                  </span>
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
