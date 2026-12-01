"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Info,
  Lock,
  LogOut,
  Plus,
  Search,
  Upload,
  X,
} from "lucide-react";
import { IssueCard } from "@/components/IssueCard";
import { IssueDetailModal } from "@/components/IssueDetailModal";
import { NewsstandRow } from "@/components/NewsstandRow";
import { ResilientImage } from "@/components/ResilientImage";
import {
  PUBLICATION_CATEGORIES,
  type EditionSummary,
  type PublicationCategory,
  type ServerStorageStatus,
} from "@/data/epaper";

type NavSection = "home" | "newspapers" | "magazines" | "mylist" | "archive";

interface NewsstandHomeProps {
  summaries: EditionSummary[];
  storageStatus?: ServerStorageStatus | null;
  isAdmin: boolean;
  adminUsername: string | null;
  loadingEditionId: string | null;
  readingProgress: Record<string, number>;
  myList: string[];
  onOpenEdition: (editionId: string) => void;
  onOpenUpload: () => void;
  onEditEdition: (summary: EditionSummary) => void;
  onDeleteEdition: (editionId: string) => void;
  onToggleMyList: (editionId: string) => void;
  onOpenAdminLogin: () => void;
  onAdminLogout: () => void;
}

/**
 * Netflix-inspired Newsstand Home Page with Hero Billboard, Continue Reading,
 * My List, Top Editions, Category Carousels, and an Archive Grid view.
 */
