"use client";

import { memo, useEffect, useState } from "react";
import {
  BookOpen,
  Check,
  Info,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { ResilientImage } from "@/components/ResilientImage";
import type { EditionSummary } from "@/data/epaper";

interface IssueCardProps {
  edition: EditionSummary;
  rankIndex?: number;
  savedPageIdx: number;
  isInMyList: boolean;
  isLoading: boolean;
  isAdmin: boolean;
  variant?: "rail" | "grid";
  onOpenEdition: (editionId: string) => void;
  onOpenDetail: (edition: EditionSummary) => void;
  onToggleMyList: (editionId: string) => void;
  onEditEdition: (edition: EditionSummary) => void;
  onDeleteEdition: (editionId: string) => void;
}

/**
 * Netflix-style poster card for a newspaper or magazine issue with reading progress bar,
 * My List toggle, More Info trigger, and safe two-step Admin delete actions.
 */
export const IssueCard = memo(function IssueCard({
  edition,
  rankIndex,
  savedPageIdx,
  isInMyList,
  isLoading,
  isAdmin,
  variant = "rail",
  onOpenEdition,
  onOpenDetail,
  onToggleMyList,
  onEditEdition,
  onDeleteEdition,
}: IssueCardProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!confirmDelete) return;
    const timer = setTimeout(() => setConfirmDelete(false), 3200);
    return () => clearTimeout(timer);
  }, [confirmDelete]);

  const progressPct =
    savedPageIdx > 0 && edition.pageCount > 0
      ? Math.min(
          100,
          Math.max(8, Math.round(((savedPageIdx + 1) / edition.pageCount) * 100))
        )
      : 0;

  return (
    <article
      className={`group relative flex shrink-0 flex-col rounded-[12px] border border-[var(--hairline)] bg-[var(--bg-card)] p-3 shadow-[var(--shadow-card)] transition-[border-color,background-color,transform,box-shadow] duration-200 [transition-timing-function:var(--ease-craft)] hover:-translate-y-0.5 hover:border-[var(--hairline-strong)] hover:bg-[var(--bg-raised)]/65 hover:shadow-[0_14px_30px_rgba(0,0,0,0.22)] ${
        variant === "rail" ? "w-[216px] sm:w-[236px]" : "w-full"
      }`}
    >
      <div className="relative flex items-end gap-2">
        {rankIndex !== undefined && (
          <span
            aria-hidden="true"
            className="select-none font-serif text-[64px] leading-[0.82] tracking-[-0.04em] text-[var(--text-muted)]/45"
          >
            {rankIndex}
          </span>
        )}

        <button
          type="button"
          onClick={() => onOpenEdition(edition.id)}
          className="relative aspect-[3/4] w-full flex-1 overflow-hidden rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-page)] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          {edition.coverThumbnailUrl ? (
            <ResilientImage
              src={edition.coverThumbnailUrl}
              alt={`${edition.publication} front page`}
              loading="lazy"
              decoding="async"
              fallbackLabel={edition.publication}
              fallbackClassName="h-full w-full"
              className="h-full w-full object-cover object-top transition-transform duration-300 [transition-timing-function:var(--ease-craft)] group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full flex-col justify-between p-4">
              <div className="border-b border-[var(--text-primary)] pb-2">
                <div className="flex justify-between font-mono text-[10px] text-[var(--text-muted)]">
                  <span className="truncate">{edition.city}</span>
                  <span>{edition.date}</span>
                </div>
                <p className="mt-1.5 font-serif text-[20px] leading-tight text-[var(--text-primary)]">
                  {edition.publication}
                </p>
              </div>
              <div className="my-3 space-y-1.5">
                <p className="line-clamp-3 font-serif text-[15px] leading-snug text-[var(--text-primary)]">
                  {edition.coverHeadline ?? edition.name}
                </p>
                <p className="line-clamp-2 text-[11px] leading-4 text-[var(--text-secondary)]">
                  {edition.coverSummary ?? "Click to open reader"}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-1.5 border-t border-[var(--hairline)] pt-2">
                <div className="h-8 rounded-[4px] bg-[var(--bg-raised)]" />
                <div className="h-8 rounded-[4px] bg-[var(--bg-raised)]" />
              </div>
            </div>
          )}

          {progressPct > 0 && (
            <div className="absolute inset-x-0 bottom-0 h-1 bg-black/45">
              <div
                style={{ width: `${progressPct}%` }}
                className="h-full bg-[var(--accent)] transition-[width] duration-200"
              />
            </div>
          )}
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
        <span className="truncate text-[var(--accent)]">
          {edition.category}
        </span>
        <span className="shrink-0">{edition.date}</span>
      </div>

      <h3 className="mt-1 truncate font-serif text-[20px] font-normal leading-tight text-[var(--text-primary)]">
        {edition.publication}
      </h3>

      <p className="mt-0.5 truncate text-[12px] text-[var(--text-secondary)]">
        {edition.name} · {edition.pageCount}{" "}
        {edition.pageCount === 1 ? "page" : "pages"}
      </p>

      <div className="mt-3 flex items-center gap-1.5 border-t border-[var(--hairline)] pt-2.5">
        <button
          type="button"
          disabled={isLoading}
          onClick={() => onOpenEdition(edition.id)}
          className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-[6px] bg-[var(--btn-primary-bg)] px-2.5 text-[12px] font-medium text-[var(--btn-primary-text)] transition-[background-color,transform] duration-150 hover:bg-[var(--btn-primary-hover)] active:scale-[0.98] disabled:opacity-60"
        >
          <BookOpen size={13} strokeWidth={1.5} aria-hidden="true" />
          <span className="truncate">
            {isLoading
              ? "Loading"
              : savedPageIdx > 0
                ? `Resume p.${savedPageIdx + 1}`
                : "Read"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onToggleMyList(edition.id)}
          aria-pressed={isInMyList}
          aria-label={isInMyList ? "Remove from My List" : "Add to My List"}
          title={isInMyList ? "In My List" : "Add to My List"}
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border transition-[background-color,color,border-color] duration-150 ${
            isInMyList
              ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
              : "border-[var(--hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          {isInMyList ? (
            <Check size={14} strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <Plus size={14} strokeWidth={1.5} aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onOpenDetail(edition)}
          aria-label={`More info for ${edition.publication}`}
          title="Issue details & archive dates"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-[var(--hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] transition-[background-color,color] duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
        >
          <Info size={14} strokeWidth={1.5} aria-hidden="true" />
        </button>

        {isAdmin && edition.isUploaded && (
          <>
            <button
              type="button"
              onClick={() => onEditEdition(edition)}
              aria-label={`Edit ${edition.publication}`}
              title="Edit issue"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-[var(--hairline)] bg-[var(--bg-page)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <Pencil size={13} strokeWidth={1.5} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirmDelete) {
                  setConfirmDelete(false);
                  onDeleteEdition(edition.id);
                } else {
                  setConfirmDelete(true);
                }
              }}
              aria-label={
                confirmDelete
                  ? `Confirm delete ${edition.publication}`
                  : `Delete ${edition.publication}`
              }
              title={
                confirmDelete ? "Click again to confirm delete" : "Delete issue"
              }
              className={`inline-flex h-8 shrink-0 items-center justify-center rounded-[6px] border transition-[background-color,color,border-color,padding] duration-150 ${
                confirmDelete
                  ? "border-[var(--negative)] bg-[var(--negative)] px-2 font-mono text-[11px] font-medium text-white"
                  : "w-8 border-[var(--hairline)] bg-[var(--bg-page)] text-[var(--text-muted)] hover:text-[var(--negative)]"
              }`}
            >
              {confirmDelete ? (
                <span>Confirm</span>
              ) : (
                <Trash2 size={13} strokeWidth={1.5} aria-hidden="true" />
              )}
            </button>
          </>
        )}
      </div>
    </article>
  );
});
