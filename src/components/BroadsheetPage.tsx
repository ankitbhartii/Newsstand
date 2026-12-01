"use client";

import { useMemo } from "react";
import { ResilientImage } from "@/components/ResilientImage";
import {
  DEFAULT_PUBLICATION_NAME,
  normalizeLookupToken,
  type NewspaperArticle,
  type NewspaperPage,
  type ReaderHighlight,
} from "@/data/epaper";
import type { WordSelectionTarget } from "@/components/WordLookupPopover";

interface BroadsheetPageProps {
  page: NewspaperPage;
  publicationName: string;
  editionName: string;
  date: string;
  spreadMode?: boolean;
  selectedArticleId: string | null;
  activeLookupWord: string | null;
  highlights: ReaderHighlight[];
  onSelectArticle: (article: NewspaperArticle) => void;
  onLookupWord: (target: WordSelectionTarget) => void;
}

function getHighlightBg(color: ReaderHighlight["color"]): string {
  if (color === "amber") return "bg-amber-300/45";
  if (color === "cobalt") return "bg-blue-400/35";
  return "bg-emerald-400/35";
}

/**
 * Renders either an uploaded PDF/image page with an interactive Kindle-style
 * word overlay, or a sample broadsheet page with clickable story blocks.
 */
export function BroadsheetPage({
  page,
  publicationName,
  editionName,
  date,
  spreadMode = false,
  selectedArticleId,
  activeLookupWord,
  highlights,
  onSelectArticle,
  onLookupWord,
}: BroadsheetPageProps) {
  const highlightByWord = useMemo(() => {
    const map = new Map<string, ReaderHighlight>();
    for (const h of highlights) {
      if (h.pageId === page.id) {
        map.set(h.word.toLowerCase(), h);
      }
    }
    return map;
  }, [highlights, page.id]);

  const activeWordLower = activeLookupWord?.toLowerCase() ?? "";

  function handleSelectionLookup(event: React.MouseEvent<HTMLDivElement>) {
    const selection = window.getSelection()?.toString().trim();
    if (selection && selection.length > 1) {
      onLookupWord({
        word: selection,
        context: selection,
        pageId: page.id,
        x: event.clientX,
        y: event.clientY,
      });
    }
  }

  const widthClass = spreadMode
    ? "w-[min(560px,42vw)]"
    : "w-[min(780px,calc(100vw-2rem))] md:w-[780px]";

  if (page.kind === "uploaded" && page.imageUrl) {
    const textBoxes = page.textBoxes ?? [];

    return (
      <div
        onMouseUp={handleSelectionLookup}
        className={`relative ${widthClass} overflow-hidden rounded-[4px] border border-[var(--hairline-strong)] bg-white shadow-[0_8px_24px_rgba(31,27,22,0.08)]`}
      >
        <ResilientImage
          src={page.imageUrl}
          fallbackSrc={page.thumbnailUrl}
          alt={`${editionName} page ${page.pageNumber}`}
          draggable={false}
          loading="eager"
          decoding="async"
          allowRetryButton
          fallbackLabel={`Page ${page.pageNumber} image unavailable — retry or reconnect Blob storage`}
          fallbackClassName="aspect-[3/4] w-full"
          className="block h-auto w-full select-none"
        />

        {textBoxes.length > 0 && (
          <div
            aria-label="Interactive page text layer"
            className="absolute inset-0 select-text"
          >
            {textBoxes.map((box) => {
              const words = box.text.split(/\s+/).filter(Boolean);
              return (
                <div
                  key={box.id}
                  style={{
                    left: `${box.leftPct}%`,
                    top: `${box.topPct}%`,
                    width: `${box.widthPct}%`,
                    height: `${box.heightPct}%`,
                  }}
                  className="absolute flex items-center justify-between overflow-hidden leading-none"
                >
                  {words.map((word, idx) => {
                    const normalized = normalizeLookupToken(word);
                    const matchedHighlight = normalized
                      ? highlightByWord.get(normalized)
                      : undefined;
                    const isPressed =
                      Boolean(activeWordLower) &&
                      Boolean(normalized) &&
                      activeWordLower === normalized;

                    return (
                      <span
                        key={`${box.id}-w${idx}`}
                        role="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.stopPropagation();
                          const sel = window.getSelection()?.toString().trim();
                          if (sel && sel.length > 1) return;
                          onLookupWord({
                            word: normalized || word,
                            context: box.text,
                            pageId: page.id,
                            x: e.clientX,
                            y: e.clientY,
                          });
                        }}
                        className={`cursor-pointer rounded-[2px] px-[1px] text-[10px] text-transparent selection:bg-blue-500/25 ${
                          matchedHighlight
                            ? getHighlightBg(matchedHighlight.color)
                            : isPressed
                              ? "bg-blue-500/25"
                              : ""
                        }`}
                      >
                        {word}
                      </span>
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  const articles = page.articles ?? [];

  return (
    <article
      className={`${widthClass} rounded-[4px] border border-[var(--hairline-strong)] bg-[var(--bg-card)] p-5 text-[var(--text-primary)] shadow-[0_8px_24px_rgba(31,27,22,0.08)] sm:p-8`}
    >
      {page.pageNumber === 1 ? (
        <header className="border-b-2 border-[var(--text-primary)] pb-4">
          <div className="flex items-center justify-between font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
            <span>{editionName}</span>
            <span>{date}</span>
            <span>Page 01</span>
          </div>
          <h2 className="mt-3 text-center font-serif text-[32px] leading-none tracking-[-0.02em] text-[var(--text-primary)] sm:text-[44px]">
            {publicationName || DEFAULT_PUBLICATION_NAME}
          </h2>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--hairline)] pt-2 text-[12px] text-[var(--text-secondary)]">
            <span>{page.section}</span>
            <span className="hidden sm:inline">
              Click any story block to open Article View
            </span>
          </div>
        </header>
      ) : (
        <header className="flex items-center justify-between border-b border-[var(--text-primary)] pb-3 font-mono text-[12px] tabular-nums text-[var(--text-secondary)]">
          <span>{publicationName || DEFAULT_PUBLICATION_NAME}</span>
          <span className="font-sans font-medium text-[var(--text-primary)]">
            {page.section}
          </span>
          <span>
            {date} · Page {String(page.pageNumber).padStart(2, "0")}
          </span>
        </header>
      )}

      <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6">
        {articles.map((story) => {
          const isSelected = story.id === selectedArticleId;
          return (
            <button
              key={story.id}
              type="button"
              onClick={() => onSelectArticle(story)}
              className={`group flex flex-col rounded-[8px] border p-4 text-left transition-[border-color,background-color] duration-150 [transition-timing-function:var(--ease-craft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                story.colSpan === 2 ? "sm:col-span-2" : "sm:col-span-1"
              } ${
                isSelected
                  ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                  : "border-[var(--hairline)] bg-[var(--bg-page)]/50 hover:border-[var(--accent)] hover:bg-[var(--bg-page)]"
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-medium text-[var(--accent)]">
                  {story.kicker}
                </span>
                <span className="font-mono text-[11px] text-[var(--text-muted)] opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                  Read article
                </span>
              </div>

              <h3
                className={`mt-2 font-serif font-normal leading-[1.12] text-[var(--text-primary)] ${
                  story.colSpan === 2 ? "text-[26px] sm:text-[30px]" : "text-[22px]"
                }`}
              >
                {story.headline}
              </h3>

              <p className="mt-2 text-[13px] text-[var(--text-muted)]">
                {story.byline} · {story.dateline}
              </p>

              <p className="mt-3 text-[14px] leading-6 text-[var(--text-secondary)]">
                {story.summary}
              </p>

              <div className="mt-4 space-y-2 border-t border-[var(--hairline)] pt-3 text-[13px] leading-6 text-[var(--text-secondary)]">
                {story.paragraphs
                  .slice(0, story.colSpan === 2 ? 2 : 1)
                  .map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
              </div>
            </button>
          );
        })}
      </div>
    </article>
  );
}
