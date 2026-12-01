"use client";

import { useEffect, useState } from "react";
import { BookOpen, Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { ResilientImage } from "@/components/ResilientImage";
import type { EditionSummary } from "@/data/epaper";
import { useModalBehavior } from "@/lib/useModalBehavior";

interface IssueDetailModalProps {
  edition: EditionSummary | null;
  allIssuesForPublication: EditionSummary[];
  readingProgress: Record<string, number>;
  isInMyList: boolean;
  isAdmin: boolean;
  onClose: () => void;
  onOpenEdition: (editionId: string) => void;
  onToggleMyList: (editionId: string) => void;
  onEditEdition: (summary: EditionSummary) => void;
  onDeleteEdition: (editionId: string) => void;
}

const INITIAL_ARCHIVE_LIMIT = 15;

/**
 * Netflix-style "More Info" detail modal displaying cover preview, reading progress,
 * My List toggle, safe admin controls, and a paginated archive list per publication.
 */
export function IssueDetailModal({
  edition,
  allIssuesForPublication,
  readingProgress,
  isInMyList,
  isAdmin,
  onClose,
  onOpenEdition,
  onToggleMyList,
  onEditEdition,
  onDeleteEdition,
}: IssueDetailModalProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showAllDates, setShowAllDates] = useState(false);

  useModalBehavior(Boolean(edition), onClose);

  useEffect(() => {
    if (!confirmDelete) return;
    const timer = setTimeout(() => setConfirmDelete(false), 3200);
    return () => clearTimeout(timer);
  }, [confirmDelete]);

  if (!edition) {
    return null;
  }

  const savedPageIdx = readingProgress[edition.id] ?? 0;
  const sortedIssues = [...allIssuesForPublication].sort((a, b) =>
    b.date.localeCompare(a.date)
  );
  const visibleIssues = showAllDates
    ? sortedIssues
    : sortedIssues.slice(0, INITIAL_ARCHIVE_LIMIT);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="issue-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="animate-fade-in fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
    >
      <div className="animate-scale-up relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-[16px] border border-[var(--hairline-strong)] bg-[var(--bg-card)] shadow-[0_24px_64px_rgba(0,0,0,0.5)]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close issue details"
          className="absolute right-4 top-4 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--bg-page)]/90 text-[var(--text-primary)] transition-[background-color] duration-150 hover:bg-[var(--bg-raised)]"
        >
          <X size={18} strokeWidth={1.5} aria-hidden="true" />
        </button>

        <div className="grid grid-cols-1 gap-6 border-b border-[var(--hairline)] p-6 sm:grid-cols-12 sm:p-8">
          <div className="sm:col-span-4">
            <div className="aspect-[3/4] w-full overflow-hidden rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-page)] shadow-[var(--shadow-card)]">
              {edition.coverThumbnailUrl ? (
                <ResilientImage
                  src={edition.coverThumbnailUrl}
                  alt={`${edition.publication} cover`}
                  loading="lazy"
                  decoding="async"
                  fallbackLabel={edition.publication}
                  fallbackClassName="h-full w-full"
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="flex h-full flex-col justify-between p-4">
                  <div className="border-b border-[var(--text-primary)] pb-2">
                    <p className="font-mono text-[10px] text-[var(--text-muted)]">
                      {edition.date}
                    </p>
                    <p className="mt-1 font-serif text-[20px] leading-tight text-[var(--text-primary)]">
                      {edition.publication}
                    </p>
                  </div>
                  <p className="font-serif text-[15px] leading-snug text-[var(--text-secondary)]">
                    {edition.coverHeadline ?? edition.name}
                  </p>
                  <div className="h-12 rounded-[4px] bg-[var(--bg-raised)]" />
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col justify-between sm:col-span-8">
            <div>
              <div className="flex flex-wrap items-center gap-2 font-mono text-[12px] tabular-nums">
                <span className="font-medium text-[var(--accent)]">
                  {edition.category}
                </span>
                <span className="text-[var(--text-muted)]">·</span>
                <span className="text-[var(--text-secondary)]">
                  {edition.date}
                </span>
                <span className="text-[var(--text-muted)]">·</span>
                <span className="text-[var(--text-muted)]">
                  {edition.pageCount}{" "}
                  {edition.pageCount === 1 ? "page" : "pages"}
                </span>
              </div>

              <h2
                id="issue-detail-title"
                className="mt-2 font-serif text-[36px] font-normal leading-[1.06] text-[var(--text-primary)]"
              >
                {edition.publication}
              </h2>

              <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
                {edition.name} · {edition.city}
              </p>

              {edition.coverHeadline && (
                <div className="mt-5 rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-page)] p-4">
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    Lead story
                  </span>
                  <p className="mt-1 font-serif text-[19px] leading-snug text-[var(--text-primary)]">
                    {edition.coverHeadline}
                  </p>
                  {edition.coverSummary && (
                    <p className="mt-2 text-[13px] leading-5 text-[var(--text-secondary)]">
                      {edition.coverSummary}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenEdition(edition.id);
                }}
                className="inline-flex h-11 items-center gap-2 rounded-[8px] bg-[var(--btn-primary-bg)] px-6 text-[14px] font-medium text-[var(--btn-primary-text)] transition-[background-color,transform] duration-150 hover:bg-[var(--btn-primary-hover)] active:scale-[0.98]"
              >
                <BookOpen size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>
                  {savedPageIdx > 0
                    ? `Resume page ${String(savedPageIdx + 1).padStart(2, "0")}`
                    : "Read issue"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onToggleMyList(edition.id)}
                className="inline-flex h-11 items-center gap-2 rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--bg-raised)] px-4 text-[14px] font-medium text-[var(--text-primary)] transition-[background-color] duration-150 hover:bg-[var(--bg-page)]"
              >
                {isInMyList ? (
                  <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                )}
                <span>{isInMyList ? "In My List" : "My List"}</span>
              </button>

              {isAdmin && edition.isUploaded && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onEditEdition(edition);
                    }}
                    className="inline-flex h-11 items-center gap-2 rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-page)] px-4 text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <Pencil size={15} strokeWidth={1.5} aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirmDelete) {
                        setConfirmDelete(false);
                        onClose();
                        onDeleteEdition(edition.id);
                      } else {
                        setConfirmDelete(true);
                      }
                    }}
                    className={`inline-flex h-11 items-center gap-2 rounded-[8px] border px-4 text-[13px] font-medium transition-[background-color,color,border-color] duration-150 ${
                      confirmDelete
                        ? "border-[var(--negative)] bg-[var(--negative)] text-white"
                        : "border-[var(--hairline)] bg-[var(--bg-page)] text-[var(--negative)] hover:bg-[var(--bg-raised)]"
                    }`}
                  >
                    <Trash2 size={15} strokeWidth={1.5} aria-hidden="true" />
                    <span>{confirmDelete ? "Confirm delete" : "Delete"}</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <div className="flex items-center justify-between">
            <h3 className="text-[16px] font-medium text-[var(--text-primary)]">
              Archive issues ({sortedIssues.length})
            </h3>
            <span className="font-mono text-[12px] text-[var(--text-muted)]">
              {edition.publication}
            </span>
          </div>

          <div className="mt-4 divide-y divide-[var(--hairline)] rounded-[12px] border border-[var(--hairline)] bg-[var(--bg-page)]">
            {visibleIssues.map((issue, idx) => {
              const isCurrent = issue.id === edition.id;
              const prog = readingProgress[issue.id] ?? 0;
              return (
                <div
                  key={issue.id}
                  className="flex flex-wrap items-center justify-between gap-4 p-4"
                >
                  <div className="flex items-center gap-4">
                    <span className="w-6 font-mono text-[13px] tabular-nums text-[var(--text-muted)]">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[13px] font-medium tabular-nums text-[var(--text-primary)]">
                          {issue.date}
                        </span>
                        {isCurrent && (
                          <span className="rounded-[4px] bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[11px] text-[var(--accent)]">
                            Selected
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
                        {issue.name} · {issue.pageCount}{" "}
                        {issue.pageCount === 1 ? "page" : "pages"}
                        {prog > 0 ? ` · Page ${prog + 1} read` : ""}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenEdition(issue.id);
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-[var(--btn-primary-bg)] px-4 text-[13px] font-medium text-[var(--btn-primary-text)] transition-[background-color] duration-150 hover:bg-[var(--btn-primary-hover)]"
                  >
                    <BookOpen size={14} strokeWidth={1.5} aria-hidden="true" />
                    <span>{prog > 0 ? `Resume p.${prog + 1}` : "Read"}</span>
                  </button>
                </div>
              );
            })}
          </div>

          {!showAllDates && sortedIssues.length > INITIAL_ARCHIVE_LIMIT && (
            <button
              type="button"
              onClick={() => setShowAllDates(true)}
              className="mt-4 w-full rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-page)] py-2.5 text-[13px] font-medium text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
            >
              Show all {sortedIssues.length} archived dates
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
