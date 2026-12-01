"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import type { WordSelectionTarget } from "@/components/WordLookupPopover";
import { normalizeLookupToken, type NewspaperPage } from "@/data/epaper";
import { getCachedPdfDocument } from "@/lib/pdfClientCache";

interface PdfVectorPageProps {
  pdfUrl: string;
  page: NewspaperPage;
  spreadMode?: boolean;
  zoom: number;
  onLookupWord: (target: WordSelectionTarget) => void;
}

/** Extracts the word under a single click/tap inside PDF.js's TextLayer spans. */
function getWordAndContextAtPoint(
  clientX: number,
  clientY: number
): { word: string; context: string } | null {
  const doc = document as Document & {
    caretPositionFromPoint?: (
      x: number,
      y: number
    ) => { offsetNode: Node; offset: number } | null;
  };

  let node: Node | null = null;
  let offset = 0;

  if (typeof doc.caretPositionFromPoint === "function") {
    const pos = doc.caretPositionFromPoint(clientX, clientY);
    if (pos) {
      node = pos.offsetNode;
      offset = pos.offset;
    }
  } else if (typeof document.caretRangeFromPoint === "function") {
    const range = document.caretRangeFromPoint(clientX, clientY);
    if (range) {
      node = range.startContainer;
      offset = range.startOffset;
    }
  }

  if (!node || node.nodeType !== Node.TEXT_NODE) return null;
  const text = node.textContent ?? "";
  if (!text.trim()) return null;

  let start = offset;
  let end = offset;
  while (start > 0 && !/\s/.test(text[start - 1])) start--;
  while (end < text.length && !/\s/.test(text[end])) end++;

  const rawWord = text.slice(start, end).trim();
  const clean = normalizeLookupToken(rawWord);
  if (!clean || clean.length < 2) return null;

  const spanContext = node.parentElement?.closest("span")?.textContent ?? text;
  return { word: clean, context: spanContext.trim() };
}

/**
 * Adobe-style progressive HiDPI vector PDF page renderer powered by PDF.js:
 * re-rasterizes vector outlines cleanly on zoom changes (up to 400%) with an
 * aligned transparent TextLayer for sharp text selection and dictionary lookup.
 */
