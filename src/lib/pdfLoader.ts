import type { NewspaperPage, PdfTextBox } from "@/data/epaper";

/**
 * Renders an uploaded PDF file into high-resolution page images, thumbnails,
 * extracted plain text, and normalized clickable text-box coordinates via pdfjs-dist.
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

  for (let pageIndex = 1; pageIndex <= total; pageIndex++) {
    onProgress?.(pageIndex, total);
    const page = await pdf.getPage(pageIndex);

    const fullViewport = page.getViewport({ scale: 1.8 });
    const fullCanvas = document.createElement("canvas");
    fullCanvas.width = Math.floor(fullViewport.width);
    fullCanvas.height = Math.floor(fullViewport.height);
    const fullCtx = fullCanvas.getContext("2d");

    if (fullCtx) {
      await page.render({
        canvasContext: fullCtx,
        viewport: fullViewport,
        canvas: fullCanvas,
      }).promise;
    }

    const thumbViewport = page.getViewport({ scale: 0.35 });
    const thumbCanvas = document.createElement("canvas");
    thumbCanvas.width = Math.floor(thumbViewport.width);
    thumbCanvas.height = Math.floor(thumbViewport.height);
    const thumbCtx = thumbCanvas.getContext("2d");

    if (thumbCtx) {
      await page.render({
        canvasContext: thumbCtx,
        viewport: thumbViewport,
        canvas: thumbCanvas,
      }).promise;
    }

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
      imageUrl: fullCanvas.toDataURL("image/webp", 0.9),
      thumbnailUrl: thumbCanvas.toDataURL("image/webp", 0.75),
      textBoxes,
      extractedText:
        extractedText ||
        "No embedded text layer found on this PDF page. View in Page mode.",
    });
  }

  return pages;
}

/** Converts uploaded image files into ordered NewspaperPage entries. */
export async function loadImagePages(
  files: File[],
  sectionLabel: string
): Promise<NewspaperPage[]> {
  const sorted = [...files].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { numeric: true })
  );

  const pages = await Promise.all(
    sorted.map(
      (file, idx) =>
        new Promise<NewspaperPage>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const url = typeof reader.result === "string" ? reader.result : "";
            resolve({
              id: `${file.name}-img-${idx + 1}-${Date.now()}`,
              pageNumber: idx + 1,
              section: sectionLabel || "Uploaded",
              label: `Page ${String(idx + 1).padStart(2, "0")}`,
              kind: "uploaded",
              imageUrl: url,
              thumbnailUrl: url,
              extractedText: `Image page ${idx + 1} (${file.name}).`,
            });
          };
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(file);
        })
    )
  );

  return pages;
}
