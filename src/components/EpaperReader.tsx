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
  buildEditionSummary,
  SAMPLE_EDITIONS,
  type EditionMetadataPatch,
  type EditionSummary,
  type NewspaperArticle,
  type NewspaperEdition,
  type NewspaperPage,
  type PublicationCategory,
  type ReaderHighlight,
  type ServerStorageStatus,
} from "@/data/epaper";
import { encryptedFetchJson } from "@/lib/cryptoTransport";

const HIGHLIGHTS_STORAGE_KEY = "epaper-reader-highlights-v1";
const PROGRESS_STORAGE_KEY = "epaper-reading-progress-v1";
const BOOKMARKS_STORAGE_KEY = "epaper-bookmarks-v1";
const MYLIST_STORAGE_KEY = "epaper-mylist-v1";

/** Keep encrypted upload chunks well under Vercel's 4.5MB serverless body limit. */
const MAX_UPLOAD_CHUNK_BYTES = 1_800_000;

function estimatePageBytes(page: NewspaperPage, includeImages: boolean): number {
  const imageBytes = includeImages
    ? (page.imageUrl?.length ?? 0) + (page.thumbnailUrl?.length ?? 0)
    : 200;
  return (
    imageBytes +
    (page.extractedText?.length ?? 0) +
    (page.textBoxes?.length ?? 0) * 140
  );
}

function packPageChunks(
  pages: NewspaperPage[],
  includeImages = true
): NewspaperPage[][] {
  const chunks: NewspaperPage[][] = [];
  let current: NewspaperPage[] = [];
  let currentBytes = 0;

  for (const page of pages) {
    const estBytes = estimatePageBytes(page, includeImages);

    if (
      current.length > 0 &&
      (currentBytes + estBytes > MAX_UPLOAD_CHUNK_BYTES ||
        (includeImages && current.length >= 2))
    ) {
      chunks.push(current);
      current = [];
      currentBytes = 0;
    }

    current.push(page);
    currentBytes += estBytes;
  }

  if (current.length > 0) {
    chunks.push(current);
  }
  return chunks;
}

