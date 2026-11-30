"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { IssueCard } from "@/components/IssueCard";
import type { EditionSummary } from "@/data/epaper";

interface NewsstandRowProps {
  title: string;
  subtitle?: string;
  items: EditionSummary[];
  showRanks?: boolean;
  deferUntilVisible?: boolean;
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

/**
 * Netflix-style horizontal scrollable shelf with scroll-edge chevron visibility
 * and optional intersection-based lazy mounting for below-the-fold rows.
 */
export function NewsstandRow({
  title,
  subtitle,
  items,
  showRanks = false,
  deferUntilVisible = false,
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
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(!deferUntilVisible);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollEdges = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 12);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 12);
  }, []);

  useEffect(() => {
    if (isVisible || !sectionRef.current) return;
    if (typeof IntersectionObserver === "undefined") {
      queueMicrotask(() => setIsVisible(true));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "320px 0px" }
    );

    observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, [isVisible]);

  useEffect(() => {
    if (!isVisible) return;
    const rafId = requestAnimationFrame(updateScrollEdges);
    window.addEventListener("resize", updateScrollEdges);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", updateScrollEdges);
    };
  }, [isVisible, items.length, updateScrollEdges]);

  if (items.length === 0) {
    return null;
  }

  function scrollByDirection(direction: -1 | 1) {
    if (!trackRef.current) return;
    const distance = Math.max(460, trackRef.current.clientWidth * 0.8);
    trackRef.current.scrollBy({
      left: direction * distance,
      behavior: "smooth",
    });
  }

  return (
    <section ref={sectionRef} className="group/row relative py-4">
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

      {!isVisible ? (
        <div
          aria-hidden="true"
          className="mx-auto mt-3 h-[390px] max-w-[1440px] px-4 sm:px-8"
        />
      ) : (
        <div className="relative mx-auto mt-3 max-w-[1440px]">
          {canScrollLeft && (
            <button
              type="button"
              onClick={() => scrollByDirection(-1)}
              aria-label={`Scroll ${title} left`}
              className="absolute left-2 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--hairline-strong)] bg-[var(--bg-card)]/95 text-[var(--text-primary)] opacity-0 shadow-[var(--shadow-card)] backdrop-blur-sm transition-[opacity,background-color] duration-150 hover:bg-[var(--bg-raised)] group-hover/row:opacity-100 md:inline-flex"
            >
              <ChevronLeft size={18} strokeWidth={1.5} aria-hidden="true" />
            </button>
          )}

          <div
            ref={trackRef}
            onScroll={updateScrollEdges}
            className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 scroll-pl-4 sm:px-8 sm:scroll-pl-8"
          >
            {items.map((edition, idx) => (
              <div key={edition.id} className="snap-start">
                <IssueCard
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
              </div>
            ))}
          </div>

          {canScrollRight && (
            <button
              type="button"
              onClick={() => scrollByDirection(1)}
              aria-label={`Scroll ${title} right`}
              className="absolute right-2 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--hairline-strong)] bg-[var(--bg-card)]/95 text-[var(--text-primary)] opacity-0 shadow-[var(--shadow-card)] backdrop-blur-sm transition-[opacity,background-color] duration-150 hover:bg-[var(--bg-raised)] group-hover/row:opacity-100 md:inline-flex"
            >
              <ChevronRight size={18} strokeWidth={1.5} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </section>
  );
}
