"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, Minus, Plus } from "lucide-react";
import type { WordSelectionTarget } from "@/components/WordLookupPopover";
import {
  normalizeLookupToken,
  type NewspaperArticle,
  type NewspaperPage,
  type ReaderHighlight,
} from "@/data/epaper";

interface ArticleViewProps {
  page: NewspaperPage;
  selectedArticle: NewspaperArticle | null;
  activeLookupWord: string | null;
  highlights: ReaderHighlight[];
  onSelectArticle: (article: NewspaperArticle) => void;
  onBackToPage: () => void;
  onLookupWord: (target: WordSelectionTarget) => void;
}

function getInlineHighlightClass(color: ReaderHighlight["color"]): string {
  if (color === "amber") return "bg-amber-300/45 rounded-[2px]";
  if (color === "cobalt") return "bg-blue-400/30 rounded-[2px]";
  return "bg-emerald-400/30 rounded-[2px]";
}

/** Splits flat extracted PDF text into readable paragraphs of 3 sentences each. */
function splitIntoParagraphs(rawText: string): string[] {
  const sentences = rawText
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“])/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length <= 3) {
    return [rawText];
  }

  const paragraphs: string[] = [];
  for (let i = 0; i < sentences.length; i += 3) {
    paragraphs.push(sentences.slice(i, i + 3).join(" "));
  }
  return paragraphs;
}

/** Distraction-free Kindle-style article reading column with clickable words. */
export function ArticleView({
  page,
  selectedArticle,
  activeLookupWord,
  highlights,
  onSelectArticle,
  onBackToPage,
  onLookupWord,
}: ArticleViewProps) {
  const [fontSize, setFontSize] = useState(17);
  const articles = page.articles ?? [];
  const activeArticle = selectedArticle ?? articles[0] ?? null;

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

  function renderClickableParagraph(text: string, keyPrefix: string) {
    const tokens = text.split(/(\s+)/);
    return (
      <p
        key={keyPrefix}
        onMouseUp={(e) => {
          const sel = window.getSelection()?.toString().trim();
          if (sel && sel.length > 1) {
            onLookupWord({
              word: sel,
              context: text,
              pageId: page.id,
              x: e.clientX,
              y: e.clientY,
            });
          }
        }}
      >
        {tokens.map((token, idx) => {
          if (/^\s+$/.test(token)) {
            return <span key={`${keyPrefix}-s${idx}`}>{token}</span>;
          }
          const normalized = normalizeLookupToken(token);
          const matched = normalized
            ? highlightByWord.get(normalized)
            : undefined;
          const isPressed =
            Boolean(activeWordLower) &&
            Boolean(normalized) &&
            activeWordLower === normalized;

          return (
            <span
              key={`${keyPrefix}-w${idx}`}
              onClick={(e) => {
                const sel = window.getSelection()?.toString().trim();
                if (sel && sel.length > 1) return;
                onLookupWord({
                  word: normalized || token,
                  context: text,
                  pageId: page.id,
                  x: e.clientX,
                  y: e.clientY,
                });
              }}
              className={`cursor-pointer ${
                matched
                  ? getInlineHighlightClass(matched.color)
                  : isPressed
                    ? "rounded-[2px] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : ""
              }`}
            >
              {token}
            </span>
          );
        })}
      </p>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto bg-[var(--bg-page)] px-4 py-8 sm:px-8 sm:py-12">
      <div className="mx-auto max-w-[65ch]">
        <div className="flex items-center justify-between border-b border-[var(--hairline)] pb-4">
          <button
            type="button"
            onClick={onBackToPage}
            className="inline-flex h-9 items-center gap-2 rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-card)] px-3 text-[13px] font-medium text-[var(--text-primary)] transition-[background-color] duration-150 hover:bg-[var(--bg-raised)]"
          >
            <ArrowLeft size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>Back to page</span>
          </button>

          <div className="flex items-center gap-3">
            <span className="hidden font-mono text-[12px] text-[var(--text-muted)] sm:inline">
              Click any word to look up
            </span>
            <div className="flex items-center gap-1 rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-card)] p-1">
              <button
                type="button"
                onClick={() => setFontSize((s) => Math.max(14, s - 1))}
                aria-label="Decrease reading font size"
                className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              >
                <Minus size={14} strokeWidth={1.5} aria-hidden="true" />
              </button>
              <span className="px-2 font-mono text-[12px] tabular-nums text-[var(--text-muted)]">
                {fontSize}px
              </span>
              <button
                type="button"
                onClick={() => setFontSize((s) => Math.min(22, s + 1))}
                aria-label="Increase reading font size"
                className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              >
                <Plus size={14} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {page.kind === "uploaded" ? (
          <div className="mt-8">
            <div className="flex items-center justify-between font-mono text-[12px] text-[var(--text-muted)]">
              <span>{page.section}</span>
              <span>Page {String(page.pageNumber).padStart(2, "0")}</span>
            </div>
            <h1 className="mt-3 font-serif text-[32px] leading-[1.12] text-[var(--text-primary)]">
              Extracted page text
            </h1>
            <div
              style={{ fontSize: `${fontSize}px` }}
              className="mt-6 space-y-5 leading-[1.72] text-[var(--text-secondary)]"
            >
              {splitIntoParagraphs(page.extractedText ?? "").map((para, idx) =>
                renderClickableParagraph(para, `pdf-text-${idx}`)
              )}
            </div>
          </div>
        ) : activeArticle ? (
          <article className="mt-8">
            {articles.length > 1 && (
              <div className="mb-6 flex flex-wrap gap-2">
                {articles.map((item) => {
                  const isCurrent = item.id === activeArticle.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectArticle(item)}
                      className={`h-8 rounded-[6px] border px-3 text-[12px] font-medium transition-[background-color,color,border-color] duration-150 ${
                        isCurrent
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                          : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {item.kicker}
                    </button>
                  );
                })}
              </div>
            )}

            <span className="font-mono text-[12px] font-medium text-[var(--accent)]">
              {activeArticle.section} · {activeArticle.kicker}
            </span>

            <h1 className="mt-3 font-serif text-[36px] font-normal leading-[1.08] tracking-[-0.01em] text-[var(--text-primary)] sm:text-[42px]">
              {activeArticle.headline}
            </h1>

            <p className="mt-4 text-[14px] text-[var(--text-muted)]">
              {activeArticle.byline} · {activeArticle.dateline}
            </p>

            <p className="mt-5 border-l-2 border-[var(--accent)] pl-4 text-[16px] leading-7 text-[var(--text-primary)]">
              {activeArticle.summary}
            </p>

            <div
              style={{ fontSize: `${fontSize}px` }}
              className="mt-6 space-y-5 leading-[1.72] text-[var(--text-secondary)]"
            >
              {activeArticle.paragraphs.map((paragraph, idx) =>
                renderClickableParagraph(paragraph, `art-${idx}`)
              )}
            </div>
          </article>
        ) : null}
      </div>
    </div>
  );
}
