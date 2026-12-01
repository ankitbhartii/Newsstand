import type { NewspaperPage } from "@/data/epaper";

const MAX_IMAGE_DIMENSION = 2400;
const FULL_WEBP_QUALITY = 0.9;
const THUMB_WIDTH = 300;
const THUMB_WEBP_QUALITY = 0.72;

/** Generates a crisp downscaled WebP thumbnail Blob from an already rendered canvas. */
function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Canvas image encoding failed"));
      },
      mime,
      quality
    );
  });
}

function yieldFrame(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

async function decodeImageSource(file: File): Promise<{
  width: number;
  height: number;
  source: CanvasImageSource;
  release: () => void;
}> {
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

export interface PreparedPdfUpload {
  pdfFile: File;
  thumbnailBlobs: Array<{ pageNumber: number; blob: Blob }>;
  pages: NewspaperPage[];
}

export interface PreparedImagePage {
  page: NewspaperPage;
  imageBlob: Blob;
  thumbnailBlob: Blob;
}

/**
 * Fast mobile-safe PDF indexer: renders lightweight 300px WebP thumbnails and
 * extracts searchable plain text per page WITHOUT heavy full-page bitmap rendering,
 * since pages render directly as crisp vector graphics from the uploaded PDF.
 */
export async function inspectPdfForUpload(
  file: File,
  sectionLabel: string,
  onProgress?: (current: number, total: number) => void
): Promise<PreparedPdfUpload> {
  const pdfjsLib = await import("pdfjs-dist");
  pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const pages: NewspaperPage[] = [];
  const thumbnailBlobs: Array<{ pageNumber: number; blob: Blob }> = [];
  const total = pdf.numPages;

  const thumbCanvas = document.createElement("canvas");
  const stamp = Date.now();

  try {
    for (let pageIndex = 1; pageIndex <= total; pageIndex++) {
      onProgress?.(pageIndex, total);
      const page = await pdf.getPage(pageIndex);

      try {
        const unscaled = page.getViewport({ scale: 1 });
        const thumbScale = Math.min(
          0.6,
          THUMB_WIDTH / Math.max(1, unscaled.width)
        );
        const thumbViewport = page.getViewport({ scale: thumbScale });

        thumbCanvas.width = Math.max(1, Math.floor(thumbViewport.width));
        thumbCanvas.height = Math.max(1, Math.floor(thumbViewport.height));
        const thumbCtx = thumbCanvas.getContext("2d");

        if (thumbCtx) {
          await page.render({
            canvasContext: thumbCtx,
            viewport: thumbViewport,
            canvas: thumbCanvas,
          }).promise;
          const thumbBlob = await canvasToBlob(
            thumbCanvas,
            "image/webp",
            THUMB_WEBP_QUALITY
          );
          thumbnailBlobs.push({ pageNumber: pageIndex, blob: thumbBlob });
        }

        const textContent = await page.getTextContent();
        const textChunks: string[] = [];
        for (const item of textContent.items) {
          if ("str" in item) {
            const raw = item.str.trim();
            if (raw) textChunks.push(raw);
          }
        }
        const extractedText = textChunks.join(" ").replace(/\s+/g, " ").trim();

        pages.push({
          id: `${file.name}-p${pageIndex}-${stamp}`,
          pageNumber: pageIndex,
          section: sectionLabel || "General",
          label: `Page ${String(pageIndex).padStart(2, "0")}`,
          kind: "uploaded",
          extractedText:
            extractedText ||
            "No embedded text layer found on this PDF page.",
        });
      } finally {
        page.cleanup();
      }

      await yieldFrame();
    }
  } finally {
    thumbCanvas.width = 0;
    thumbCanvas.height = 0;
    await pdf.cleanup();
    await loadingTask.destroy();
  }

  return { pdfFile: file, thumbnailBlobs, pages };
}

/**
 * Converts uploaded image files into crisp WebP image & thumbnail Blobs ready
 * for direct Blob/multipart upload without base64 JSON inflation.
 */
export async function prepareImagePages(
  files: File[],
  sectionLabel: string,
  onProgress?: (current: number, total: number) => void
): Promise<PreparedImagePage[]> {
  const sorted = [...files].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { numeric: true })
  );

  const fullCanvas = document.createElement("canvas");
  const thumbCanvas = document.createElement("canvas");
  const results: PreparedImagePage[] = [];
  const stamp = Date.now();

  try {
    for (let idx = 0; idx < sorted.length; idx++) {
      const file = sorted[idx];
      onProgress?.(idx + 1, sorted.length);

      const decoded = await decodeImageSource(file);
      try {
        const downscale = Math.min(
          1,
          MAX_IMAGE_DIMENSION / Math.max(1, decoded.width, decoded.height)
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

        const aspect = fullCanvas.height / Math.max(1, fullCanvas.width);
        thumbCanvas.width = Math.min(THUMB_WIDTH, fullCanvas.width);
        thumbCanvas.height = Math.max(1, Math.round(thumbCanvas.width * aspect));
        const tCtx = thumbCanvas.getContext("2d");
        if (tCtx) {
          tCtx.imageSmoothingEnabled = true;
          tCtx.imageSmoothingQuality = "high";
          tCtx.drawImage(
            fullCanvas,
            0,
            0,
            thumbCanvas.width,
            thumbCanvas.height
          );
        }

        const [imageBlob, thumbnailBlob] = await Promise.all([
          canvasToBlob(fullCanvas, "image/webp", FULL_WEBP_QUALITY),
          canvasToBlob(thumbCanvas, "image/webp", THUMB_WEBP_QUALITY),
        ]);

        results.push({
          page: {
            id: `${file.name}-img-${idx + 1}-${stamp}`,
            pageNumber: idx + 1,
            section: sectionLabel || "General",
            label: `Page ${String(idx + 1).padStart(2, "0")}`,
            kind: "uploaded",
            extractedText: `Image page ${idx + 1} (${file.name}).`,
          },
          imageBlob,
          thumbnailBlob,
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

  return results;
}
