"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { BroadsheetPage } from "@/components/BroadsheetPage";
import { PdfVectorPage } from "@/components/PdfVectorPage";
import type { WordSelectionTarget } from "@/components/WordLookupPopover";
import type {
  NewspaperArticle,
  NewspaperPage,
  ReaderHighlight,
} from "@/data/epaper";

interface PageCanvasProps {
  pages: NewspaperPage[];
  pdfUrl?: string;
  currentPageIndex: number;
  publicationName: string;
  editionName: string;
  date: string;
  zoom: number;
  pan: { x: number; y: number };
  spreadMode: boolean;
  clipMode: boolean;
  selectedArticleId: string | null;
  activeLookupPageId: string | null;
  activeLookupWord: string | null;
  highlights: ReaderHighlight[];
  onPanChange: (next: { x: number; y: number }) => void;
  onZoomChange: (nextZoom: number) => void;
  onPrevPage: () => void;
  onNextPage: () => void;
  onSelectArticle: (article: NewspaperArticle) => void;
  onLookupWord: (target: WordSelectionTarget) => void;
  onClipComplete: () => void;
}

interface ClipRect {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

/**
 * Zoomable, pannable reading viewport supporting Adobe-style HiDPI vector PDF pages,
 * single/spread views, zoom-aware PNG region clipping, and mobile touch gestures.
 */
export function PageCanvas({
  pages,
  pdfUrl,
  currentPageIndex,
  publicationName,
  editionName,
  date,
  zoom,
  pan,
  spreadMode,
  clipMode,
  selectedArticleId,
  activeLookupPageId,
  activeLookupWord,
  highlights,
  onPanChange,
  onZoomChange,
  onPrevPage,
  onNextPage,
  onSelectArticle,
  onLookupWord,
  onClipComplete,
}: PageCanvasProps) {
  const [dragging, setDragging] = useState(false);
  const [isPinching, setIsPinching] = useState(false);
  const [clipRect, setClipRect] = useState<ClipRect | null>(null);
  const [clipToast, setClipToast] = useState<string | null>(null);

  const scrollerRef = useRef<HTMLDivElement>(null);
  const primaryWrapperRef = useRef<HTMLDivElement>(null);
  const dragOrigin = useRef<{
    x: number;
    y: number;
    scrollLeft: number;
    scrollTop: number;
  } | null>(null);
  const touchSwipeStart = useRef<{ x: number; y: number } | null>(null);
  const pinchStartDistance = useRef<number | null>(null);
  const pinchStartZoom = useRef<number>(zoom);

  const primaryPage = pages[currentPageIndex];
  const secondaryPage =
    spreadMode && currentPageIndex + 1 < pages.length
      ? pages[currentPageIndex + 1]
      : null;

  const isVectorPdf = Boolean(pdfUrl && primaryPage?.kind === "uploaded");
  const maxZoom = isVectorPdf ? 400 : 225;

  function getUnscaledPointerPoint(event: React.PointerEvent<HTMLDivElement>) {
    const el = primaryWrapperRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const visualScaleX = rect.width / Math.max(1, el.offsetWidth);
    const visualScaleY = rect.height / Math.max(1, el.offsetHeight);
    const x = Math.max(
      0,
      Math.min(el.offsetWidth, (event.clientX - rect.left) / visualScaleX)
    );
    const y = Math.max(
      0,
      Math.min(el.offsetHeight, (event.clientY - rect.top) / visualScaleY)
    );
    return { x, y };
  }

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (clipMode) {
      const point = getUnscaledPointerPoint(event);
      if (point) {
        setClipRect({
          startX: point.x,
          startY: point.y,
          endX: point.x,
          endY: point.y,
        });
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      return;
    }

    if (zoom <= 100) return;
    if ((event.target as HTMLElement).closest("button, [role='button']")) return;
    // Allow text selection inside vector PDF text layer unless dragging empty canvas or holding Shift.
    if (
      isVectorPdf &&
      (event.target as HTMLElement).closest(".textLayer") &&
      !event.shiftKey
    ) {
      return;
    }

    setDragging(true);
    dragOrigin.current = {
      x: event.clientX - pan.x,
      y: event.clientY - pan.y,
      scrollLeft:
        (scrollerRef.current?.scrollLeft ?? 0) + event.clientX,
      scrollTop: (scrollerRef.current?.scrollTop ?? 0) + event.clientY,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (clipMode && clipRect) {
      const point = getUnscaledPointerPoint(event);
      if (point) {
        setClipRect((prev) =>
          prev ? { ...prev, endX: point.x, endY: point.y } : null
        );
      }
      return;
    }

    if (!dragging || !dragOrigin.current) return;
    if (isVectorPdf && scrollerRef.current) {
      scrollerRef.current.scrollLeft =
        dragOrigin.current.scrollLeft - event.clientX;
      scrollerRef.current.scrollTop =
        dragOrigin.current.scrollTop - event.clientY;
    } else {
      onPanChange({
        x: event.clientX - dragOrigin.current.x,
        y: event.clientY - dragOrigin.current.y,
      });
    }
  }

  function notifyClipToast(message: string) {
    setClipToast(message);
    setTimeout(() => setClipToast(null), 2200);
  }

  async function exportClippedRegion(rect: ClipRect) {
    const el = primaryWrapperRef.current;
    if (!el || !primaryPage) return;

    const left = Math.min(rect.startX, rect.endX);
    const top = Math.min(rect.startY, rect.endY);
    const width = Math.abs(rect.endX - rect.startX);
    const height = Math.abs(rect.endY - rect.startY);

    if (width < 20 || height < 20) return;

    const sourceCanvas = el.querySelector("canvas");
    const sourceImg = el.querySelector("img");

    if (sourceCanvas && sourceCanvas.width > 0) {
      const scaleX = sourceCanvas.width / Math.max(1, el.offsetWidth);
      const scaleY = sourceCanvas.height / Math.max(1, el.offsetHeight);
      const outCanvas = document.createElement("canvas");
      outCanvas.width = Math.max(1, Math.round(width * scaleX));
      outCanvas.height = Math.max(1, Math.round(height * scaleY));
      const ctx = outCanvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(
          sourceCanvas,
          left * scaleX,
          top * scaleY,
          width * scaleX,
          height * scaleY,
          0,
          0,
          outCanvas.width,
          outCanvas.height
        );
        const link = document.createElement("a");
        link.href = outCanvas.toDataURL("image/png");
        link.download = `${publicationName
          .toLowerCase()
          .replace(/\s+/g, "-")}-p${primaryPage.pageNumber}-clip.png`;
        link.click();
        notifyClipToast("Vector clipping downloaded");
      }
      return;
    }

    if (!sourceImg || !sourceImg.complete || sourceImg.naturalWidth === 0) {
      notifyClipToast("Clipping works on uploaded PDF/image pages");
      return;
    }

    const scaleX = sourceImg.naturalWidth / Math.max(1, el.offsetWidth);
    const scaleY = sourceImg.naturalHeight / Math.max(1, el.offsetHeight);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scaleX));
    canvas.height = Math.max(1, Math.round(height * scaleY));
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const cropX = left * scaleX;
    const cropY = top * scaleY;
    const cropW = width * scaleX;
    const cropH = height * scaleY;

