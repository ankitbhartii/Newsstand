"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Calendar,
  Lock,
  LogOut,
  Pencil,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import {
  PUBLICATION_CATEGORIES,
  type PublicationCategory,
} from "@/data/epaper";
import type { EditionSummary } from "@/lib/serverEditionStore";

interface NewsstandHomeProps {
  summaries: EditionSummary[];
  isAdmin: boolean;
  adminUsername: string | null;
  loadingEditionId: string | null;
  readingProgress: Record<string, number>;
  onOpenEdition: (editionId: string) => void;
  onOpenUpload: () => void;
  onEditEdition: (summary: EditionSummary) => void;
  onDeleteEdition: (editionId: string) => void;
  onOpenAdminLogin: () => void;
  onAdminLogout: () => void;
}

/** Newsstand home page with category, publication, date-wise, and full-text filtering. */
export function NewsstandHome({
  summaries,
  isAdmin,
  adminUsername,
  loadingEditionId,
  readingProgress,
  onOpenEdition,
  onOpenUpload,
  onEditEdition,
  onDeleteEdition,
  onOpenAdminLogin,
  onAdminLogout,
}: NewsstandHomeProps) {
  const [selectedCategory, setSelectedCategory] = useState<
    "All" | PublicationCategory
  >("All");
  const [selectedPublication, setSelectedPublication] = useState<string>("All");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [query, setQuery] = useState("");

  const availableDates = useMemo(() => {
    const unique = Array.from(new Set(summaries.map((e) => e.date)));
    return unique.sort((a, b) => b.localeCompare(a));
  }, [summaries]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    counts.set("All", summaries.length);
    for (const cat of PUBLICATION_CATEGORIES) {
      counts.set(cat, 0);
    }
    for (const ed of summaries) {
      counts.set(ed.category, (counts.get(ed.category) ?? 0) + 1);
    }
    return counts;
  }, [summaries]);

  const publicationsInScope = useMemo(() => {
    const scoped =
      selectedCategory === "All"
        ? summaries
        : summaries.filter((e) => e.category === selectedCategory);
    return Array.from(new Set(scoped.map((e) => e.publication)));
  }, [summaries, selectedCategory]);

  const datesByPublication = useMemo(() => {
    const map = new Map<string, EditionSummary[]>();
    for (const ed of summaries) {
      const list = map.get(ed.publication) ?? [];
      list.push(ed);
      map.set(ed.publication, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => b.date.localeCompare(a.date));
    }
    return map;
  }, [summaries]);

  const filteredSummaries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return summaries
      .filter((ed) => {
        if (selectedCategory !== "All" && ed.category !== selectedCategory) {
          return false;
        }
        if (
          selectedPublication !== "All" &&
          ed.publication !== selectedPublication
        ) {
          return false;
        }
        if (selectedDate && ed.date !== selectedDate) {
          return false;
        }
        if (!q) return true;
        return (
          ed.publication.toLowerCase().includes(q) ||
          ed.name.toLowerCase().includes(q) ||
          ed.category.toLowerCase().includes(q) ||
          ed.city.toLowerCase().includes(q) ||
          ed.date.includes(q) ||
          ed.searchText.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [summaries, query, selectedCategory, selectedDate, selectedPublication]);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-page)]">
      <header className="sticky top-0 z-40 border-b border-[var(--hairline)] bg-[var(--bg-card)]">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
              className="shrink-0 text-[var(--text-primary)]"
            >
              <path
                d="M2.5 13.5V2.5H13.5M6.5 13.5V6.5H13.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="square"
              />
            </svg>
            <span className="font-serif text-[22px] leading-none text-[var(--text-primary)]">
              Newsstand
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative hidden items-center md:flex">
              <Calendar
                size={14}
                strokeWidth={1.5}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 text-[var(--text-muted)]"
              />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                aria-label="Filter issues by date"
                className="h-9 rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-page)] pl-8 pr-3 font-mono text-[12px] tabular-nums text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div className="relative hidden sm:block">
              <Search
                size={14}
                strokeWidth={1.5}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search titles or topics"
                aria-label="Search publications and topics"
                className="h-9 w-52 rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-page)] pl-8 pr-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            {isAdmin ? (
              <>
                <span className="hidden font-mono text-[12px] text-[var(--text-muted)] md:inline">
                  Admin: {adminUsername ?? "admin"}
                </span>
                <button
                  type="button"
                  onClick={onOpenUpload}
                  className="inline-flex h-9 items-center gap-2 rounded-[8px] bg-[var(--accent)] px-4 text-[13px] font-medium text-[var(--accent-text)] transition-[background-color,transform] duration-150 [transition-timing-function:var(--ease-craft)] hover:bg-[var(--accent-hover)] active:scale-[0.98]"
                >
                  <Upload size={15} strokeWidth={1.5} aria-hidden="true" />
                  <span>Admin Upload</span>
                </button>
                <button
                  type="button"
                  onClick={onAdminLogout}
                  aria-label="Sign out admin"
                  title="Sign out admin"
                  className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-page)] px-3 text-[13px] text-[var(--text-secondary)] transition-[color,background-color] duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                >
                  <LogOut size={14} strokeWidth={1.5} aria-hidden="true" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenAdminLogin}
                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-page)] px-3 text-[13px] font-medium text-[var(--text-secondary)] transition-[color,background-color] duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              >
                <Lock size={14} strokeWidth={1.5} aria-hidden="true" />
                <span>Admin</span>
              </button>
            )}
          </div>
        </div>

        <div className="border-t border-[var(--hairline)] bg-[var(--bg-page)]">
          <div className="mx-auto flex h-11 max-w-6xl items-center gap-1 overflow-x-auto px-4 sm:px-6">
            {(["All", ...PUBLICATION_CATEGORIES] as const).map((cat) => {
              const isSelected = selectedCategory === cat;
              const count = categoryCounts.get(cat) ?? 0;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    setSelectedPublication("All");
                  }}
                  className={`inline-flex h-8 shrink-0 items-center gap-2 rounded-[6px] px-3 text-[13px] transition-[background-color,color] duration-150 ${
                    isSelected
                      ? "bg-[var(--bg-card)] font-medium text-[var(--accent)] shadow-[var(--shadow-card)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span>{cat === "All" ? "All Publications" : cat}</span>
                  <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                    {String(count).padStart(2, "0")}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <div className="flex flex-col justify-between gap-4 border-b border-[var(--hairline)] pb-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h1 className="font-serif text-[36px] font-normal leading-[1.08] tracking-[-0.01em] text-[var(--text-primary)] sm:text-[44px]">
                {selectedCategory === "All"
                  ? "Publications Archive"
                  : selectedCategory}
              </h1>
              <p className="mt-2 text-[14px] text-[var(--text-secondary)]">
                Browse newspapers by category, publication title, issue date, or
                topic
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedDate("")}
                className={`h-8 rounded-[6px] border px-3 font-mono text-[12px] transition-[background-color,color,border-color] duration-150 ${
                  selectedDate === ""
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--accent)]"
                    : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                All dates
              </button>
              {availableDates.slice(0, 5).map((dateStr) => (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => setSelectedDate(dateStr)}
                  className={`h-8 rounded-[6px] border px-3 font-mono text-[12px] tabular-nums transition-[background-color,color,border-color] duration-150 ${
                    selectedDate === dateStr
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--accent)]"
                      : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {dateStr}
                </button>
              ))}
            </div>
          </div>

          {publicationsInScope.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedPublication("All")}
                className={`h-8 rounded-[6px] border px-3 text-[12px] transition-[background-color,color,border-color] duration-150 ${
                  selectedPublication === "All"
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--accent)]"
                    : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                All titles
              </button>
              {publicationsInScope.map((pub) => (
                <button
                  key={pub}
                  type="button"
                  onClick={() => setSelectedPublication(pub)}
                  className={`h-8 rounded-[6px] border px-3 text-[12px] transition-[background-color,color,border-color] duration-150 ${
                    selectedPublication === pub
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--accent)]"
                      : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {pub}
                </button>
              ))}
            </div>
          )}
        </div>

        {filteredSummaries.length === 0 ? (
          <div className="mt-12 rounded-[16px] border border-[var(--hairline)] bg-[var(--bg-card)] p-10 text-center">
            <p className="text-[16px] font-medium text-[var(--text-primary)]">
              No issues match the selected filters
            </p>
            <p className="mt-2 text-[14px] text-[var(--text-secondary)]">
              {selectedDate
                ? `No newspaper archived for ${selectedDate}`
                : "Try another category or search term"}
            </p>
            <div className="mt-6 flex justify-center gap-3">
              {selectedDate && (
                <button
                  type="button"
                  onClick={() => setSelectedDate("")}
                  className="inline-flex h-10 items-center rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-page)] px-4 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
                >
                  Show all dates
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={onOpenUpload}
                  className="inline-flex h-10 items-center gap-2 rounded-[8px] bg-[var(--accent)] px-4 text-[13px] font-medium text-[var(--accent-text)] hover:bg-[var(--accent-hover)]"
                >
                  <Upload size={15} strokeWidth={1.5} aria-hidden="true" />
                  <span>Publish issue</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredSummaries.map((edition) => {
              const siblingDates =
                datesByPublication.get(edition.publication) ?? [];
              const isLoading = loadingEditionId === edition.id;
              const savedPageIdx = readingProgress[edition.id] ?? 0;

              return (
                <article
                  key={edition.id}
                  className="group flex flex-col rounded-[16px] border border-[var(--hairline)] bg-[var(--bg-card)] p-4 shadow-[var(--shadow-card)] transition-[border-color] duration-150 hover:border-[var(--hairline-strong)]"
                >
                  <button
                    type="button"
                    onClick={() => onOpenEdition(edition.id)}
                    className="relative aspect-[3/4] w-full overflow-hidden rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-page)] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                  >
                    {edition.coverThumbnailUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={edition.coverThumbnailUrl}
                        alt={`${edition.publication} front page`}
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col justify-between p-5">
                        <div className="border-b-2 border-[var(--text-primary)] pb-3">
                          <div className="flex justify-between font-mono text-[10px] text-[var(--text-muted)]">
                            <span>{edition.city}</span>
                            <span>{edition.date}</span>
                          </div>
                          <p className="mt-2 text-center font-serif text-[24px] leading-none text-[var(--text-primary)]">
                            {edition.publication}
                          </p>
                        </div>
                        <div className="my-4 space-y-2">
                          <p className="font-serif text-[18px] leading-snug text-[var(--text-primary)]">
                            {edition.coverHeadline ?? edition.name}
                          </p>
                          <p className="line-clamp-3 text-[12px] leading-5 text-[var(--text-secondary)]">
                            {edition.coverSummary ??
                              "Click to open full broadsheet reader"}
                          </p>
                        </div>
                        <div className="grid grid-cols-2 gap-2 border-t border-[var(--hairline)] pt-3">
                          <div className="h-12 rounded-[4px] bg-[var(--bg-raised)]" />
                          <div className="h-12 rounded-[4px] bg-[var(--bg-raised)]" />
                        </div>
                      </div>
                    )}
                  </button>

                  <div className="mt-4 flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                    <span className="text-[var(--accent)]">
                      {edition.category}
                    </span>
                    <span>{edition.date}</span>
                  </div>

                  <h2 className="mt-1 font-serif text-[24px] font-normal leading-tight text-[var(--text-primary)]">
                    {edition.publication}
                  </h2>

                  <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                    {edition.name} · {edition.pageCount}{" "}
                    {edition.pageCount === 1 ? "page" : "pages"}
                  </p>

                  {siblingDates.length > 1 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {siblingDates.slice(0, 4).map((sibling) => {
                        const isSame = sibling.id === edition.id;
                        return (
                          <button
                            key={sibling.id}
                            type="button"
                            onClick={() => onOpenEdition(sibling.id)}
                            className={`h-6 rounded-[4px] border px-2 font-mono text-[11px] tabular-nums transition-[background-color,color] duration-150 ${
                              isSame
                                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                                : "border-[var(--hairline)] bg-[var(--bg-page)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                            }`}
                          >
                            {sibling.date}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--hairline)] pt-3">
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => onOpenEdition(edition.id)}
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[8px] bg-[var(--btn-primary-bg)] px-3 text-[13px] font-medium text-[var(--btn-primary-text)] transition-[background-color] duration-150 hover:bg-[var(--btn-primary-hover)] disabled:opacity-60"
                    >
                      <span>
                        {isLoading
                          ? "Loading..."
                          : savedPageIdx > 0
                            ? `Resume p.${String(savedPageIdx + 1).padStart(
                                2,
                                "0"
                              )}`
                            : "Read issue"}
                      </span>
                      <ArrowUpRight
                        size={14}
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                    </button>

                    {isAdmin && edition.isUploaded && (
                      <>
                        <button
                          type="button"
                          onClick={() => onEditEdition(edition)}
                          aria-label={`Edit ${edition.publication}`}
                          title="Edit issue details"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-page)] text-[var(--text-muted)] transition-[color,background-color] duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                        >
                          <Pencil
                            size={15}
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEdition(edition.id)}
                          aria-label={`Delete ${edition.publication}`}
                          title="Remove uploaded issue"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-page)] text-[var(--text-muted)] transition-[color,background-color] duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--negative)]"
                        >
                          <Trash2
                            size={15}
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
