"use client";

import { useEffect, useRef } from "react";
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Download,
  FileText,
  Highlighter,
  Maximize2,
  Minimize2,
  Newspaper,
  PanelLeft,
  RotateCcw,
  Scissors,
  Search,
  Upload,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { NewspaperEdition } from "@/data/epaper";

export type ViewMode = "page" | "adobe" | "article";

interface ReaderToolbarProps {
  editions: NewspaperEdition[];
  activeEdition: NewspaperEdition;
  selectedDate: string;
  currentPageIndex: number;
  totalPages: number;
  sections: string[];
  activeSection: string;
  zoom: number;
  maxZoom?: number;
  viewMode: ViewMode;
  hasPdfUrl?: boolean;
  spreadMode: boolean;
  sidebarOpen: boolean;
  searchOpen: boolean;
  highlightsOpen: boolean;
  highlightCount: number;
  clipMode: boolean;
  isBookmarked: boolean;
  isFullscreen: boolean;
  isAdmin: boolean;
  onSelectEdition: (editionId: string) => void;
  onChangeDate: (date: string) => void;
  onPrevPage: () => void;
  onNextPage: () => void;
  onSelectPage: (pageIndex: number) => void;
  onSelectSection: (section: string) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetView: () => void;
  onChangeViewMode: (mode: ViewMode) => void;
  onToggleSpread: () => void;
  onToggleSidebar: () => void;
  onToggleSearch: () => void;
  onToggleHighlights: () => void;
  onToggleClipMode: () => void;
  onToggleBookmark: () => void;
  onOpenUpload: () => void;
  onDownloadPage: () => void;
  onToggleFullscreen: () => void;
  onBackToHome: () => void;
}

