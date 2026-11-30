"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AdminLoginModal } from "@/components/AdminLoginModal";
import { ArticleView } from "@/components/ArticleView";
import { HighlightsDrawer } from "@/components/HighlightsDrawer";
import { IssueSearchDrawer } from "@/components/IssueSearchDrawer";
import { NewsstandHome } from "@/components/NewsstandHome";
import { PageCanvas } from "@/components/PageCanvas";
import { ReaderToolbar, type ViewMode } from "@/components/ReaderToolbar";
import { ThumbnailRail } from "@/components/ThumbnailRail";
import { UploadEditionModal } from "@/components/UploadEditionModal";
import {
  WordLookupPopover,
  type WordSelectionTarget,
} from "@/components/WordLookupPopover";
import {
  SAMPLE_EDITIONS,
  type NewspaperArticle,
  type NewspaperEdition,
  type ReaderHighlight,
} from "@/data/epaper";
import { encryptedFetchJson } from "@/lib/cryptoTransport";
import type { EditionSummary } from "@/lib/serverEditionStore";

const HIGHLIGHTS_STORAGE_KEY = "epaper-reader-highlights-v1";

function toSummary(ed: NewspaperEdition): EditionSummary {
  const cover = ed.pages[0];
  const searchParts: string[] = [];
  for (const p of ed.pages) {
    if (p.extractedText) searchParts.push(p.extractedText.slice(0, 600));
    for (const a of p.articles ?? []) {
      searchParts.push(a.headline, a.summary);
    }
  }
  return {
    id: ed.id,
    publication: ed.publication,
    category: ed.category,
    name: ed.name,
    city: ed.city,
    date: ed.date,
    isUploaded: ed.isUploaded,
    pageCount: ed.pages.length,
    coverThumbnailUrl: cover?.thumbnailUrl || cover?.imageUrl,
    coverHeadline: cover?.articles?.[0]?.headline,
    coverSummary: cover?.articles?.[0]?.summary,
    searchText: searchParts.join(" ").slice(0, 4000),
  };
}

const SAMPLE_SUMMARIES: EditionSummary[] = SAMPLE_EDITIONS.map(toSummary);

/**
 * Root ePaper application combining the lazy-loaded Newsstand Home Page,
 * Admin Auth, E2EE API transport, and the full-featured ePaper Reader.
 */
