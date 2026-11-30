"use client";

import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { IssueCard } from "@/components/IssueCard";
import type { EditionSummary } from "@/lib/serverEditionStore";

interface NewsstandRowProps {
  title: string;
  subtitle?: string;
  items: EditionSummary[];
  showRanks?: boolean;
  readingProgress: Record<string, number>;
  myListSet: Set<string>;
  loadingEditionId: string | null;
  isAdmin: boolean;
  onExploreAll?: () => void;
  onOpenEdition: (editionId: string) => void;
  onOpenDetail: (edition: EditionSummary) => void;
  onToggleMyList: (editionId: string) => void;
  onEditEdition: (edition: EditionSummary) => void;
  onDeleteEdition: (editionId: string) => void;
}

/** Netflix-style horizontal scrollable shelf with left/right scroll chevrons. */
export function NewsstandRow({
  title,
  subtitle,
  items,
  showRanks = false,
  readingProgress,
  myListSet,
  loadingEditionId,
  isAdmin,
  onExploreAll,
  onOpenEdition,
  onOpenDetail,
  onToggleMyList,
  onEditEdition,
  onDeleteEdition,
}: NewsstandRowProps) {
  const trackRef = useRef<HTMLDivElement>(null);

  if (items.length === 0) {
    return null;
  }

  function scrollByDirection(direction: -1 | 1) {
    if (!trackRef.current) return;
    const distance = Math.max(480, trackRef.current.clientWidth * 0.78);
    trackRef.current.scrollBy({
      left: direction * distance,
      behavior: "smooth",
    });
  }

  return (
    <section className="group/row relative py-4">
      <div className="mx-auto flex max-w-[1440px] items-baseline justify-between gap-4 px-4 sm:px-8">
        <div className="flex items-baseline gap-3">
          <h2 className="text-[20px] font-medium tracking-[-0.01em] text-[var(--text-primary)]">
            {title}
          </h2>
          {subtitle && (
            <span className="hidden font-mono text-[12px] text-[var(--text-muted)] sm:inline">
              {subtitle}
            </span>
          )}
        </div>

        {onExploreAll && (
          <button
            type="button"
            onClick={onExploreAll}
            className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--text-secondary)] transition-colors duration-150 hover:text-[var(--accent)]"
          >
            <span>Explore all</span>
            <ChevronRight size={14} strokeWidth={1.5} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="relative mx-auto mt-3 max-w-[1440px]">
        <button
          type="button"
          onClick={() => scrollByDirection(-1)}
          aria-label={`Scroll ${title} left`}
          className="absolute left-2 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--hairline-strong)] bg-[var(--bg-card)]/95 text-[var(--text-primary)] opacity-0 shadow-[var(--shadow-card)] transition-[opacity,background-color] duration-150 hover:bg-[var(--bg-raised)] group-hover/row:opacity-100 md:inline-flex"
        >
          <ChevronLeft size={18} strokeWidth={1.5} aria-hidden="true" />
        </button>

        <div
          ref={trackRef}
          className="no-scrollbar flex gap-4 overflow-x-auto px-4 pb-2 sm:px-8"
        >
          {items.map((edition, idx) => (
            <IssueCard
              key={edition.id}
              edition={edition}
              rankIndex={showRanks ? idx + 1 : undefined}
              savedPageIdx={readingProgress[edition.id] ?? 0}
              isInMyList={myListSet.has(edition.id)}
              isLoading={loadingEditionId === edition.id}
              isAdmin={isAdmin}
              variant="rail"
              onOpenEdition={onOpenEdition}
              onOpenDetail={onOpenDetail}
              onToggleMyList={onToggleMyList}
              onEditEdition={onEditEdition}
              onDeleteEdition={onDeleteEdition}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => scrollByDirection(1)}
          aria-label={`Scroll ${title} right`}
          className="absolute right-2 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--hairline-strong)] bg-[var(--bg-card)]/95 text-[var(--text-primary)] opacity-0 shadow-[var(--shadow-card)] transition-[opacity,background-color] duration-150 hover:bg-[var(--bg-raised)] group-hover/row:opacity-100 md:inline-flex"
        >
          <ChevronRight size={18} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