/** Two-tier ePaper reader header: primary controls bar and scrollable section tabs. */
export function ReaderToolbar({
  editions,
  activeEdition,
  selectedDate,
  currentPageIndex,
  totalPages,
  sections,
  activeSection,
  zoom,
  maxZoom = 225,
  viewMode,
  hasPdfUrl = false,
  spreadMode,
  sidebarOpen,
  searchOpen,
  highlightsOpen,
  highlightCount,
  clipMode,
  isBookmarked,
  isFullscreen,
  isAdmin,
  onSelectEdition,
  onChangeDate,
  onPrevPage,
  onNextPage,
  onSelectPage,
  onSelectSection,
  onZoomIn,
  onZoomOut,
  onResetView,
  onChangeViewMode,
  onToggleSpread,
  onToggleSidebar,
  onToggleSearch,
  onToggleHighlights,
  onToggleClipMode,
  onToggleBookmark,
  onOpenUpload,
  onDownloadPage,
  onToggleFullscreen,
  onBackToHome,
}: ReaderToolbarProps) {
  const activeSectionRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    activeSectionRef.current?.scrollIntoView({
      inline: "nearest",
      block: "nearest",
      behavior: "smooth",
    });
  }, [activeSection]);

  return (
    <header className="shrink-0 border-b border-[var(--hairline)] bg-[var(--bg-card)]">
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBackToHome}
            aria-label="Back to Newsstand"
            title="Back to Newsstand"
            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-page)] px-3 text-[13px] font-medium text-[var(--text-primary)] transition-[background-color] duration-150 hover:bg-[var(--bg-raised)]"
          >
            <ArrowLeft size={15} strokeWidth={1.5} aria-hidden="true" />
            <span className="hidden sm:inline">Newsstand</span>
          </button>

          <button
            type="button"
            onClick={onToggleSidebar}
            aria-pressed={sidebarOpen}
            aria-label="Toggle page thumbnails"
            title="Toggle page thumbnails"
            className={`inline-flex h-9 w-9 items-center justify-center rounded-[8px] border transition-[background-color,color,border-color] duration-150 [transition-timing-function:var(--ease-craft)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)] ${
              sidebarOpen
                ? "border-[var(--hairline-strong)] bg-[var(--bg-raised)] text-[var(--text-primary)]"
                : "border-[var(--hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <PanelLeft size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>

          <div className="mr-2 hidden items-center gap-2 sm:flex">
            <span className="font-serif text-[20px] leading-none text-[var(--text-primary)]">
              {activeEdition.publication}
            </span>
          </div>

          <label className="sr-only" htmlFor="edition-select">
            Edition
          </label>
          <select
            id="edition-select"
            value={activeEdition.id}
            onChange={(e) => onSelectEdition(e.target.value)}
            className="h-9 max-w-[180px] rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-page)] px-2.5 text-[13px] font-medium text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none sm:max-w-[260px] sm:px-3"
          >
            {editions.map((edition) => (
              <option key={edition.id} value={edition.id}>
                {edition.publication} · {edition.name} ({edition.date})
              </option>
            ))}
          </select>

          <div className="relative hidden items-center md:flex">
            <Calendar
              size={14}
              strokeWidth={1.5}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 text-[var(--text-muted)]"
            />
            <label className="sr-only" htmlFor="edition-date">
              Issue date
            </label>
            <input
              id="edition-date"
              type="date"
              value={selectedDate}
              onChange={(e) => onChangeDate(e.target.value)}
              className="h-9 rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-page)] pl-8 pr-3 font-mono text-[12px] tabular-nums text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-page)] p-1">
            <button
              type="button"
              onClick={onPrevPage}
              disabled={currentPageIndex === 0}
              aria-label="Previous page"
              className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[var(--text-secondary)] transition-[color,background-color] duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] disabled:opacity-40"
            >
              <ChevronLeft size={16} strokeWidth={1.5} aria-hidden="true" />
            </button>

            <label className="sr-only" htmlFor="reader-page-jump">
              Jump to page
            </label>
            <select
              id="reader-page-jump"
              value={currentPageIndex}
              onChange={(e) => onSelectPage(Number(e.target.value))}
              className="h-7 cursor-pointer bg-transparent px-1.5 text-center font-mono text-[12px] tabular-nums text-[var(--text-primary)] focus:outline-none"
            >
              {Array.from({ length: totalPages }, (_, i) => (
                <option key={i} value={i}>
                  {String(i + 1).padStart(2, "0")} /{" "}
                  {String(totalPages).padStart(2, "0")}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onNextPage}
              disabled={currentPageIndex >= totalPages - 1}
              aria-label="Next page"
              className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[var(--text-secondary)] transition-[color,background-color] duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] disabled:opacity-40"
            >
              <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>

          <div className="hidden items-center rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-page)] p-1 md:flex">
            <button
              type="button"
              onClick={onZoomOut}
              disabled={zoom <= 75}
              aria-label="Zoom out"
              className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[var(--text-secondary)] transition-[color,background-color] duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] disabled:opacity-40"
            >
              <ZoomOut size={15} strokeWidth={1.5} aria-hidden="true" />
            </button>
            <span className="min-w-12 text-center font-mono text-[12px] tabular-nums text-[var(--text-primary)]">
              {zoom}%
            </span>
            <button
              type="button"
              onClick={onZoomIn}
              disabled={zoom >= maxZoom}
              aria-label="Zoom in"
              className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[var(--text-secondary)] transition-[color,background-color] duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] disabled:opacity-40"
            >
              <ZoomIn size={15} strokeWidth={1.5} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onResetView}
              aria-label="Reset zoom and pan"
              title="Reset zoom and pan (0)"
              className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[var(--text-muted)] transition-[color,background-color] duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw size={14} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>

          <div
            role="group"
            aria-label="Reading mode"
            className="flex items-center rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-raised)] p-1"
          >
            <button
              type="button"
              onClick={() => onChangeViewMode("page")}
              aria-pressed={viewMode === "page"}
              className={`inline-flex h-7 items-center gap-1.5 rounded-[4px] px-2 text-[12px] font-medium transition-[background-color,color] duration-150 ${
                viewMode === "page"
                  ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[var(--shadow-card)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Newspaper size={14} strokeWidth={1.5} aria-hidden="true" />
              <span className="hidden sm:inline">Page</span>
            </button>
            {hasPdfUrl && (
              <button
                type="button"
                onClick={() => onChangeViewMode("adobe")}
                aria-pressed={viewMode === "adobe"}
                title="Open in official Adobe PDF Embed Reader"
                className={`inline-flex h-7 items-center gap-1.5 rounded-[4px] px-2 text-[12px] font-medium transition-[background-color,color] duration-150 ${
                  viewMode === "adobe"
                    ? "bg-[var(--bg-card)] text-[var(--accent)] shadow-[var(--shadow-card)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <FileText size={14} strokeWidth={1.5} aria-hidden="true" />
                <span className="hidden sm:inline">Adobe PDF</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onChangeViewMode("article")}
              aria-pressed={viewMode === "article"}
              className={`inline-flex h-7 items-center gap-1.5 rounded-[4px] px-2 text-[12px] font-medium transition-[background-color,color] duration-150 ${
                viewMode === "article"
                  ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[var(--shadow-card)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <BookOpen size={14} strokeWidth={1.5} aria-hidden="true" />
              <span className="hidden sm:inline">Article</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleSearch}
            aria-pressed={searchOpen}
            title="Search inside issue"
            aria-label="Search inside issue"
            className={`inline-flex h-9 w-9 items-center justify-center rounded-[8px] border transition-[background-color,color] duration-150 ${
              searchOpen
                ? "border-[var(--hairline-strong)] bg-[var(--bg-raised)] text-[var(--accent)]"
                : "border-[var(--hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Search size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleBookmark}
            aria-pressed={isBookmarked}
            title={isBookmarked ? "Remove page bookmark" : "Bookmark this page"}
            aria-label={isBookmarked ? "Remove page bookmark" : "Bookmark this page"}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-[8px] border transition-[background-color,color] duration-150 ${
              isBookmarked
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Bookmark
              size={15}
              strokeWidth={1.5}
              fill={isBookmarked ? "currentColor" : "none"}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={onToggleHighlights}
            aria-pressed={highlightsOpen}
            title="Saved highlights and notes"
            aria-label="Saved highlights and notes"
            className={`inline-flex h-9 items-center gap-1.5 rounded-[8px] border px-2.5 text-[12px] font-mono tabular-nums transition-[background-color,color] duration-150 ${
              highlightsOpen
                ? "border-[var(--hairline-strong)] bg-[var(--bg-raised)] text-[var(--accent)]"
                : "border-[var(--hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Highlighter size={15} strokeWidth={1.5} aria-hidden="true" />
            {highlightCount > 0 && <span>{highlightCount}</span>}
          </button>

          {viewMode === "page" && (
            <button
              type="button"
              onClick={onToggleClipMode}
              aria-pressed={clipMode}
              title="Clip region as PNG"
              aria-label="Clip region as PNG"
              className={`hidden h-9 items-center gap-1.5 rounded-[8px] border px-2.5 text-[12px] font-medium transition-[background-color,color,border-color] duration-150 sm:inline-flex ${
                clipMode
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Scissors size={14} strokeWidth={1.5} aria-hidden="true" />
              <span className="hidden lg:inline">Clip</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleSpread}
            aria-pressed={spreadMode}
            title="Toggle two-page spread"
            aria-label="Toggle two-page spread"
            className={`hidden h-9 w-9 items-center justify-center rounded-[8px] border transition-[background-color,color] duration-150 xl:inline-flex ${
              spreadMode
                ? "border-[var(--hairline-strong)] bg-[var(--bg-raised)] text-[var(--text-primary)]"
                : "border-[var(--hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Columns2 size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenUpload}
              className="inline-flex h-9 items-center gap-2 rounded-[8px] bg-[var(--accent)] px-3 text-[13px] font-medium text-[var(--accent-text)] transition-[background-color,transform] duration-150 [transition-timing-function:var(--ease-craft)] hover:bg-[var(--accent-hover)] active:scale-[0.98]"
            >
              <Upload size={15} strokeWidth={1.5} aria-hidden="true" />
              <span className="hidden sm:inline">Upload ePaper</span>
            </button>
          )}

          <button
            type="button"
            onClick={onDownloadPage}
            title="Download current page"
            aria-label="Download current page"
            className="hidden h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] transition-[color,background-color] duration-150 hover:text-[var(--text-primary)] sm:inline-flex"
          >
            <Download size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
            aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
            className="hidden h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] transition-[color,background-color] duration-150 hover:text-[var(--text-primary)] sm:inline-flex"
          >
            {isFullscreen ? (
              <Minimize2 size={16} strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Maximize2 size={16} strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <nav
        aria-label="Newspaper sections"
        className="no-scrollbar flex h-10 items-center gap-1 overflow-x-auto border-t border-[var(--hairline)] bg-[var(--bg-page)] px-3 sm:px-4"
      >
        {sections.map((section) => {
          const isActive = section === activeSection;
          return (
            <button
              key={section}
              ref={isActive ? activeSectionRef : null}
              type="button"
              onClick={() => onSelectSection(section)}
              className={`relative inline-flex h-8 shrink-0 items-center rounded-[6px] px-3 text-[13px] transition-[color,background-color] duration-150 ${
                isActive
                  ? "bg-[var(--bg-card)] font-medium text-[var(--accent)] shadow-[var(--shadow-card)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {section}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