const SAMPLE_SUMMARIES: EditionSummary[] = SAMPLE_EDITIONS.map((ed) =>
  buildEditionSummary(ed)
);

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
  const [storageStatus, setStorageStatus] =
    useState<ServerStorageStatus | null>(null);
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
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const clientPrefsLoadedRef = useRef(false);

  const showNotice = useCallback((message: string) => {
    setStatusNotice(message);
  }, []);

  useEffect(() => {
    if (!statusNotice) return;
    const timer = setTimeout(() => setStatusNotice(null), 3200);
    return () => clearTimeout(timer);
  }, [statusNotice]);

  const statusToastEl = statusNotice ? (
    <div
      role="status"
      aria-live="polite"
      className="animate-craft-rise fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--bg-card)] px-4 py-2 text-[13px] font-medium text-[var(--text-primary)] shadow-[0_8px_24px_rgba(0,0,0,0.3)]"
    >
      {statusNotice}
    </div>
  ) : null;

  useEffect(() => {
    encryptedFetchJson<{
      summaries?: EditionSummary[];
      storage?: ServerStorageStatus;
    }>("/api/editions")
      .then(({ ok, data }) => {
        if (!ok) return;
        if (data.storage) {
          setStorageStatus(data.storage);
        }
        const serverSummaries = data.summaries ?? [];
        if (serverSummaries.length > 0) {
          // Merge server + sample summaries, deduplicate by id.
          setSummaries((prev) => {
            const byId = new Map(prev.map((s) => [s.id, s]));
            for (const s of serverSummaries) byId.set(s.id, s);
            return Array.from(byId.values());
          });
        }
      })
      .catch(() => {
        // Keep sample summaries if offline.
      });

    fetch("/api/admin/session")
      .then((res) => (res.ok ? res.json() : { authenticated: false }))
      .then(
        (data: {
          authenticated?: boolean;
          username?: string;
          storage?: ServerStorageStatus;
        }) => {
          if (data.storage) {
            setStorageStatus(data.storage);
          }
          if (data.authenticated) {
            setIsAdmin(true);
            setAdminUsername(data.username ?? "admin");
          }
        }
      )
      .catch(() => {
        // Ignore session check failure.
      });

    // Support direct ?issue=<id> deep links or browser reload while reading.
    const initialIssueId = new URLSearchParams(window.location.search).get(
      "issue"
    );
    if (initialIssueId) {
      let savedPage = 0;
      try {
        const rawProg = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
        if (rawProg) {
          savedPage =
            (JSON.parse(rawProg) as Record<string, number>)[initialIssueId] ??
            0;
        }
      } catch {
        savedPage = 0;
      }

      const sampleMatch = SAMPLE_EDITIONS.find(
        (ed) => ed.id === initialIssueId
      );
      if (sampleMatch) {
        queueMicrotask(() => {
          setActiveEditionId(sampleMatch.id);
          setSelectedDate(sampleMatch.date);
          setCurrentPageIndex(
            Math.max(0, Math.min(sampleMatch.pages.length - 1, savedPage))
          );
          setScreen("reader");
        });
      } else {
        encryptedFetchJson<{ edition?: NewspaperEdition }>(
          `/api/editions/${encodeURIComponent(initialIssueId)}`
        )
          .then(({ ok, data }) => {
            if (!ok || !data.edition) return;
            const ed = data.edition;
            setLoadedEditions((prev) => [
              ed,
              ...prev.filter((item) => item.id !== ed.id),
            ]);
            setActiveEditionId(ed.id);
            setSelectedDate(ed.date);
            setCurrentPageIndex(
              Math.max(0, Math.min(ed.pages.length - 1, savedPage))
            );
            setScreen("reader");
          })
          .catch(() => null);
      }
    }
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
        if (window.innerWidth < 768) {
          setSidebarOpen(false);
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

  const handleZoomChange = useCallback((nextZoom: number) => {
    const clamped = Math.max(75, Math.min(225, nextZoom));
    setZoom(clamped);
    if (clamped <= 100) {
      setPan({ x: 0, y: 0 });
    }
  }, []);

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
        setSearchOpen(false);
        setHighlightsOpen(false);
      } else if (event.key === "ArrowLeft") {
        handlePrevPage();
      } else if (event.key === "ArrowRight") {
        handleNextPage();
      } else if (event.key === "=" || event.key === "+") {
        setZoom((z) => Math.min(225, z + 25));
      } else if (event.key === "-") {
        setZoom((z) => {
          const next = Math.max(75, z - 25);
          if (next <= 100) setPan({ x: 0, y: 0 });
          return next;
        });
      } else if (event.key === "0") {
        setZoom(100);
        setPan({ x: 0, y: 0 });
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleNextPage, handlePrevPage, screen]);

  const selectEditionRef = useRef<(id: string, pushHistory?: boolean) => void>(
    () => {}
  );

  useEffect(() => {
    function onFullscreenChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
    function onPopState() {
      const issueParam = new URLSearchParams(window.location.search).get(
        "issue"
      );
      if (!issueParam) {
        setLookupTarget(null);
        setClipMode(false);
        setScreen("home");
      } else {
        selectEditionRef.current(issueParam, false);
      }
    }
    document.addEventListener("fullscreenchange", onFullscreenChange);
    window.addEventListener("popstate", onPopState);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  // Preload previous and next pages so page turns feel instantaneous.
  useEffect(() => {
    if (screen !== "reader") return;
    const neighbors = [
      pages[currentPageIndex + 1]?.imageUrl,
      pages[currentPageIndex - 1]?.imageUrl,
    ];
    for (const url of neighbors) {
      if (url) {
        const img = new window.Image();
        img.src = url;
      }
    }
  }, [screen, currentPageIndex, pages]);

  async function handleSelectEdition(editionId: string, pushHistory = true) {
    let targetEdition = loadedEditions.find((ed) => ed.id === editionId);

    if (!targetEdition) {
      setLoadingEditionId(editionId);
      try {
        const { ok, data } = await encryptedFetchJson<{
          edition?: NewspaperEdition;
          error?: string;
        }>(`/api/editions/${encodeURIComponent(editionId)}`);
        if (ok && data.edition) {
          targetEdition = data.edition;
          setLoadedEditions((prev) => [
            data.edition!,
            ...prev.filter((e) => e.id !== data.edition!.id),
          ]);
        } else {
          showNotice(data?.error || "Could not load issue");
        }
      } catch {
        showNotice("Network error while loading issue");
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

    if (pushHistory && typeof window !== "undefined") {
      const nextUrl = `?issue=${encodeURIComponent(targetEdition.id)}`;
      if (window.location.search !== nextUrl) {
        window.history.pushState({ issueId: targetEdition.id }, "", nextUrl);
      }
    }
  }

  useEffect(() => {
    selectEditionRef.current = handleSelectEdition;
  });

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
    if (!isAdmin) {
      throw new Error("Admin authentication required");
    }

    // 1. Upload page binaries first in small concurrent pairs to avoid CDN overwrite races.
    const assetInputPages = newEdition.pages.map((p) => ({
      id: p.id,
      pageNumber: p.pageNumber,
      section: p.section,
      label: p.label,
      kind: p.kind,
      imageUrl: p.imageUrl,
      thumbnailUrl: p.thumbnailUrl,
    }));
    const assetChunks = packPageChunks(assetInputPages, true);
    const assetUrlByPageNumber = new Map<
      number,
      { imageUrl?: string; thumbnailUrl?: string }
    >();

    let assetsDone = 0;
    const totalPages = newEdition.pages.length;

    async function uploadAssetBatch(batch: NewspaperPage[]) {
      let res = await encryptedFetchJson<{
        pages?: NewspaperPage[];
        error?: string;
      }>("/api/editions/assets", {
        method: "POST",
        body: { editionId: newEdition.id, pages: batch },
      });

      if (!res.ok) {
        res = await encryptedFetchJson<{
          pages?: NewspaperPage[];
          error?: string;
        }>("/api/editions/assets", {
          method: "POST",
          body: { editionId: newEdition.id, pages: batch },
        });
      }

      if (!res.ok || !res.data.pages) {
        throw new Error(res.data?.error || "Failed uploading page images");
      }

      for (const saved of res.data.pages) {
        assetUrlByPageNumber.set(saved.pageNumber, {
          imageUrl: saved.imageUrl,
          thumbnailUrl: saved.thumbnailUrl,
        });
      }
      assetsDone += batch.length;
      onUploadProgress?.(
        `Uploaded page images ${Math.min(assetsDone, totalPages)} of ${totalPages}...`
      );
    }

    for (let i = 0; i < assetChunks.length; i += 2) {
      const pair = assetChunks.slice(i, i + 2);
      onUploadProgress?.(
        `Uploading pages ${assetsDone + 1}–${Math.min(
          assetsDone + pair.reduce((sum, b) => sum + b.length, 0),
          totalPages
        )} of ${totalPages}...`
      );
      await Promise.all(pair.map(uploadAssetBatch));
    }

    const resolvedPages = newEdition.pages.map((p) => {
      const urls = assetUrlByPageNumber.get(p.pageNumber);
      return urls
        ? { ...p, imageUrl: urls.imageUrl, thumbnailUrl: urls.thumbnailUrl }
        : p;
    });

    const resolvedBytes = resolvedPages.reduce(
      (sum, p) => sum + estimatePageBytes(p, false),
      0
    );

    let storedEdition: NewspaperEdition;

    if (resolvedBytes < MAX_UPLOAD_CHUNK_BYTES) {
      onUploadProgress?.("Publishing issue...");
      const saveRes = await encryptedFetchJson<{
        edition?: NewspaperEdition;
        error?: string;
      }>("/api/editions", {
        method: "POST",
        body: { edition: { ...newEdition, pages: resolvedPages } },
      });

      if (!saveRes.ok || !saveRes.data.edition) {
        throw new Error(
          saveRes.data?.error ||
            "Could not save issue to server (check admin session)"
        );
      }
      storedEdition = saveRes.data.edition;
    } else {
      onUploadProgress?.("Creating issue record...");
      const initRes = await encryptedFetchJson<{
        edition?: NewspaperEdition;
        error?: string;
      }>("/api/editions", {
        method: "POST",
        body: { edition: { ...newEdition, pages: [] } },
      });

      if (!initRes.ok || !initRes.data.edition) {
        throw new Error(
          initRes.data?.error ||
            "Could not initialize issue on server (check admin session)"
        );
      }

      const editionId = initRes.data.edition.id;
      storedEdition = initRes.data.edition;
      const metaChunks = packPageChunks(resolvedPages, false);

      try {
        let metaCount = 0;
        for (const chunk of metaChunks) {
          const fromPage = metaCount + 1;
          const toPage = metaCount + chunk.length;
          onUploadProgress?.(
            `Finalizing text index ${fromPage}–${toPage} of ${totalPages}...`
          );

          const chunkRes = await encryptedFetchJson<{
            edition?: NewspaperEdition;
            error?: string;
          }>(`/api/editions/${encodeURIComponent(editionId)}/pages`, {
            method: "POST",
            body: { pages: chunk },
          });

          if (!chunkRes.ok || !chunkRes.data.edition) {
            throw new Error(
              chunkRes.data?.error ||
                `Failed saving pages ${fromPage}–${toPage}`
            );
          }
          storedEdition = chunkRes.data.edition;
          metaCount = toPage;
        }
      } catch (err) {
        await encryptedFetchJson(
          `/api/editions/${encodeURIComponent(editionId)}`,
          { method: "DELETE" }
        ).catch(() => null);
        throw err instanceof Error
          ? err
          : new Error("Failed while finalizing edition pages");
      }
    }

    setLoadedEditions((prev) => [
      storedEdition,
      ...prev.filter((ed) => ed.id !== storedEdition.id),
    ]);
    setSummaries((prev) => [
      buildEditionSummary(storedEdition, true),
      ...prev.filter((s) => s.id !== storedEdition.id),
    ]);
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
    showNotice(`Published ${storedEdition.publication}`);

    if (typeof window !== "undefined") {
      window.history.pushState(
        { issueId: storedEdition.id },
        "",
        `?issue=${encodeURIComponent(storedEdition.id)}`
      );
    }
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
      prev.map((s) =>
        s.id === updated.id ? buildEditionSummary(updated, true) : s
      )
    );
    showNotice("Issue updated");
  }

  async function handleDeleteEdition(editionId: string) {
    if (!isAdmin) return;
    try {
      const { ok, data } = await encryptedFetchJson<{
        deleted?: boolean;
        error?: string;
      }>(`/api/editions/${encodeURIComponent(editionId)}`, { method: "DELETE" });
      if (!ok) {
        showNotice(data?.error || "Could not delete issue");
        return;
      }
      setSummaries((prev) => prev.filter((s) => s.id !== editionId));
      setLoadedEditions((prev) => prev.filter((ed) => ed.id !== editionId));
      showNotice("Issue deleted");
      if (activeEditionId === editionId) {
        setActiveEditionId(SAMPLE_EDITIONS[0].id);
        setScreen("home");
        if (typeof window !== "undefined" && window.location.search) {
          window.history.pushState({}, "", window.location.pathname);
        }
      }
    } catch {
      showNotice("Network error while deleting issue");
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

  /** Deduplicated publication list for the Upload modal quick-select chips. */
  const existingPublications = useMemo(() => {
    const seen = new Map<string, PublicationCategory>();
    for (const s of summaries) {
      if (!seen.has(s.publication)) {
        seen.set(s.publication, s.category);
      }
    }
    return Array.from(seen.entries()).map(([name, category]) => ({
      name,
      category,
    }));
  }, [summaries]);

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
          storageStatus={storageStatus}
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
            storageStatus={storageStatus}
            existingPublications={existingPublications}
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
        {statusToastEl}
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
        onSelectPage={handleSelectPage}
        onSelectSection={handleSelectSection}
        onZoomIn={() => handleZoomChange(zoom + 25)}
        onZoomOut={() => handleZoomChange(zoom - 25)}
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
          if (
            typeof window !== "undefined" &&
            window.location.search.includes("issue=")
          ) {
            window.history.pushState({}, "", window.location.pathname);
          }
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
          onCloseMobile={() => setSidebarOpen(false)}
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
            onZoomChange={handleZoomChange}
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
          storageStatus={storageStatus}
          existingPublications={existingPublications}
          onClose={() => setUploadOpen(false)}
          onEditionCreated={handleEditionCreated}
        />
      )}
      {statusToastEl}
    </div>
  );
}