export function PdfVectorPage({
  pdfUrl,
  page,
  spreadMode = false,
  zoom,
  onLookupWord,
}: PdfVectorPageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [debouncedZoom, setDebouncedZoom] = useState(zoom);
  const [dimensions, setDimensions] = useState<{
    width: number;
    height: number;
  }>({ width: 780, height: 1040 });
  const [rendering, setRendering] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  // Keep zooming buttery-smooth visually while debouncing heavy vector re-rasterization.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedZoom(zoom), 90);
    return () => clearTimeout(timer);
  }, [zoom]);

  useEffect(() => {
    let cancelled = false;
    let activeRenderTask: { cancel: () => void } | null = null;

    async function renderPage() {
      setError(null);
      setRendering(true);

      try {
        const [pdf, pdfjsLib] = await Promise.all([
          getCachedPdfDocument(pdfUrl),
          import("pdfjs-dist"),
        ]);
        if (cancelled) return;

        const pdfPage = await pdf.getPage(page.pageNumber);
        if (cancelled) {
          pdfPage.cleanup();
          return;
        }

        const unscaled = pdfPage.getViewport({ scale: 1 });
        const viewportAvail =
          typeof window !== "undefined" ? window.innerWidth : 1280;
        const baseCssWidth = spreadMode
          ? Math.min(560, Math.round(viewportAvail * 0.42))
          : Math.min(780, Math.max(300, viewportAvail - 32));

        const cssScale =
          (baseCssWidth / Math.max(1, unscaled.width)) * (debouncedZoom / 100);
        const cssViewport = pdfPage.getViewport({ scale: cssScale });

        setDimensions({
          width: Math.round(cssViewport.width),
          height: Math.round(cssViewport.height),
        });

        const canvas = canvasRef.current;
        const textLayerDiv = textLayerRef.current;
        if (!canvas || cancelled) {
          pdfPage.cleanup();
          return;
        }

        const rawDpr =
          typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
        // Cap pixel scale safely so mobile Safari/Chrome canvases never exceed GPU memory.
        const maxSafeRatio =
          4096 / Math.max(1, cssViewport.width, cssViewport.height);
        const dpr = Math.min(Math.max(1.5, rawDpr), Math.max(1, maxSafeRatio));

        canvas.width = Math.max(1, Math.floor(cssViewport.width * dpr));
        canvas.height = Math.max(1, Math.floor(cssViewport.height * dpr));

        const ctx = canvas.getContext("2d", { alpha: false });
        if (ctx) {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          const renderTask = pdfPage.render({
            canvasContext: ctx,
            viewport: cssViewport,
            transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
            canvas,
          });
          activeRenderTask = renderTask;
          await renderTask.promise;
        }

        if (cancelled) {
          pdfPage.cleanup();
          return;
        }

        if (textLayerDiv) {
          textLayerDiv.innerHTML = "";
          textLayerDiv.style.setProperty(
            "--total-scale-factor",
            String(cssScale)
          );
          const textLayer = new pdfjsLib.TextLayer({
            textContentSource: pdfPage.streamTextContent(),
            container: textLayerDiv,
            viewport: cssViewport,
          });
          await textLayer.render();
        }

        pdfPage.cleanup();
        if (!cancelled) setRendering(false);
      } catch (err) {
        if (cancelled) return;
        const name = (err as { name?: string })?.name;
        if (name === "RenderingCancelledException") return;
        setError("Could not load vector PDF page");
        setRendering(false);
      }
    }

    void renderPage();

    return () => {
      cancelled = true;
      try {
        activeRenderTask?.cancel();
      } catch {
        // Ignore cancellation race.
      }
    };
  }, [pdfUrl, page.pageNumber, spreadMode, debouncedZoom, retryToken]);

  // Keep CSS sizing responsive smoothly even between zoom ticks before debounce resolves.
  const previewRatio = zoom / debouncedZoom;
  const visualWidth = Math.round(dimensions.width * previewRatio);
  const visualHeight = Math.round(dimensions.height * previewRatio);

  function handleMouseUp(event: React.MouseEvent<HTMLDivElement>) {
    const selection = window.getSelection()?.toString().trim();
    if (selection && selection.length > 1) {
      onLookupWord({
        word: selection,
        context: selection,
        pageId: page.id,
        x: event.clientX,
        y: event.clientY,
      });
      return;
    }

    const hit = getWordAndContextAtPoint(event.clientX, event.clientY);
    if (hit) {
      onLookupWord({
        word: hit.word,
        context: hit.context,
        pageId: page.id,
        x: event.clientX,
        y: event.clientY,
      });
    }
  }

  return (
    <div
      ref={containerRef}
      onMouseUp={handleMouseUp}
      style={{ width: `${visualWidth}px`, height: `${visualHeight}px` }}
      className="relative overflow-hidden rounded-[4px] border border-[var(--hairline-strong)] bg-white shadow-[0_8px_24px_rgba(31,27,22,0.12)]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />

      <div
        ref={textLayerRef}
        aria-label="Vector PDF selectable text layer"
        style={
          previewRatio !== 1
            ? {
                transform: `scale(${previewRatio})`,
                transformOrigin: "0 0",
              }
            : undefined
        }
        className="textLayer"
      />

      {rendering && (
        <div
          aria-live="polite"
          className="pointer-events-none absolute right-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white/90 px-2.5 py-1 font-mono text-[11px] text-[#525252] shadow-sm backdrop-blur-sm"
        >
          <Loader2
            size={12}
            strokeWidth={1.75}
            className="animate-spin text-[var(--accent)]"
            aria-hidden="true"
          />
          <span>Rendering vector page {page.pageNumber}</span>
        </div>
      )}

      {error && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[var(--bg-card)] p-6 text-center text-[var(--text-secondary)]">
          <p className="text-[14px] font-medium text-[var(--text-primary)]">
            {error}
          </p>
          <button
            type="button"
            onClick={() => setRetryToken((t) => t + 1)}
            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-[var(--btn-primary-bg)] px-4 text-[13px] font-medium text-[var(--btn-primary-text)] hover:bg-[var(--btn-primary-hover)]"
          >
            <RefreshCw size={14} strokeWidth={1.5} aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}
    </div>
  );
}