export function NewsstandHome({
  summaries,
  storageStatus,
  isAdmin,
  adminUsername,
  loadingEditionId,
  readingProgress,
  myList,
  onOpenEdition,
  onOpenUpload,
  onEditEdition,
  onDeleteEdition,
  onToggleMyList,
  onOpenAdminLogin,
  onAdminLogout,
}: NewsstandHomeProps) {
  const [activeNav, setActiveNav] = useState<NavSection>("home");
  const [selectedCategory, setSelectedCategory] = useState<
    "All" | PublicationCategory
  >("All");
  const [selectedPublication, setSelectedPublication] = useState<string>("All");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [billboardIndex, setBillboardIndex] = useState(0);
  const [billboardPaused, setBillboardPaused] = useState(false);
  const [detailEdition, setDetailEdition] = useState<EditionSummary | null>(
    null
  );

  const myListSet = useMemo(() => new Set(myList), [myList]);

  // Debounce search query to avoid re-filtering on every keystroke.
  const debounceTimer = useRef<ReturnType<typeof setTimeout>>(null);
  useEffect(() => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => setDebouncedQuery(query), 200);
    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, [query]);

  const sortedSummaries = useMemo(
    () => [...summaries].sort((a, b) => b.date.localeCompare(a.date)),
    [summaries]
  );

  const featuredUploaded = sortedSummaries.filter((s) => s.isUploaded);
  const featuredPool =
    featuredUploaded.length > 0
      ? featuredUploaded
          .concat(sortedSummaries.filter((s) => !s.isUploaded))
          .slice(0, 5)
      : sortedSummaries.slice(0, 5);

  const featuredEdition =
    featuredPool[billboardIndex % Math.max(1, featuredPool.length)] ??
    sortedSummaries[0];

  const continueReadingItems = useMemo(
    () =>
      sortedSummaries.filter((s) => (readingProgress[s.id] ?? 0) > 0),
    [sortedSummaries, readingProgress]
  );

  const myListItems = useMemo(
    () => sortedSummaries.filter((s) => myListSet.has(s.id)),
    [sortedSummaries, myListSet]
  );

  const availableDates = useMemo(() => {
    const unique = Array.from(new Set(summaries.map((e) => e.date)));
    return unique.sort((a, b) => b.localeCompare(a));
  }, [summaries]);

  const categoryShelves = useMemo(() => {
    return PUBLICATION_CATEGORIES.map((category) => ({
      category,
      items: sortedSummaries.filter((s) => s.category === category),
    })).filter((shelf) => shelf.items.length > 0);
  }, [sortedSummaries]);

  const isFiltering =
    activeNav !== "home" ||
    selectedCategory !== "All" ||
    selectedPublication !== "All" ||
    selectedDate !== "" ||
    debouncedQuery.trim() !== "";

  const publicationsInScope = useMemo(() => {
    const scoped = sortedSummaries.filter((s) => {
      if (activeNav === "newspapers" && s.category === "Magazines")
        return false;
      if (activeNav === "magazines" && s.category !== "Magazines") return false;
      if (selectedCategory !== "All" && s.category !== selectedCategory)
        return false;
      return true;
    });
    return Array.from(new Set(scoped.map((e) => e.publication)));
  }, [sortedSummaries, activeNav, selectedCategory]);

  const filteredSummaries = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    return sortedSummaries.filter((ed) => {
      if (activeNav === "newspapers" && ed.category === "Magazines") {
        return false;
      }
      if (activeNav === "magazines" && ed.category !== "Magazines") {
        return false;
      }
      if (activeNav === "mylist" && !myListSet.has(ed.id)) {
        return false;
      }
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
    });
  }, [
    sortedSummaries,
    activeNav,
    myListSet,
    selectedCategory,
    selectedPublication,
    selectedDate,
    debouncedQuery,
  ]);

  function handleNavClick(next: NavSection) {
    setActiveNav(next);
    setSelectedPublication("All");
    if (next === "home") {
      setSelectedCategory("All");
      setSelectedDate("");
      setQuery("");
    } else if (next === "magazines") {
      setSelectedCategory("Magazines");
    } else {
      setSelectedCategory("All");
    }
  }

  const featuredProgress = featuredEdition
    ? readingProgress[featuredEdition.id] ?? 0
    : 0;

  const detailIssuesForPublication = useMemo(
    () =>
      detailEdition
        ? sortedSummaries.filter(
            (s) => s.publication === detailEdition.publication
          )
        : [],
    [detailEdition, sortedSummaries]
  );

  // Gently auto-rotate featured hero issues while visible and unhovered.
  useEffect(() => {
    if (
      isFiltering ||
      detailEdition ||
      billboardPaused ||
      featuredPool.length <= 1
    ) {
      return;
    }
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const interval = setInterval(() => {
      setBillboardIndex((prev) => (prev + 1) % featuredPool.length);
    }, 8000);
    return () => clearInterval(interval);
  }, [isFiltering, detailEdition, billboardPaused, featuredPool.length]);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-page)]">
      <header className="sticky top-0 z-40 border-b border-[var(--hairline)] bg-[var(--bg-well)]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-8">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => handleNavClick("home")}
              className="flex items-center gap-2.5 text-left"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] bg-[var(--accent)] font-serif text-[20px] leading-none text-white">
                N
              </span>
              <span className="font-serif text-[24px] leading-none tracking-[-0.01em] text-[#ededed]">
                Newsstand
              </span>
            </button>

            <nav
              aria-label="Primary library navigation"
              className="hidden items-center gap-1 lg:flex"
            >
              {(
                [
                  { id: "home", label: "Home" },
                  { id: "newspapers", label: "Newspapers" },
                  { id: "magazines", label: "Magazines" },
                  { id: "mylist", label: `My List (${myList.length})` },
                  { id: "archive", label: "Archive" },
                ] as const
              ).map((tab) => {
                const active = activeNav === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleNavClick(tab.id)}
                    className={`h-9 rounded-[6px] px-3 text-[13px] transition-colors duration-150 ${
                      active
                        ? "font-medium text-white"
                        : "text-[#a1a1a6] hover:text-white"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileSearchOpen((prev) => !prev)}
              aria-expanded={mobileSearchOpen}
              aria-label="Toggle search and date filter"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-white/15 bg-[#19191b] text-[#ededed] sm:hidden"
            >
              <Search size={15} strokeWidth={1.5} aria-hidden="true" />
            </button>

            <div className="relative hidden items-center md:flex">
              <Calendar
                size={14}
                strokeWidth={1.5}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 text-[#85858b]"
              />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                aria-label="Filter by date"
                className={`h-9 rounded-[8px] border border-white/15 bg-[#19191b] pl-8 font-mono text-[12px] tabular-nums text-[#ededed] [color-scheme:dark] focus:border-[var(--accent)] focus:outline-none ${
                  selectedDate ? "pr-7" : "pr-3"
                }`}
              />
              {selectedDate && (
                <button
                  type="button"
                  onClick={() => setSelectedDate("")}
                  aria-label="Clear date filter"
                  className="absolute right-2 text-[#85858b] hover:text-white"
                >
                  <X size={13} strokeWidth={1.5} aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="relative hidden sm:block">
              <Search
                size={14}
                strokeWidth={1.5}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#85858b]"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Titles, topics, dates"
                aria-label="Search publications and topics"
                className="h-9 w-48 rounded-[8px] border border-white/15 bg-[#19191b] pl-8 pr-3 text-[13px] text-[#ededed] placeholder:text-[#85858b] focus:border-[var(--accent)] focus:outline-none lg:w-60"
              />
            </div>

            {isAdmin ? (
              <>
                <span className="hidden font-mono text-[12px] text-[#a1a1a6] xl:inline">
                  {adminUsername ?? "admin"}
                </span>
                <button
                  type="button"
                  onClick={onOpenUpload}
                  className="inline-flex h-9 items-center gap-2 rounded-[8px] bg-[var(--accent)] px-3.5 text-[13px] font-medium text-white transition-[background-color,transform] duration-150 hover:bg-[var(--accent-hover)] active:scale-[0.98]"
                >
                  <Upload size={14} strokeWidth={1.5} aria-hidden="true" />
                  <span>Admin Upload</span>
                </button>
                <button
                  type="button"
                  onClick={onAdminLogout}
                  aria-label="Sign out admin"
                  title="Sign out admin"
                  className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-white/15 bg-[#19191b] px-3 text-[13px] text-[#a1a1a6] transition-colors duration-150 hover:text-white"
                >
                  <LogOut size={14} strokeWidth={1.5} aria-hidden="true" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenAdminLogin}
                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-white/15 bg-[#19191b] px-3 text-[13px] font-medium text-[#ededed] transition-colors duration-150 hover:bg-[#232325]"
              >
                <Lock size={14} strokeWidth={1.5} aria-hidden="true" />
                <span>Admin</span>
              </button>
            )}
          </div>
        </div>

        <div className="no-scrollbar flex items-center gap-1 overflow-x-auto border-t border-white/10 px-4 py-2 lg:hidden">
          {(
            [
              { id: "home", label: "Home" },
              { id: "newspapers", label: "Newspapers" },
              { id: "magazines", label: "Magazines" },
              { id: "mylist", label: `My List (${myList.length})` },
              { id: "archive", label: "Archive" },
            ] as const
          ).map((tab) => {
            const active = activeNav === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleNavClick(tab.id)}
                className={`h-8 shrink-0 rounded-[6px] px-3 text-[12px] ${
                  active
                    ? "bg-[#232325] font-medium text-white"
                    : "text-[#a1a1a6]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {(mobileSearchOpen || query || selectedDate) && (
          <div className="flex items-center gap-2 border-t border-white/10 px-4 py-2.5 md:hidden">
            <div className="relative flex-1 sm:hidden">
              <Search
                size={14}
                strokeWidth={1.5}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#85858b]"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search titles, topics"
                aria-label="Search publications and topics"
                className="h-9 w-full rounded-[8px] border border-white/15 bg-[#19191b] pl-8 pr-3 text-[13px] text-[#ededed] placeholder:text-[#85858b] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              aria-label="Filter by date"
              className="h-9 rounded-[8px] border border-white/15 bg-[#19191b] px-2.5 font-mono text-[12px] text-[#ededed] [color-scheme:dark] focus:border-[var(--accent)] focus:outline-none"
            />
            {(selectedDate || query) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedDate("");
                  setQuery("");
                }}
                aria-label="Reset search filters"
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-[8px] border border-white/15 bg-[#19191b] px-2.5 text-[12px] text-[#a1a1a6] hover:text-white"
              >
                Clear
              </button>
            )}
          </div>
        )}
      </header>

      <main className="flex-1 pb-16">
        {isAdmin && storageStatus && !storageStatus.persistent && (
          <div className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-[12px] text-amber-200 sm:px-8">
            <div className="mx-auto flex max-w-[1440px] items-center gap-2">
              <AlertTriangle
                size={15}
                strokeWidth={1.5}
                aria-hidden="true"
                className="shrink-0 text-amber-400"
              />
              <span>
                <strong>Vercel Blob not connected:</strong> Uploads currently
                use ephemeral <code className="font-mono">/tmp</code> storage,
                which causes 404 images across serverless containers and resets
                on redeploy. Connect a Public Vercel Blob Store (
                <code className="font-mono">BLOB_READ_WRITE_TOKEN</code> or{" "}
                <code className="font-mono">BLOB_STORE_ID</code>) in Vercel →
                Storage, then redeploy.
              </span>
            </div>
          </div>
        )}
        {!isFiltering && featuredEdition && (
          <section
            onMouseEnter={() => setBillboardPaused(true)}
            onMouseLeave={() => setBillboardPaused(false)}
            onFocusCapture={() => setBillboardPaused(true)}
            onBlurCapture={() => setBillboardPaused(false)}
            className="relative overflow-hidden border-b border-[var(--hairline)] bg-[var(--bg-well)] text-[#ededed]"
          >
            {featuredEdition.coverThumbnailUrl && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-20"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={featuredEdition.coverThumbnailUrl}
                  alt=""
                  className="h-full w-full scale-110 object-cover blur-3xl"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[var(--bg-well)] via-[var(--bg-well)]/80 to-transparent" />
              </div>
            )}
            <div className="relative z-10 mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-8 px-4 py-10 sm:px-8 sm:py-14 lg:grid-cols-12 lg:gap-12">
              <div className="animate-craft-rise lg:col-span-7">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[12px] tabular-nums">
                  <span className="rounded-[4px] bg-[var(--accent)] px-2 py-0.5 font-medium text-white">
                    Featured
                  </span>
                  <span className="text-[#ededed]">
                    {featuredEdition.category}
                  </span>
                  <span className="text-[#85858b]">·</span>
                  <span className="text-[#a1a1a6]">{featuredEdition.date}</span>
                  <span className="text-[#85858b]">·</span>
                  <span className="text-[#a1a1a6]">
                    {featuredEdition.pageCount}{" "}
                    {featuredEdition.pageCount === 1 ? "page" : "pages"}
                  </span>
                </div>

                <h1 className="mt-4 font-serif text-[44px] font-normal leading-[1.03] tracking-[-0.02em] text-white sm:text-[60px]">
                  {featuredEdition.publication}
                </h1>

                <p className="mt-3 text-[16px] font-medium text-[#d4d4d8]">
                  {featuredEdition.name} · {featuredEdition.city}
                </p>

                <p className="mt-4 max-w-[38rem] text-[15px] leading-6 text-[#a1a1a6]">
                  {featuredEdition.coverHeadline ??
                    "Open the full interactive broadsheet and magazine reader with clickable dictionary lookup, highlights, and clippings"}
                  {featuredEdition.coverSummary
                    ? ` — ${featuredEdition.coverSummary}`
                    : ""}
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={loadingEditionId === featuredEdition.id}
                    onClick={() => onOpenEdition(featuredEdition.id)}
                    className="inline-flex h-11 items-center gap-2 rounded-[8px] bg-[#ededed] px-6 text-[14px] font-medium text-[#141415] transition-[background-color,transform] duration-150 hover:bg-white active:scale-[0.98] disabled:opacity-60"
                  >
                    <BookOpen size={16} strokeWidth={1.5} aria-hidden="true" />
                    <span>
                      {loadingEditionId === featuredEdition.id
                        ? "Loading..."
                        : featuredProgress > 0
                          ? `Resume page ${String(featuredProgress + 1).padStart(
                              2,
                              "0"
                            )}`
                          : "Read issue"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDetailEdition(featuredEdition)}
                    className="inline-flex h-11 items-center gap-2 rounded-[8px] border border-white/20 bg-[#232325] px-5 text-[14px] font-medium text-[#ededed] transition-[background-color] duration-150 hover:bg-[#2d2d30]"
                  >
                    <Info size={16} strokeWidth={1.5} aria-hidden="true" />
                    <span>More Info</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleMyList(featuredEdition.id)}
                    className="inline-flex h-11 items-center gap-2 rounded-[8px] border border-white/15 bg-transparent px-4 text-[14px] font-medium text-[#ededed] transition-[background-color,border-color] duration-150 hover:bg-white/10"
                  >
                    {myListSet.has(featuredEdition.id) ? (
                      <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                    ) : (
                      <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                    )}
                    <span>
                      {myListSet.has(featuredEdition.id)
                        ? "In My List"
                        : "My List"}
                    </span>
                  </button>
                </div>

                {featuredPool.length > 1 && (
                  <div className="mt-8 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setBillboardIndex(
                          (prev) =>
                            (prev - 1 + featuredPool.length) %
                            featuredPool.length
                        )
                      }
                      aria-label="Previous featured issue"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#19191b] text-[#a1a1a6] hover:text-white"
                    >
                      <ChevronLeft
                        size={15}
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                    </button>
                    <div className="flex items-center gap-1.5">
                      {featuredPool.map((item, idx) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setBillboardIndex(idx)}
                          aria-label={`Show ${item.publication}`}
                          className={`h-1.5 rounded-full transition-[width,background-color] duration-150 ${
                            idx === billboardIndex % featuredPool.length
                              ? "w-6 bg-[var(--accent)]"
                              : "w-2 bg-white/25 hover:bg-white/45"
                          }`}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setBillboardIndex(
                          (prev) => (prev + 1) % featuredPool.length
                        )
                      }
                      aria-label="Next featured issue"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#19191b] text-[#a1a1a6] hover:text-white"
                    >
                      <ChevronRight
                        size={15}
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                )}
              </div>

              <div className="animate-craft-rise flex justify-center lg:col-span-5 lg:justify-end">
                <button
                  type="button"
                  onClick={() => onOpenEdition(featuredEdition.id)}
                  className="group relative aspect-[3/4] w-[260px] overflow-hidden rounded-[12px] border border-white/15 bg-[#19191b] text-left shadow-[0_24px_48px_rgba(0,0,0,0.55)] transition-transform duration-300 [transition-timing-function:var(--ease-craft)] hover:scale-[1.02] sm:w-[300px]"
                >
                  {featuredEdition.coverThumbnailUrl ? (
                    <ResilientImage
                      src={featuredEdition.coverThumbnailUrl}
                      alt={`${featuredEdition.publication} cover`}
                      loading="eager"
                      decoding="async"
                      fallbackLabel={featuredEdition.publication}
                      fallbackClassName="h-full w-full"
                      className="h-full w-full object-cover object-top"
                    />
                  ) : (
                    <div className="flex h-full flex-col justify-between bg-[#fdfbf7] p-6 text-[#171717]">
                      <div className="border-b-2 border-[#171717] pb-3">
                        <div className="flex justify-between font-mono text-[10px] text-[#737373]">
                          <span>{featuredEdition.city}</span>
                          <span>{featuredEdition.date}</span>
                        </div>
                        <p className="mt-2 text-center font-serif text-[26px] leading-none">
                          {featuredEdition.publication}
                        </p>
                      </div>
                      <div className="my-4 space-y-2">
                        <p className="font-serif text-[19px] leading-snug">
                          {featuredEdition.coverHeadline ?? featuredEdition.name}
                        </p>
                        <p className="line-clamp-4 text-[12px] leading-5 text-[#525252]">
                          {featuredEdition.coverSummary ??
                            "Click to open full broadsheet reader"}
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-2 border-t border-black/10 pt-3">
                        <div className="h-12 rounded-[4px] bg-[#efe9df]" />
                        <div className="h-12 rounded-[4px] bg-[#efe9df]" />
                      </div>
                    </div>
                  )}
                </button>
              </div>
            </div>
          </section>
        )}

        {!isFiltering ? (
          <div className="mt-6 space-y-4">
            <NewsstandRow
              title="Continue Reading"
              subtitle="Pick up where you left off"
              items={continueReadingItems}
              readingProgress={readingProgress}
              myListSet={myListSet}
              loadingEditionId={loadingEditionId}
              isAdmin={isAdmin}
              onOpenEdition={onOpenEdition}
              onOpenDetail={setDetailEdition}
              onToggleMyList={onToggleMyList}
              onEditEdition={onEditEdition}
              onDeleteEdition={onDeleteEdition}
            />

            <NewsstandRow
              title="My List"
              subtitle="Pinned newspapers & magazines"
              items={myListItems}
              readingProgress={readingProgress}
              myListSet={myListSet}
              loadingEditionId={loadingEditionId}
              isAdmin={isAdmin}
              onExploreAll={() => handleNavClick("mylist")}
              onOpenEdition={onOpenEdition}
              onOpenDetail={setDetailEdition}
              onToggleMyList={onToggleMyList}
              onEditEdition={onEditEdition}
              onDeleteEdition={onDeleteEdition}
            />

            <NewsstandRow
              title="Top Editions Today"
              subtitle="Latest uploads & daily issues"
              items={sortedSummaries.slice(0, 8)}
              showRanks
              readingProgress={readingProgress}
              myListSet={myListSet}
              loadingEditionId={loadingEditionId}
              isAdmin={isAdmin}
              onExploreAll={() => handleNavClick("archive")}
              onOpenEdition={onOpenEdition}
              onOpenDetail={setDetailEdition}
              onToggleMyList={onToggleMyList}
              onEditEdition={onEditEdition}
              onDeleteEdition={onDeleteEdition}
            />

            {categoryShelves.map((shelf, idx) => (
              <NewsstandRow
                key={shelf.category}
                title={shelf.category}
                items={shelf.items}
                deferUntilVisible={idx >= 2}
                readingProgress={readingProgress}
                myListSet={myListSet}
                loadingEditionId={loadingEditionId}
                isAdmin={isAdmin}
                onExploreAll={() => {
                  setActiveNav("archive");
                  setSelectedCategory(shelf.category);
                }}
                onOpenEdition={onOpenEdition}
                onOpenDetail={setDetailEdition}
                onToggleMyList={onToggleMyList}
                onEditEdition={onEditEdition}
                onDeleteEdition={onDeleteEdition}
              />
            ))}
          </div>
        ) : (
          <div className="mx-auto max-w-[1440px] px-4 pt-8 sm:px-8">
            <div className="flex flex-col gap-4 border-b border-[var(--hairline)] pb-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <h1 className="font-serif text-[36px] font-normal leading-[1.08] text-[var(--text-primary)]">
                    {activeNav === "mylist"
                      ? "My List"
                      : activeNav === "magazines"
                        ? "Magazines"
                        : activeNav === "newspapers"
                          ? "Newspapers"
                          : selectedCategory !== "All"
                            ? selectedCategory
                            : "Full Archive"}
                  </h1>
                  <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
                    {filteredSummaries.length}{" "}
                    {filteredSummaries.length === 1 ? "issue" : "issues"}
                    {selectedDate ? ` on ${selectedDate}` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedDate("")}
                    className={`h-8 rounded-[6px] border px-3 font-mono text-[12px] ${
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
                      className={`h-8 rounded-[6px] border px-3 font-mono text-[12px] tabular-nums ${
                        selectedDate === dateStr
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--accent)]"
                          : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {dateStr}
                    </button>
                  ))}
                  {(selectedDate ||
                    query ||
                    selectedCategory !== "All" ||
                    selectedPublication !== "All") && (
                    <button
                      type="button"
                      onClick={() => handleNavClick("home")}
                      className="h-8 rounded-[6px] border border-[var(--hairline)] bg-[var(--bg-page)] px-3 text-[12px] text-[var(--text-secondary)] hover:text-[var(--accent)]"
                    >
                      Clear all
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(["All", ...PUBLICATION_CATEGORIES] as const).map((cat) => {
                  const isCatSelected = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat);
                        setSelectedPublication("All");
                      }}
                      className={`h-8 rounded-[6px] border px-3 text-[12px] ${
                        isCatSelected
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--accent)]"
                          : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {cat === "All" ? "All categories" : cat}
                    </button>
                  );
                })}
              </div>

              {publicationsInScope.length > 1 && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedPublication("All")}
                    className={`h-8 rounded-[6px] border px-3 text-[12px] ${
                      selectedPublication === "All"
                        ? "border-[var(--hairline-strong)] bg-[var(--bg-raised)] font-medium text-[var(--text-primary)]"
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
                      className={`h-8 rounded-[6px] border px-3 text-[12px] ${
                        selectedPublication === pub
                          ? "border-[var(--hairline-strong)] bg-[var(--bg-raised)] font-medium text-[var(--text-primary)]"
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
              <div className="mt-10 rounded-[16px] border border-[var(--hairline)] bg-[var(--bg-card)] p-10 text-center">
                <p className="text-[16px] font-medium text-[var(--text-primary)]">
                  {activeNav === "mylist"
                    ? "Your list is empty"
                    : "No issues match your filters"}
                </p>
                <p className="mt-2 text-[14px] text-[var(--text-secondary)]">
                  {activeNav === "mylist"
                    ? "Click the + button on any newspaper or magazine to save it here"
                    : "Try clearing the date filter or switching categories"}
                </p>
                <button
                  type="button"
                  onClick={() => handleNavClick("home")}
                  className="mt-6 inline-flex h-10 items-center rounded-[8px] bg-[var(--btn-primary-bg)] px-5 text-[13px] font-medium text-[var(--btn-primary-text)] hover:bg-[var(--btn-primary-hover)]"
                >
                  Back to Home
                </button>
              </div>
            ) : (
              <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {filteredSummaries.map((edition) => (
                  <IssueCard
                    key={edition.id}
                    edition={edition}
                    savedPageIdx={readingProgress[edition.id] ?? 0}
                    isInMyList={myListSet.has(edition.id)}
                    isLoading={loadingEditionId === edition.id}
                    isAdmin={isAdmin}
                    variant="grid"
                    onOpenEdition={onOpenEdition}
                    onOpenDetail={setDetailEdition}
                    onToggleMyList={onToggleMyList}
                    onEditEdition={onEditEdition}
                    onDeleteEdition={onDeleteEdition}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      <IssueDetailModal
        key={detailEdition?.id ?? "none"}
        edition={detailEdition}
        allIssuesForPublication={detailIssuesForPublication}
        readingProgress={readingProgress}
        isInMyList={detailEdition ? myListSet.has(detailEdition.id) : false}
        isAdmin={isAdmin}
        onClose={() => setDetailEdition(null)}
        onOpenEdition={onOpenEdition}
        onToggleMyList={onToggleMyList}
        onEditEdition={onEditEdition}
        onDeleteEdition={onDeleteEdition}
      />
    </div>
  );
}
