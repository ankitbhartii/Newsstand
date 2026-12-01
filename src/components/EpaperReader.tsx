"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { upload as uploadToVercelBlob } from "@vercel/blob/client";
import { AdminLoginModal } from "@/components/AdminLoginModal";
import { AdobePdfViewer } from "@/components/AdobePdfViewer";
import { ArticleView } from "@/components/ArticleView";
import { EditEditionModal } from "@/components/EditEditionModal";
import { HighlightsDrawer } from "@/components/HighlightsDrawer";
import { IssueSearchDrawer } from "@/components/IssueSearchDrawer";
import { NewsstandHome } from "@/components/NewsstandHome";
import { PageCanvas } from "@/components/PageCanvas";
import { ReaderToolbar, type ViewMode } from "@/components/ReaderToolbar";
import { ThumbnailRail } from "@/components/ThumbnailRail";
import {
  UploadEditionModal,
  type PreparedUploadSubmission,
} from "@/components/UploadEditionModal";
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
import { getCachedPdfDocument } from "@/lib/pdfClientCache";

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

  const maxZoom = activeEdition.pdfUrl ? 400 : 225;

  const handleZoomChange = useCallback(
    (nextZoom: number) => {
      const clamped = Math.max(75, Math.min(maxZoom, nextZoom));
      setZoom(clamped);
      if (clamped <= 100) {
        setPan({ x: 0, y: 0 });
      }
    },
    [maxZoom]
  );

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
        setZoom((z) => Math.min(maxZoom, z + 25));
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
  }, [handleNextPage, handlePrevPage, maxZoom, screen]);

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

  // Preload previous and next pages (vector PDF pages or bitmap URLs) for instant turns.
  useEffect(() => {
    if (screen !== "reader") return;
    if (activeEdition.pdfUrl) {
      getCachedPdfDocument(activeEdition.pdfUrl)
        .then((doc) => {
          const nextNum = currentPageIndex + 2;
          if (nextNum <= doc.numPages) {
            void doc.getPage(nextNum).catch(() => null);
          }
        })
        .catch(() => null);
      return;
    }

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
  }, [screen, currentPageIndex, pages, activeEdition.pdfUrl]);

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

  async function uploadBinaryAsset(
    editionId: string,
    fileName: string,
    blobOrFile: Blob,
    onProgress?: (pct: number) => void
  ): Promise<string> {
    if (storageStatus?.provider === "vercel-blob") {
      const result = await uploadToVercelBlob(
        `assets/${editionId}/${fileName}`,
        blobOrFile,
        {
          access: "public",
          handleUploadUrl: "/api/editions/blob-upload",
          multipart: blobOrFile.size > 4_000_000,
          onUploadProgress: onProgress
            ? (evt) => onProgress(Math.round(evt.percentage))
            : undefined,
        }
      );
      return result.url;
    }

    const formData = new FormData();
    formData.append("editionId", editionId);
    formData.append("fileName", fileName);
    formData.append("file", blobOrFile, fileName);

    const res = await fetch("/api/editions/binary", {
      method: "POST",
      body: formData,
    });
    const text = await res.text();
    let json: { url?: string; error?: string } = {};
    try {
      json = JSON.parse(text) as { url?: string; error?: string };
    } catch {
      throw new Error(`HTTP ${res.status}: ${text.slice(0, 120)}`);
    }
    if (!res.ok || !json.url) {
      throw new Error(json.error || `Failed uploading ${fileName}`);
    }
    return json.url;
  }

  async function handleEditionCreated(
    payload: PreparedUploadSubmission,
    onUploadProgress?: (message: string) => void
  ) {
    if (!isAdmin) {
      throw new Error("Admin authentication required");
    }

    const { edition: newEdition, pdfFile, thumbnailBlobs, imageAssets } = payload;
    const resolvedPages: NewspaperPage[] = [...newEdition.pages];
    let pdfUrl = newEdition.pdfUrl;

    if (pdfFile) {
      onUploadProgress?.("Uploading PDF file...");
      pdfUrl = await uploadBinaryAsset(
        newEdition.id,
        "source.pdf",
        pdfFile,
        (pct) => onUploadProgress?.(`Uploading PDF (${pct}%)...`)
      );
    }

    if (thumbnailBlobs && thumbnailBlobs.length > 0) {
      const thumbUrlByPage = new Map<number, string>();
      for (let i = 0; i < thumbnailBlobs.length; i += 4) {
        const batch = thumbnailBlobs.slice(i, i + 4);
        onUploadProgress?.(
          `Uploading thumbnails ${Math.min(i + batch.length, thumbnailBlobs.length)} of ${thumbnailBlobs.length}...`
        );
        await Promise.all(
          batch.map(async (item) => {
            const url = await uploadBinaryAsset(
              newEdition.id,
              `thumb-${item.pageNumber}.webp`,
              item.blob
            );
            thumbUrlByPage.set(item.pageNumber, url);
          })
        );
      }
      for (let i = 0; i < resolvedPages.length; i++) {
        const url = thumbUrlByPage.get(resolvedPages[i].pageNumber);
        if (url) resolvedPages[i] = { ...resolvedPages[i], thumbnailUrl: url };
      }
    }

    if (imageAssets && imageAssets.length > 0) {
      const urlsByPage = new Map<
        number,
        { imageUrl: string; thumbnailUrl: string }
      >();
      for (let i = 0; i < imageAssets.length; i += 2) {
        const batch = imageAssets.slice(i, i + 2);
        onUploadProgress?.(
          `Uploading pages ${i + 1}–${Math.min(i + batch.length, imageAssets.length)} of ${imageAssets.length}...`
        );
        await Promise.all(
          batch.map(async (item) => {
            const [imageUrl, thumbnailUrl] = await Promise.all([
              uploadBinaryAsset(
                newEdition.id,
                `page-${item.pageNumber}.webp`,
                item.imageBlob
              ),
              uploadBinaryAsset(
                newEdition.id,
                `thumb-${item.pageNumber}.webp`,
                item.thumbnailBlob
              ),
            ]);
            urlsByPage.set(item.pageNumber, { imageUrl, thumbnailUrl });
          })
        );
      }
      for (let i = 0; i < resolvedPages.length; i++) {
        const urls = urlsByPage.get(resolvedPages[i].pageNumber);
        if (urls) {
          resolvedPages[i] = {
            ...resolvedPages[i],
            imageUrl: urls.imageUrl,
            thumbnailUrl: urls.thumbnailUrl,
          };
        }
      }
    }

    const totalPages = resolvedPages.length;
    const resolvedBytes = resolvedPages.reduce(
      (sum, p) => sum + estimatePageBytes(p, false),
      0
    );

    const editionToSave: NewspaperEdition = {
      ...newEdition,
      pdfUrl,
      pages: resolvedPages,
    };

    let storedEdition: NewspaperEdition;

    if (resolvedBytes < MAX_UPLOAD_CHUNK_BYTES) {
      onUploadProgress?.("Publishing issue...");
      const saveRes = await encryptedFetchJson<{
        edition?: NewspaperEdition;
        error?: string;
      }>("/api/editions", {
        method: "POST",
        body: { edition: editionToSave },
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
        body: { edition: { ...editionToSave, pages: [] } },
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
            `Finalizing search index ${fromPage}–${toPage} of ${totalPages}...`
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
    if (activeEdition.pdfUrl) {
      const link = document.createElement("a");
      link.href = activeEdition.pdfUrl;
      link.target = "_blank";
      link.download = `${activeEdition.publication
        .toLowerCase()
        .replace(/\s+/g, "-")}-${selectedDate}.pdf`;
      link.click();
      return;
    }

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
        maxZoom={maxZoom}
        viewMode={viewMode}
        hasPdfUrl={Boolean(activeEdition.pdfUrl)}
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

        {viewMode === "adobe" && activeEdition.pdfUrl ? (
          <AdobePdfViewer
            pdfUrl={activeEdition.pdfUrl}
            fileName={`${activeEdition.publication} - ${activeEdition.date}.pdf`}
            currentPageNumber={currentPage?.pageNumber ?? 1}
            onBackToVector={() => setViewMode("page")}
          />
        ) : viewMode === "page" ? (
          <PageCanvas
            pages={pages}
            pdfUrl={activeEdition.pdfUrl}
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
