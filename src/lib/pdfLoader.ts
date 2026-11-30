import type { NewspaperPage, PdfTextBox } from "@/data/epaper";

const MAX_FULL_DIMENSION = 2400;
const TARGET_FULL_WIDTH = 1750;
const THUMB_WIDTH = 380;
const FULL_WEBP_QUALITY = 0.92;
const THUMB_WEBP_QUALITY = 0.78;

/** Generates a crisp downscaled WebP thumbnail from an already rendered canvas. */
function renderThumbnailFromCanvas(
  source: HTMLCanvasElement,
  thumbCanvas: HTMLCanvasElement
): string {
  const aspect = source.height / Math.max(1, source.width);
  thumbCanvas.width = Math.min(THUMB_WIDTH, source.width);
  thumbCanvas.height = Math.max(1, Math.round(thumbCanvas.width * aspect));

  const ctx = thumbCanvas.getContext("2d");
  if (!ctx) return "";
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, thumbCanvas.width, thumbCanvas.height);
  return thumbCanvas.toDataURL("image/webp", THUMB_WEBP_QUALITY);
}

/** Yields to the browser event loop so progress UI updates remain responsive. */
function yieldFrame(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/** Loads an image File into an ImageBitmap with an HTMLImageElement fallback. */
async function decodeImageSource(
  file: File
): Promise<{ width: number; height: number; source: CanvasImageSource; release: () => void }> {
  try {
    const bitmap = await createImageBitmap(file);
    return {
      width: bitmap.width,
      height: bitmap.height,
      source: bitmap,
      release: () => bitmap.close(),
    };
  } catch {
    const url = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Could not load image ${file.name}`));
      el.src = url;
    });
    return {
      width: img.naturalWidth,
      height: img.naturalHeight,
      source: img,
      release: () => URL.revokeObjectURL(url),
    };
  }
}

/**
 * Renders an uploaded PDF file into high-resolution WebP page images,
 * single-pass downscaled thumbnails, extracted plain text, and normalized
 * clickable text-box coordinates via pdfjs-dist.
 */
export async function loadPdfPages(
  file: File,
  sectionLabel: string,
  onProgress?: (current: number, total: number) => void
): Promise<NewspaperPage[]> {
  const pdfjsLib = await import("pdfjs-dist");
  pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const pages: NewspaperPage[] = [];
  const total = pdf.numPages;

  // Reuse two canvases across the entire document to keep peak GPU/heap RAM flat.
  const fullCanvas = document.createElement("canvas");
  const thumbCanvas = document.createElement("canvas");

  try {
    for (let pageIndex = 1; pageIndex <= total; pageIndex++) {
      onProgress?.(pageIndex, total);
      const page = await pdf.getPage(pageIndex);

      try {
        const unscaled = page.getViewport({ scale: 1 });
        const desiredScale = Math.max(
          1.8,
          Math.min(2.6, TARGET_FULL_WIDTH / Math.max(1, unscaled.width))
        );
        const clampedScale = Math.min(
          desiredScale,
          MAX_FULL_DIMENSION / Math.max(1, unscaled.width, unscaled.height)
        );
        const fullViewport = page.getViewport({ scale: clampedScale });

        fullCanvas.width = Math.max(1, Math.floor(fullViewport.width));
        fullCanvas.height = Math.max(1, Math.floor(fullViewport.height));
        const fullCtx = fullCanvas.getContext("2d");

        if (fullCtx) {
          await page.render({
            canvasContext: fullCtx,
            viewport: fullViewport,
            canvas: fullCanvas,
          }).promise;
        }

        const imageUrl = fullCanvas.toDataURL("image/webp", FULL_WEBP_QUALITY);
        const thumbnailUrl = renderThumbnailFromCanvas(fullCanvas, thumbCanvas);

        const textContent = await page.getTextContent();
        const textBoxes: PdfTextBox[] = [];
        const textChunks: string[] = [];

        for (let idx = 0; idx < textContent.items.length; idx++) {
          const item = textContent.items[idx];
          if (!("str" in item)) continue;
          const raw = item.str.trim();
          if (!raw) continue;

          textChunks.push(raw);

          const tx = pdfjsLib.Util.transform(
            fullViewport.transform,
            item.transform
          );
          const fontHeight = Math.hypot(tx[2], tx[3]) || 12;
          const boxWidth = Math.max(8, item.width * fullViewport.scale);
          const boxHeight = Math.max(8, fontHeight * 1.15);

          const leftPct = (tx[4] / fullViewport.width) * 100;
          const topPct = ((tx[5] - fontHeight) / fullViewport.height) * 100;
          const widthPct = (boxWidth / fullViewport.width) * 100;
          const heightPct = (boxHeight / fullViewport.height) * 100;

          if (
            leftPct >= -2 &&
            topPct >= -2 &&
            leftPct <= 102 &&
            topPct <= 102 &&
            widthPct > 0.2
          ) {
            textBoxes.push({
              id: `p${pageIndex}-tb${idx}`,
              text: raw,
              leftPct: Math.max(0, Math.min(99, leftPct)),
              topPct: Math.max(0, Math.min(99, topPct)),
              widthPct: Math.min(100 - Math.max(0, leftPct), widthPct),
              heightPct: Math.min(100 - Math.max(0, topPct), heightPct),
            });
          }
        }

        const extractedText = textChunks.join(" ").replace(/\s+/g, " ").trim();

        pages.push({
          id: `${file.name}-p${pageIndex}-${Date.now()}`,
          pageNumber: pageIndex,
          section: sectionLabel || "Uploaded",
          label: `Page ${String(pageIndex).padStart(2, "0")}`,
          kind: "uploaded",
          imageUrl,
          thumbnailUrl: thumbnailUrl || imageUrl,
          textBoxes,
          extractedText:
            extractedText ||
            "No embedded text layer found on this PDF page. View in Page mode.",
        });
      } finally {
        page.cleanup();
      }

      await yieldFrame();
    }
  } finally {
    fullCanvas.width = 0;
    fullCanvas.height = 0;
    thumbCanvas.width = 0;
    thumbCanvas.height = 0;
    await pdf.cleanup();
    await loadingTask.destroy();
  }

  return pages;
}

/**
 * Converts uploaded image files into crisp WebP NewspaperPage entries with
 * separate lightweight thumbnails so large images fit upload size limits cleanly.
 */
export async function loadImagePages(
  files: File[],
  sectionLabel: string,
  onProgress?: (current: number, total: number) => void
): Promise<NewspaperPage[]> {
  const sorted = [...files].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { numeric: true })
  );

  const fullCanvas = document.createElement("canvas");
  const thumbCanvas = document.createElement("canvas");
  const pages: NewspaperPage[] = [];

  try {
    for (let idx = 0; idx < sorted.length; idx++) {
      const file = sorted[idx];
      onProgress?.(idx + 1, sorted.length);

      const decoded = await decodeImageSource(file);
      try {
        const downscale = Math.min(
          1,
          MAX_FULL_DIMENSION / Math.max(1, decoded.width, decoded.height)
        );
        fullCanvas.width = Math.max(1, Math.round(decoded.width * downscale));
        fullCanvas.height = Math.max(1, Math.round(decoded.height * downscale));

        const ctx = fullCanvas.getContext("2d");
        if (ctx) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(
            decoded.source,
            0,
            0,
            fullCanvas.width,
            fullCanvas.height
          );
        }

        const imageUrl = fullCanvas.toDataURL("image/webp", FULL_WEBP_QUALITY);
        const thumbnailUrl = renderThumbnailFromCanvas(fullCanvas, thumbCanvas);

        pages.push({
          id: `${file.name}-img-${idx + 1}-${Date.now()}`,
          pageNumber: idx + 1,
          section: sectionLabel || "Uploaded",
          label: `Page ${String(idx + 1).padStart(2, "0")}`,
          kind: "uploaded",
          imageUrl,
          thumbnailUrl: thumbnailUrl || imageUrl,
          extractedText: `Image page ${idx + 1} (${file.name}).`,
        });
      } finally {
        decoded.release();
      }

      await yieldFrame();
    }
  } finally {
    fullCanvas.width = 0;
    fullCanvas.height = 0;
    thumbCanvas.width = 0;
    thumbCanvas.height = 0;
  }

  return pages;
}