export function EpaperReader() {
  const containerRef = useRef<HTMLDivElement>(null);

  const [screen, setScreen] = useState<"home" | "reader">("home");
  const [summaries, setSummaries] =
    useState<EditionSummary[]>(SAMPLE_SUMMARIES);
  const [loadedEditions, setLoadedEditions] =
    useState<NewspaperEdition[]>(SAMPLE_EDITIONS);
  const [loadingEditionId, setLoadingEditionId] = useState<string | null>(null);
  const [activeEditionId, setActiveEditionId] = useState<string>(
    SAMPLE_EDITIONS[0].id
  );
  const [selectedDate, setSelectedDate] = useState<string>(
    SAMPLE_EDITIONS[0].date
  );
  const [currentPageIndex, setCurrentPageIndex] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(100);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [viewMode, setViewMode] = useState<ViewMode>("page");
  const [spreadMode, setSpreadMode] = useState<boolean>(false);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [highlightsOpen, setHighlightsOpen] = useState<boolean>(false);
  const [clipMode, setClipMode] = useState<boolean>(false);
  const [uploadOpen, setUploadOpen] = useState<boolean>(false);
  const [adminLoginOpen, setAdminLoginOpen] = useState<boolean>(false);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [adminUsername, setAdminUsername] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [selectedArticle, setSelectedArticle] =
    useState<NewspaperArticle | null>(null);
  const [lookupTarget, setLookupTarget] = useState<WordSelectionTarget | null>(
    null
  );
  const [highlights, setHighlights] = useState<ReaderHighlight[]>([]);
  const [missingDateNotice, setMissingDateNotice] = useState<string | null>(
    null
  );
  const highlightsLoadedRef = useRef(false);

  useEffect(() => {
    encryptedFetchJson<{ summaries?: EditionSummary[] }>("/api/editions")
      .then(({ ok, data }) => {
        if (!ok) return;
        const serverSummaries = data.summaries ?? [];
        if (serverSummaries.length > 0) {
          setSummaries([...serverSummaries, ...SAMPLE_SUMMARIES]);
        }
      })
      .catch(() => {
        // Keep sample summaries if offline.
      });

    fetch("/api/admin/session")
      .then((res) => (res.ok ? res.json() : { authenticated: false }))
      .then((data: { authenticated?: boolean; username?: string }) => {
        if (data.authenticated) {
          setIsAdmin(true);
          setAdminUsername(data.username ?? "admin");
        }
      })
      .catch(() => {
        // Ignore session check failure.
      });
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      try {
        const saved = window.localStorage.getItem(HIGHLIGHTS_STORAGE_KEY);
        if (saved) {
          setHighlights(JSON.parse(saved) as ReaderHighlight[]);
        }
      } catch {
        // Ignore storage read errors.
      } finally {
        highlightsLoadedRef.current = true;
      }
    });
  }, []);

  useEffect(() => {
    if (!highlightsLoadedRef.current) return;
    try {
      window.localStorage.setItem(
        HIGHLIGHTS_STORAGE_KEY,
        JSON.stringify(highlights)
      );
    } catch {
      // Ignore storage quota errors.
    }
  }, [highlights]);

  const activeEdition = useMemo(
    () =>
      loadedEditions.find((ed) => ed.id === activeEditionId) ??
      loadedEditions[0],
    [loadedEditions, activeEditionId]
  );

  const pages = activeEdition.pages;
  const currentPage = pages[currentPageIndex] ?? pages[0];

  const sections = useMemo(() => {
    const unique: string[] = [];
    for (const p of pages) {
      if (!unique.includes(p.section)) {
        unique.push(p.section);
      }
    }
    return unique;
  }, [pages]);

  const handleSelectPage = useCallback((index: number) => {
    setCurrentPageIndex(index);
    setSelectedArticle(null);
    setLookupTarget(null);
    setPan({ x: 0, y: 0 });
  }, []);

  const handlePrevPage = useCallback(() => {
    setCurrentPageIndex((prev) => Math.max(0, prev - 1));
    setSelectedArticle(null);
    setLookupTarget(null);
    setPan({ x: 0, y: 0 });
  }, []);

  const handleNextPage = useCallback(() => {
    setCurrentPageIndex((prev) => Math.min(pages.length - 1, prev + 1));
    setSelectedArticle(null);
    setLookupTarget(null);
    setPan({ x: 0, y: 0 });
  }, [pages.length]);

  useEffect(() => {
    if (screen !== "reader") return;

    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }

      if (event.key === "Escape") {
        setLookupTarget(null);
        setClipMode(false);
      } else if (event.key === "ArrowLeft") {
        handlePrevPage();
      } else if (event.key === "ArrowRight") {
        handleNextPage();
      } else if (event.key === "=" || event.key === "+") {
        setZoom((z) => Math.min(225, z + 25));
      } else if (event.key === "-") {
        setZoom((z) => Math.max(75, z - 25));
      } else if (event.key === "0") {
        setZoom(100);
        setPan({ x: 0, y: 0 });
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleNextPage, handlePrevPage, screen]);

  useEffect(() => {
    function onFullscreenChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  async function handleSelectEdition(editionId: string) {
    let targetEdition = loadedEditions.find((ed) => ed.id === editionId);

    if (!targetEdition) {
      setLoadingEditionId(editionId);
      try {
        const { ok, data } = await encryptedFetchJson<{
          edition?: NewspaperEdition;
        }>(`/api/editions/${encodeURIComponent(editionId)}`);
        if (ok && data.edition) {
          targetEdition = data.edition;
          setLoadedEditions((prev) => [
            data.edition!,
            ...prev.filter((e) => e.id !== data.edition!.id),
          ]);
        }
      } finally {
        setLoadingEditionId(null);
      }
    }

    if (!targetEdition) return;

    setActiveEditionId(targetEdition.id);
    setMissingDateNotice(null);
    setSelectedDate(targetEdition.date);
    setCurrentPageIndex(0);
    setSelectedArticle(null);
    setLookupTarget(null);
    setClipMode(false);
    setViewMode("page");
    setZoom(100);
    setPan({ x: 0, y: 0 });
    setScreen("reader");
  }

  function handleDateChange(newDate: string) {
    setSelectedDate(newDate);
    const matchForPublication = summaries.find(
      (ed) =>
        ed.publication === activeEdition.publication && ed.date === newDate
    );
    if (matchForPublication) {
      setMissingDateNotice(null);
      void handleSelectEdition(matchForPublication.id);
    } else {
      setMissingDateNotice(
        `No issue archived for ${activeEdition.publication} on ${newDate}`
      );
    }
  }

  function handleSelectSection(section: string) {
    const firstIndex = pages.findIndex((p) => p.section === section);
    if (firstIndex >= 0) {
      handleSelectPage(firstIndex);
    }
  }

  function handleSelectArticle(article: NewspaperArticle) {
    setSelectedArticle(article);
    setLookupTarget(null);
    setViewMode("article");
  }

  async function handleEditionCreated(newEdition: NewspaperEdition) {
    if (!isAdmin) return;
    let storedEdition = newEdition;
    try {
      const { ok, data } = await encryptedFetchJson<{
        edition?: NewspaperEdition;
      }>("/api/editions", {
        method: "POST",
        body: { edition: newEdition },
      });
      if (ok && data.edition) {
        storedEdition = data.edition;
      }
    } catch {
      // Fallback to in-memory state if request fails.
    }

    setLoadedEditions((prev) => [storedEdition, ...prev]);
    setSummaries((prev) => [toSummary(storedEdition), ...prev]);
    setActiveEditionId(storedEdition.id);
    setSelectedDate(storedEdition.date);
    setCurrentPageIndex(0);
    setSelectedArticle(null);
    setLookupTarget(null);
    setClipMode(false);
    setViewMode("page");
    setZoom(100);
    setPan({ x: 0, y: 0 });
    setScreen("reader");
  }

  async function handleDeleteEdition(editionId: string) {
    if (!isAdmin) return;
    try {
      const { ok } = await encryptedFetchJson<{ deleted?: boolean }>(
        `/api/editions/${encodeURIComponent(editionId)}`,
        { method: "DELETE" }
      );
      if (!ok) return;
      setSummaries((prev) => prev.filter((s) => s.id !== editionId));
      setLoadedEditions((prev) => prev.filter((ed) => ed.id !== editionId));
      if (activeEditionId === editionId) {
        setActiveEditionId(SAMPLE_EDITIONS[0].id);
        setScreen("home");
      }
    } catch {
      // Ignore network errors.
    }
  }

  async function handleAdminLogout() {
    await fetch("/api/admin/logout", { method: "POST" }).catch(() => null);
    setIsAdmin(false);
    setAdminUsername(null);
    setUploadOpen(false);
  }

  const existingHighlight = lookupTarget
    ? highlights.find(
        (h) =>
          h.pageId === lookupTarget.pageId &&
          h.word.toLowerCase() === lookupTarget.word.toLowerCase()
      )
    : undefined;

  function handleSaveHighlight(color: ReaderHighlight["color"], note: string) {
    if (!lookupTarget) return;
    const trimmedWord = lookupTarget.word.trim();
    if (!trimmedWord) return;

    setHighlights((prev) => {
      const existingIdx = prev.findIndex(
        (h) =>
          h.pageId === lookupTarget.pageId &&
          h.word.toLowerCase() === trimmedWord.toLowerCase()
      );
      if (existingIdx >= 0) {
        const next = [...prev];
        next[existingIdx] = {
          ...next[existingIdx],
          color,
          note: note.trim() || undefined,
        };
        return next;
      }
      return [
        ...prev,
        {
          id: `hl-${Date.now()}`,
          pageId: lookupTarget.pageId,
          word: trimmedWord,
          context: lookupTarget.context,
          color,
          note: note.trim() || undefined,
          createdAt: new Date().toISOString(),
        },
      ];
    });
  }

  function handleRemoveHighlight(id: string) {
    setHighlights((prev) => prev.filter((h) => h.id !== id));
  }

  function handleDownloadPage() {
    if (currentPage?.kind === "uploaded" && currentPage.imageUrl) {
      const link = document.createElement("a");
      link.href = currentPage.imageUrl;
      link.download = `${activeEdition.publication
        .toLowerCase()
        .replace(/\s+/g, "-")}-page-${currentPage.pageNumber}.webp`;
      link.click();
      return;
    }

    const blob = new Blob(
      [
        JSON.stringify(
          {
            publication: activeEdition.publication,
            edition: activeEdition.name,
            date: selectedDate,
            page: currentPage.pageNumber,
            section: currentPage.section,
            articles: currentPage.articles ?? [],
          },
          null,
          2
        ),
      ],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activeEdition.id}-page-${currentPage.pageNumber}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleToggleFullscreen() {
    if (!document.fullscreenElement && containerRef.current) {
      await containerRef.current.requestFullscreen();
    } else if (document.fullscreenElement) {
      await document.exitFullscreen();
    }
  }

  const issueHighlightCount = useMemo(() => {
    const pageIds = new Set(pages.map((p) => p.id));
    return highlights.filter((h) => pageIds.has(h.pageId)).length;
  }, [highlights, pages]);

  const selectorEditions = useMemo(
    () =>
      summaries.map((s) => ({
        id: s.id,
        publication: s.publication,
        category: s.category,
        name: s.name,
        city: s.city,
        date: s.date,
        isUploaded: s.isUploaded,
        pages: [],
      })),
    [summaries]
  );

  if (screen === "home") {
    return (
      <>
        <NewsstandHome
          summaries={summaries}
          isAdmin={isAdmin}
          adminUsername={adminUsername}
          loadingEditionId={loadingEditionId}
          onOpenEdition={handleSelectEdition}
          onOpenUpload={() => {
            if (isAdmin) setUploadOpen(true);
          }}
          onDeleteEdition={handleDeleteEdition}
          onOpenAdminLogin={() => setAdminLoginOpen(true)}
          onAdminLogout={handleAdminLogout}
        />
        <AdminLoginModal
          open={adminLoginOpen}
          onClose={() => setAdminLoginOpen(false)}
          onAuthenticated={(username) => {
            setIsAdmin(true);
            setAdminUsername(username);
          }}
        />
        {isAdmin && (
          <UploadEditionModal
            open={uploadOpen}
            existingPublications={summaries.map((s) => ({
              name: s.publication,
              category: s.category,
            }))}
            onClose={() => setUploadOpen(false)}
            onEditionCreated={handleEditionCreated}
          />
        )}
      </>
    );
  }

  return (
    <div
      ref={containerRef}
      className="flex h-screen flex-col overflow-hidden bg-[var(--bg-page)]"
    >
      <ReaderToolbar
        editions={selectorEditions}
        activeEdition={activeEdition}
        selectedDate={selectedDate}
        currentPageIndex={currentPageIndex}
        totalPages={pages.length}
        sections={sections}
        activeSection={currentPage?.section ?? sections[0] ?? ""}
        zoom={zoom}
        viewMode={viewMode}
        spreadMode={spreadMode}
        sidebarOpen={sidebarOpen}
        searchOpen={searchOpen}
        highlightsOpen={highlightsOpen}
        highlightCount={issueHighlightCount}
        clipMode={clipMode}
        isFullscreen={isFullscreen}
        isAdmin={isAdmin}
        onSelectEdition={handleSelectEdition}
        onChangeDate={handleDateChange}
        onPrevPage={handlePrevPage}
        onNextPage={handleNextPage}
        onSelectSection={handleSelectSection}
        onZoomIn={() => setZoom((z) => Math.min(225, z + 25))}
        onZoomOut={() => setZoom((z) => Math.max(75, z - 25))}
        onResetView={() => {
          setZoom(100);
          setPan({ x: 0, y: 0 });
        }}
        onChangeViewMode={(mode) => {
          setViewMode(mode);
          setLookupTarget(null);
          setClipMode(false);
        }}
        onToggleSpread={() => setSpreadMode((prev) => !prev)}
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        onToggleSearch={() => {
          setSearchOpen((prev) => !prev);
          setHighlightsOpen(false);
        }}
        onToggleHighlights={() => {
          setHighlightsOpen((prev) => !prev);
          setSearchOpen(false);
        }}
        onToggleClipMode={() => {
          setClipMode((prev) => !prev);
          setLookupTarget(null);
        }}
        onOpenUpload={() => {
          if (isAdmin) setUploadOpen(true);
        }}
        onDownloadPage={handleDownloadPage}
        onToggleFullscreen={handleToggleFullscreen}
        onBackToHome={() => {
          setLookupTarget(null);
          setMissingDateNotice(null);
          setClipMode(false);
          setScreen("home");
        }}
      />

      {missingDateNotice && (
        <div className="flex items-center justify-between border-b border-[var(--hairline)] bg-[var(--bg-raised)] px-4 py-2 text-[13px] text-[var(--text-secondary)]">
          <span>{missingDateNotice}</span>
          <div className="flex items-center gap-3">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setUploadOpen(true)}
                className="font-medium text-[var(--accent)] hover:underline"
              >
                Upload issue for {selectedDate}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSelectedDate(activeEdition.date);
                setMissingDateNotice(null);
              }}
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        <ThumbnailRail
          pages={pages}
          currentPageIndex={currentPageIndex}
          open={sidebarOpen}
          onSelectPage={handleSelectPage}
        />

        {viewMode === "page" ? (
          <PageCanvas
            pages={pages}
            currentPageIndex={currentPageIndex}
            publicationName={activeEdition.publication}
            editionName={activeEdition.name}
            date={selectedDate}
            zoom={zoom}
            pan={pan}
            spreadMode={spreadMode}
            clipMode={clipMode}
            selectedArticleId={selectedArticle?.id ?? null}
            activeLookupPageId={lookupTarget?.pageId ?? null}
            activeLookupWord={lookupTarget?.word ?? null}
            highlights={highlights}
            onPanChange={setPan}
            onZoomChange={setZoom}
            onPrevPage={handlePrevPage}
            onNextPage={handleNextPage}
            onSelectArticle={handleSelectArticle}
            onLookupWord={setLookupTarget}
            onClipComplete={() => setClipMode(false)}
          />
        ) : (
          <ArticleView
            page={currentPage}
            selectedArticle={selectedArticle}
            activeLookupWord={
              lookupTarget?.pageId === currentPage.id ? lookupTarget.word : null
            }
            highlights={highlights}
            onSelectArticle={setSelectedArticle}
            onBackToPage={() => {
              setViewMode("page");
              setLookupTarget(null);
            }}
            onLookupWord={setLookupTarget}
          />
        )}

        <IssueSearchDrawer
          open={searchOpen}
          pages={pages}
          onClose={() => setSearchOpen(false)}
          onJumpToPage={handleSelectPage}
        />

        <HighlightsDrawer
          open={highlightsOpen}
          pages={pages}
          highlights={highlights}
          onClose={() => setHighlightsOpen(false)}
          onJumpToPage={handleSelectPage}
          onRemoveHighlight={handleRemoveHighlight}
        />
      </div>

      {lookupTarget && (
        <WordLookupPopover
          key={`${lookupTarget.pageId}-${lookupTarget.word}-${lookupTarget.x}-${lookupTarget.y}`}
          target={lookupTarget}
          existingHighlight={existingHighlight}
          onClose={() => setLookupTarget(null)}
          onSaveHighlight={handleSaveHighlight}
          onRemoveHighlight={handleRemoveHighlight}
        />
      )}

      {isAdmin && (
        <UploadEditionModal
          open={uploadOpen}
          existingPublications={summaries.map((s) => ({
            name: s.publication,
            category: s.category,
          }))}
          onClose={() => setUploadOpen(false)}
          onEditionCreated={handleEditionCreated}
        />
      )}
    </div>
  );
}
