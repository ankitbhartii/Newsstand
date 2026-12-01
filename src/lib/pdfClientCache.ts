"use client";

import type { PDFDocumentProxy } from "pdfjs-dist";

const documentCache = new Map<string, Promise<PDFDocumentProxy>>();
const MAX_CACHED_DOCS = 4;

/**
 * Loads and caches a PDFDocumentProxy by URL using range requests
 * (Fast Web View) so navigating between pages never re-downloads the PDF.
 */
export async function getCachedPdfDocument(
  pdfUrl: string
): Promise<PDFDocumentProxy> {
  const existing = documentCache.get(pdfUrl);
  if (existing) {
    return existing;
  }

  const promise = (async () => {
    const pdfjsLib = await import("pdfjs-dist");
    pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

    const loadingTask = pdfjsLib.getDocument({
      url: pdfUrl,
      rangeChunkSize: 65536,
      disableAutoFetch: false,
      disableStream: false,
    });
    return loadingTask.promise;
  })();

  if (documentCache.size >= MAX_CACHED_DOCS) {
    const oldestKey = documentCache.keys().next().value;
    if (oldestKey) {
      const oldestPromise = documentCache.get(oldestKey);
      documentCache.delete(oldestKey);
      oldestPromise?.then((doc) => doc.cleanup()).catch(() => null);
    }
  }

  documentCache.set(pdfUrl, promise);
  promise.catch(() => {
    documentCache.delete(pdfUrl);
  });

  return promise;
}
