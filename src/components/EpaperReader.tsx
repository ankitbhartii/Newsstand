"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AdminLoginModal } from "@/components/AdminLoginModal";
import { ArticleView } from "@/components/ArticleView";
import { EditEditionModal } from "@/components/EditEditionModal";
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
import type {
  EditionMetadataPatch,
  EditionSummary,
} from "@/lib/serverEditionStore";

const HIGHLIGHTS_STORAGE_KEY = "epaper-reader-highlights-v1";
const PROGRESS_STORAGE_KEY = "epaper-reading-progress-v1";
const BOOKMARKS_STORAGE_KEY = "epaper-bookmarks-v1";
const MYLIST_STORAGE_KEY = "epaper-mylist-v1";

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
 * Admin Auth & Edit, chunked E2EE uploads, Continue Reading, Bookmarks, and Reader.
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
  const [editingSummary, setEditingSummary] = useState<EditionSummary | null>(
    null
  );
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
  const [readingProgress, setReadingProgress] = useState<
    Record<string, number>
  >({});
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [myList, setMyList] = useState<string[]>([]);
  const [missingDateNotice, setMissingDateNotice] = useState<string | null>(
    null
  );
  const clientPrefsLoadedRef = useRef(false);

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
        const savedHl = window.localStorage.getItem(HIGHLIGHTS_STORAGE_KEY);
        if (savedHl) {
          setHighlights(JSON.parse(savedHl) as ReaderHighlight[]);
        }
        const savedProg = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
        if (savedProg) {
          setReadingProgress(JSON.parse(savedProg) as Record<string, number>);
        }
        const savedBm = window.localStorage.getItem(BOOKMARKS_STORAGE_KEY);
        if (savedBm) {
          setBookmarks(JSON.parse(savedBm) as string[]);
        }
        const savedList = window.localStorage.getItem(MYLIST_STORAGE_KEY);
        if (savedList) {
          setMyList(JSON.parse(savedList) as string[]);
        }
      } catch {
        // Ignore storage read errors.
      } finally {
        clientPrefsLoadedRef.current = true;
      }
    });
  }, []);

  useEffect(() => {
    if (!clientPrefsLoadedRef.current) return;
    try {
      window.localStorage.setItem(
        HIGHLIGHTS_STORAGE_KEY,
        JSON.stringify(highlights)
      );
      window.localStorage.setItem(
        PROGRESS_STORAGE_KEY,
        JSON.stringify(readingProgress)
      );
      window.localStorage.setItem(
        BOOKMARKS_STORAGE_KEY,
        JSON.stringify(bookmarks)
      );
      window.localStorage.setItem(MYLIST_STORAGE_KEY, JSON.stringify(myList));
    } catch {
      // Ignore storage quota errors.
    }
  }, [highlights, readingProgress, bookmarks, myList]);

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

  const recordPageProgress = useCallback(
    (editionId: string, pageIndex: number) => {
      setReadingProgress((prev) => ({ ...prev, [editionId]: pageIndex }));
    },
    []
  );

  const handleSelectPage = useCallback(
    (index: number) => {
      setCurrentPageIndex(index);
      recordPageProgress(activeEditionId, index);
      setSelectedArticle(null);
      setLookupTarget(null);
      setPan({ x: 0, y: 0 });
    },
    [activeEditionId, recordPageProgress]
  );

  const handlePrevPage = useCallback(() => {
    setCurrentPageIndex((prev) => {
      const next = Math.max(0, prev - 1);
      recordPageProgress(activeEditionId, next);
      return next;
    });
    setSelectedArticle(null);
    setLookupTarget(null);
    setPan({ x: 0, y: 0 });
  }, [activeEditionId, recordPageProgress]);

  const handleNextPage = useCallback(() => {
    setCurrentPageIndex((prev) => {
      const next = Math.min(pages.length - 1, prev + 1);
      recordPageProgress(activeEditionId, next);
      return next;
    });
    setSelectedArticle(null);
    setLookupTarget(null);
    setPan({ x: 0, y: 0 });
  }, [activeEditionId, pages.length, recordPageProgress]);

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

    const savedPage = readingProgress[targetEdition.id] ?? 0;
    const clampedPage = Math.max(
      0,
      Math.min(targetEdition.pages.length - 1, savedPage)
    );

    setActiveEditionId(targetEdition.id);
    setMissingDateNotice(null);
    setSelectedDate(targetEdition.date);
    setCurrentPageIndex(clampedPage);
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

  async function handleEditionCreated(
    newEdition: NewspaperEdition,
    onUploadProgress?: (message: string) => void
  ) {
    if (!isAdmin) return;
    let storedEdition = newEdition;

    try {
      onUploadProgress?.("Creating issue record...");
      const initRes = await encryptedFetchJson<{ edition?: NewspaperEdition }>(
        "/api/editions",
        {
          method: "POST",
          body: { edition: { ...newEdition, pages: [] } },
        }
      );

      if (initRes.ok && initRes.data.edition) {
        const editionId = initRes.data.edition.id;
        storedEdition = initRes.data.edition;
        const batchSize = 2;

        for (let i = 0; i < newEdition.pages.length; i += batchSize) {
          const chunk = newEdition.pages.slice(i, i + batchSize);
          onUploadProgress?.(
            `Uploading pages ${i + 1}–${Math.min(
              i + chunk.length,
              newEdition.pages.length
            )} of ${newEdition.pages.length}...`
          );

          const chunkRes = await encryptedFetchJson<{
            edition?: NewspaperEdition;
          }>(`/api/editions/${encodeURIComponent(editionId)}/pages`, {
            method: "POST",
            body: { pages: chunk },
          });

          if (chunkRes.ok && chunkRes.data.edition) {
            storedEdition = chunkRes.data.edition;
          }
        }
      }
    } catch {
      // Fallback to in-memory edition if offline.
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

  async function handleUpdateEdition(
    editionId: string,
    patch: EditionMetadataPatch
  ) {
    if (!isAdmin) return;
    const { ok, data } = await encryptedFetchJson<{
      edition?: NewspaperEdition;
    }>(`/api/editions/${encodeURIComponent(editionId)}`, {
      method: "PATCH",
      body: patch,
    });

    if (!ok || !data.edition) {
      throw new Error("Failed to update issue");
    }

    const updated = data.edition;
    setLoadedEditions((prev) =>
      prev.map((ed) => (ed.id === updated.id ? updated : ed))
    );
    setSummaries((prev) =>
      prev.map((s) => (s.id === updated.id ? toSummary(updated) : s))
    );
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
    setEditingSummary(null);
  }

  function handleToggleBookmark() {
    if (!currentPage) return;
    setBookmarks((prev) =>
      prev.includes(currentPage.id)
        ? prev.filter((id) => id !== currentPage.id)
        : [...prev, currentPage.id]
    );
  }

  function handleToggleMyList(editionId: string) {
    setMyList((prev) =>
      prev.includes(editionId)
        ? prev.filter((id) => id !== editionId)
        : [...prev, editionId]
    );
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

  const bookmarkedSet = useMemo(() => new Set(bookmarks), [bookmarks]);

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
          readingProgress={readingProgress}
          myList={myList}
          onOpenEdition={handleSelectEdition}
          onOpenUpload={() => {
            if (isAdmin) setUploadOpen(true);
          }}
          onEditEdition={(summary) => {
            if (isAdmin) setEditingSummary(summary);
          }}
          onDeleteEdition={handleDeleteEdition}
          onToggleMyList={handleToggleMyList}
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
        {isAdmin && editingSummary && (
          <EditEditionModal
            key={editingSummary.id}
            edition={editingSummary}
            onClose={() => setEditingSummary(null)}
            onSave={handleUpdateEdition}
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
        isBookmarked={
          currentPage ? bookmarkedSet.has(currentPage.id) : false
        }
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
        onToggleBookmark={handleToggleBookmark}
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
          bookmarkedPageIds={bookmarkedSet}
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