    let dataUrl = "";
    try {
      ctx.drawImage(
        sourceImg,
        cropX,
        cropY,
        cropW,
        cropH,
        0,
        0,
        canvas.width,
        canvas.height
      );
      dataUrl = canvas.toDataURL("image/png");
    } catch {
      try {
        const res = await fetch(sourceImg.src, { mode: "cors" });
        const blob = await res.blob();
        const bitmap = await createImageBitmap(blob);
        try {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(
            bitmap,
            cropX,
            cropY,
            cropW,
            cropH,
            0,
            0,
            canvas.width,
            canvas.height
          );
          dataUrl = canvas.toDataURL("image/png");
        } finally {
          bitmap.close();
        }
      } catch {
        notifyClipToast("Could not export clipping from cross-origin image");
        return;
      }
    }

    if (!dataUrl) return;
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `${publicationName
      .toLowerCase()
      .replace(/\s+/g, "-")}-p${primaryPage.pageNumber}-clip.png`;
    link.click();
    notifyClipToast("Clipping downloaded");
  }

  function handlePointerUp() {
    if (clipMode && clipRect) {
      void exportClippedRegion(clipRect);
      setClipRect(null);
      onClipComplete();
      return;
    }
    setDragging(false);
    dragOrigin.current = null;
  }

  function handleWheel(event: React.WheelEvent<HTMLDivElement>) {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    const delta = event.deltaY < 0 ? 15 : -15;
    onZoomChange(Math.max(75, Math.min(maxZoom, zoom + delta)));
  }

  function handleDoubleClick(event: React.MouseEvent<HTMLDivElement>) {
    if (clipMode) return;
    if ((event.target as HTMLElement).closest("button, [role='button']")) return;
    if (zoom > 105) {
      onZoomChange(100);
      onPanChange({ x: 0, y: 0 });
    } else {
      onZoomChange(150);
    }
  }

  function handleTouchStart(event: React.TouchEvent<HTMLDivElement>) {
    if (event.touches.length === 2) {
      const dx = event.touches[0].clientX - event.touches[1].clientX;
      const dy = event.touches[0].clientY - event.touches[1].clientY;
      pinchStartDistance.current = Math.hypot(dx, dy);
      pinchStartZoom.current = zoom;
      setIsPinching(true);
      touchSwipeStart.current = null;
    } else if (event.touches.length === 1 && zoom <= 100 && !clipMode) {
      touchSwipeStart.current = {
        x: event.touches[0].clientX,
        y: event.touches[0].clientY,
      };
    }
  }

  function handleTouchMove(event: React.TouchEvent<HTMLDivElement>) {
    if (event.touches.length === 2 && pinchStartDistance.current) {
      const dx = event.touches[0].clientX - event.touches[1].clientX;
      const dy = event.touches[0].clientY - event.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const ratio = dist / pinchStartDistance.current;
      const nextZoom = Math.max(
        75,
        Math.min(maxZoom, Math.round((pinchStartZoom.current * ratio) / 5) * 5)
      );
      onZoomChange(nextZoom);
    }
  }

  function handleTouchEnd(event: React.TouchEvent<HTMLDivElement>) {
    pinchStartDistance.current = null;
    setIsPinching(false);
    if (touchSwipeStart.current && event.changedTouches.length === 1) {
      const dx = event.changedTouches[0].clientX - touchSwipeStart.current.x;
      const dy = event.changedTouches[0].clientY - touchSwipeStart.current.y;
      const selection = window.getSelection()?.toString().trim();
      if (
        !selection &&
        Math.abs(dx) > 64 &&
        Math.abs(dx) > Math.abs(dy) * 1.5
      ) {
        if (dx < 0) {
          onNextPage();
        } else {
          onPrevPage();
        }
      }
      touchSwipeStart.current = null;
    }
  }

  if (!primaryPage) {
    return null;
  }

  const cssScale = isVectorPdf ? 1 : zoom / 100;
  const clipBoxStyle = clipRect
    ? {
        left: `${Math.min(clipRect.startX, clipRect.endX)}px`,
        top: `${Math.min(clipRect.startY, clipRect.endY)}px`,
        width: `${Math.abs(clipRect.endX - clipRect.startX)}px`,
        height: `${Math.abs(clipRect.endY - clipRect.startY)}px`,
      }
    : null;

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden">
      <button
        type="button"
        onClick={onPrevPage}
        disabled={currentPageIndex === 0}
        aria-label="Previous page"
        className="absolute left-4 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--hairline-strong)] bg-[var(--bg-card)]/90 text-[var(--text-secondary)] shadow-[var(--shadow-card)] backdrop-blur-sm transition-[color,background-color] duration-150 hover:text-[var(--text-primary)] disabled:pointer-events-none disabled:opacity-30 md:inline-flex"
      >
        <ChevronLeft size={18} strokeWidth={1.5} aria-hidden="true" />
      </button>

      <div
        ref={scrollerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onDoubleClick={handleDoubleClick}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{ touchAction: clipMode || zoom > 100 ? "none" : "pan-y" }}
        className={`subtle-scrollbar relative flex-1 overflow-auto bg-[var(--bg-raised)] p-4 sm:p-8 ${
          clipMode
            ? "cursor-crosshair select-none"
            : !isVectorPdf && zoom > 100
              ? dragging
                ? "cursor-grabbing"
                : "cursor-grab"
              : "cursor-default"
        }`}
      >
        {clipMode && (
          <div className="pointer-events-none fixed left-1/2 top-28 z-30 -translate-x-1/2 rounded-[8px] border border-[var(--accent)] bg-[var(--bg-card)] px-3 py-1.5 font-mono text-[12px] text-[var(--accent)] shadow-[var(--shadow-card)]">
            Drag across any region to save a PNG clipping
          </div>
        )}

        {clipToast && (
          <div
            role="status"
            aria-live="polite"
            className="animate-craft-rise pointer-events-none fixed bottom-6 left-1/2 z-30 -translate-x-1/2 rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--bg-card)] px-4 py-2 text-[13px] text-[var(--text-primary)] shadow-[var(--shadow-card)]"
          >
            {clipToast}
          </div>
        )}

        <div className="mx-auto flex min-h-full w-fit items-start justify-center pb-8">
          <div
            style={
              isVectorPdf
                ? undefined
                : {
                    transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${cssScale})`,
                    transformOrigin: "top center",
                  }
            }
            className={`flex items-start gap-6 ${
              !isVectorPdf
                ? dragging || isPinching
                  ? "will-change-transform"
                  : "will-change-transform transition-transform duration-150 [transition-timing-function:var(--ease-craft)]"
                : ""
            }`}
          >
            <div ref={primaryWrapperRef} className="relative">
              {isVectorPdf && pdfUrl ? (
                <PdfVectorPage
                  pdfUrl={pdfUrl}
                  page={primaryPage}
                  spreadMode={Boolean(secondaryPage)}
                  zoom={zoom}
                  onLookupWord={onLookupWord}
                />
              ) : (
                <BroadsheetPage
                  page={primaryPage}
                  publicationName={publicationName}
                  editionName={editionName}
                  date={date}
                  spreadMode={Boolean(secondaryPage)}
                  selectedArticleId={selectedArticleId}
                  activeLookupWord={
                    activeLookupPageId === primaryPage.id
                      ? activeLookupWord
                      : null
                  }
                  highlights={highlights}
                  onSelectArticle={onSelectArticle}
                  onLookupWord={onLookupWord}
                />
              )}
              {clipBoxStyle && (
                <div
                  style={clipBoxStyle}
                  className="pointer-events-none absolute z-20 border-2 border-[var(--accent)] bg-[var(--accent-soft)]"
                />
              )}
            </div>
            {secondaryPage && (
              <div>
                {isVectorPdf && pdfUrl ? (
                  <PdfVectorPage
                    pdfUrl={pdfUrl}
                    page={secondaryPage}
                    spreadMode
                    zoom={zoom}
                    onLookupWord={onLookupWord}
                  />
                ) : (
                  <BroadsheetPage
                    page={secondaryPage}
                    publicationName={publicationName}
                    editionName={editionName}
                    date={date}
                    spreadMode
                    selectedArticleId={selectedArticleId}
                    activeLookupWord={
                      activeLookupPageId === secondaryPage.id
                        ? activeLookupWord
                        : null
                    }
                    highlights={highlights}
                    onSelectArticle={onSelectArticle}
                    onLookupWord={onLookupWord}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onNextPage}
        disabled={currentPageIndex >= pages.length - 1}
        aria-label="Next page"
        className="absolute right-5 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--hairline-strong)] bg-[var(--bg-card)]/90 text-[var(--text-secondary)] shadow-[var(--shadow-card)] backdrop-blur-sm transition-[color,background-color] duration-150 hover:text-[var(--text-primary)] disabled:pointer-events-none disabled:opacity-30 md:inline-flex"
      >
        <ChevronRight size={18} strokeWidth={1.5} aria-hidden="true" />
      </button>
    </div>
  );
}
