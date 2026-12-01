import fs from "node:fs/promises";
import path from "node:path";
import { del, list, put } from "@vercel/blob";
import {
  buildEditionSummary,
  type EditionMetadataPatch,
  type EditionSummary,
  type NewspaperEdition,
  type NewspaperPage,
  type ServerStorageStatus,
} from "@/data/epaper";

export type { EditionMetadataPatch, EditionSummary, ServerStorageStatus };

const DATA_ROOT =
  process.env.VERCEL === "1"
    ? path.join("/tmp", "epaper-data")
    : path.join(process.cwd(), "data");
const EDITIONS_DIR = path.join(DATA_ROOT, "editions");
const SUMMARIES_DIR = path.join(DATA_ROOT, "summaries");
const ASSETS_DIR = path.join(DATA_ROOT, "assets");

const useVercelBlob = Boolean(
  process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID
);

/** Reports whether uploads use durable storage or ephemeral Vercel /tmp disk. */
export function getServerStorageStatus(): ServerStorageStatus {
  if (useVercelBlob) {
    return { persistent: true, provider: "vercel-blob" };
  }
  if (process.env.VERCEL === "1") {
    return { persistent: false, provider: "vercel-tmp-ephemeral" };
  }
  return { persistent: true, provider: "local-disk" };
}

function sanitizeId(rawId: string): string {
  return rawId.replace(/[^a-zA-Z0-9_-]/g, "");
}

async function ensureDirs(): Promise<void> {
  await Promise.all([
    fs.mkdir(EDITIONS_DIR, { recursive: true }),
    fs.mkdir(SUMMARIES_DIR, { recursive: true }),
    fs.mkdir(ASSETS_DIR, { recursive: true }),
  ]);
}

function decodeDataUrl(dataUrl: string): {
  ext: string;
  mime: string;
  buffer: Buffer;
} | null {
  const match = /^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/.exec(dataUrl);
  if (!match) return null;
  const subtype = match[1].toLowerCase();
  const ext =
    subtype === "jpeg" ? "jpg" : subtype.replace(/[^a-z0-9]/g, "") || "webp";
  return {
    ext,
    mime: `image/${subtype}`,
    buffer: Buffer.from(match[2], "base64"),
  };
}

async function storePageAssets(
  safeId: string,
  pages: NewspaperPage[]
): Promise<NewspaperPage[]> {
  if (!useVercelBlob) {
    await ensureDirs();
    const editionAssetDir = path.join(ASSETS_DIR, safeId);
    await fs.mkdir(editionAssetDir, { recursive: true });

    return Promise.all(
      pages.map(async (page) => {
        let imageUrl = page.imageUrl;
        let thumbnailUrl = page.thumbnailUrl;

        if (imageUrl && imageUrl.startsWith("data:image/")) {
          const decoded = decodeDataUrl(imageUrl);
          if (decoded) {
            const fileName = `page-${page.pageNumber}.${decoded.ext}`;
            await fs.writeFile(
              path.join(editionAssetDir, fileName),
              decoded.buffer
            );
            imageUrl = `/api/assets/${safeId}/${fileName}`;
          }
        }

        if (thumbnailUrl && thumbnailUrl.startsWith("data:image/")) {
          const decoded = decodeDataUrl(thumbnailUrl);
          if (decoded) {
            const fileName = `thumb-${page.pageNumber}.${decoded.ext}`;
            await fs.writeFile(
              path.join(editionAssetDir, fileName),
              decoded.buffer
            );
            thumbnailUrl = `/api/assets/${safeId}/${fileName}`;
          }
        }

        return { ...page, imageUrl, thumbnailUrl };
      })
    );
  }

  return Promise.all(
    pages.map(async (page) => {
      let imageUrl = page.imageUrl;
      let thumbnailUrl = page.thumbnailUrl;

      if (imageUrl && imageUrl.startsWith("data:image/")) {
        const decoded = decodeDataUrl(imageUrl);
        if (decoded) {
          const blob = await put(
            `assets/${safeId}/page-${page.pageNumber}.${decoded.ext}`,
            decoded.buffer,
            {
              access: "public",
              allowOverwrite: true,
              contentType: decoded.mime,
              cacheControlMaxAge: 60 * 60 * 24 * 365,
            }
          );
          imageUrl = blob.url;
        }
      }

      if (thumbnailUrl && thumbnailUrl.startsWith("data:image/")) {
        const decoded = decodeDataUrl(thumbnailUrl);
        if (decoded) {
          const blob = await put(
            `assets/${safeId}/thumb-${page.pageNumber}.${decoded.ext}`,
            decoded.buffer,
            {
              access: "public",
              allowOverwrite: true,
              contentType: decoded.mime,
              cacheControlMaxAge: 60 * 60 * 24 * 365,
            }
          );
          thumbnailUrl = blob.url;
        }
      }

      return { ...page, imageUrl, thumbnailUrl };
    })
  );
}

/** Stores page image and thumbnail binaries and returns their permanent URLs. */
export async function storeServerPageAssets(
  editionId: string,
  pages: NewspaperPage[]
): Promise<NewspaperPage[]> {
  const safeId = sanitizeId(editionId) || `uploaded-${Date.now()}`;
  return storePageAssets(safeId, pages);
}

/**
 * Persists the full edition JSON alongside a ~1KB companion summary index
 * so Newsstand home loads never download multi-megabyte textBox payloads.
 */
async function saveEditionJson(edition: NewspaperEdition): Promise<void> {
  const safeId = sanitizeId(edition.id);
  const summary = buildEditionSummary(edition, true);

  if (useVercelBlob) {
    await Promise.all([
      put(`editions/${safeId}.json`, JSON.stringify(edition), {
        access: "public",
        allowOverwrite: true,
        contentType: "application/json",
        cacheControlMaxAge: 60,
      }),
      put(`summaries/${safeId}.json`, JSON.stringify(summary), {
        access: "public",
        allowOverwrite: true,
        contentType: "application/json",
        cacheControlMaxAge: 60,
      }),
    ]);
    return;
  }

  await ensureDirs();
  await Promise.all([
    fs.writeFile(
      path.join(EDITIONS_DIR, `${safeId}.json`),
      JSON.stringify(edition),
      "utf8"
    ),
    fs.writeFile(
      path.join(SUMMARIES_DIR, `${safeId}.json`),
      JSON.stringify(summary),
      "utf8"
    ),
  ]);
}

/** Reads a single full edition from Vercel Blob or local disk by ID. */
export async function getServerEdition(
  id: string
): Promise<NewspaperEdition | null> {
  const safeId = sanitizeId(id);
  if (!safeId) return null;

  if (useVercelBlob) {
    try {
      const { blobs } = await list({ prefix: `editions/${safeId}.json` });
      const exact = blobs.find(
        (b) => b.pathname === `editions/${safeId}.json`
      );
      if (!exact) return null;
      const res = await fetch(exact.url, { cache: "no-store" });
      if (!res.ok) return null;
      return (await res.json()) as NewspaperEdition;
    } catch {
      return null;
    }
  }

  try {
    const content = await fs.readFile(
      path.join(EDITIONS_DIR, `${safeId}.json`),
      "utf8"
    );
    return JSON.parse(content) as NewspaperEdition;
  } catch {
    return null;
  }
}

/**
 * Reads lightweight summaries of all stored editions from the compact summary
 * index, transparently backfilling any legacy editions that predate summaries/.
 */
export async function listServerEditionSummaries(): Promise<EditionSummary[]> {
  if (useVercelBlob) {
    try {
      const [summaryList, editionList] = await Promise.all([
        list({ prefix: "summaries/" }),
        list({ prefix: "editions/" }),
      ]);

      const summaryMap = new Map<string, string>();
      for (const b of summaryList.blobs) {
        if (b.pathname.endsWith(".json")) {
          const id = b.pathname
            .replace(/^summaries\//, "")
            .replace(/\.json$/, "");
          summaryMap.set(id, b.url);
        }
      }

      const fetchSummaryJobs: Array<Promise<EditionSummary | null>> = [];

      for (const [, url] of summaryMap) {
        fetchSummaryJobs.push(
          fetch(url, { cache: "no-store" })
            .then(async (res) =>
              res.ok ? ((await res.json()) as EditionSummary) : null
            )
            .catch(() => null)
        );
      }

      // Backfill legacy editions that don't yet have a companion summary blob.
      for (const b of editionList.blobs) {
        if (!b.pathname.endsWith(".json")) continue;
        const id = b.pathname
          .replace(/^editions\//, "")
          .replace(/\.json$/, "");
        if (summaryMap.has(id)) continue;

        fetchSummaryJobs.push(
          fetch(b.url, { cache: "no-store" })
            .then(async (res) => {
              if (!res.ok) return null;
              const ed = (await res.json()) as NewspaperEdition;
              const summary = buildEditionSummary(ed, true);
              await put(`summaries/${id}.json`, JSON.stringify(summary), {
                access: "public",
                allowOverwrite: true,
                contentType: "application/json",
              }).catch(() => null);
              return summary;
            })
            .catch(() => null)
        );
      }

      const summaries = await Promise.all(fetchSummaryJobs);
      return summaries
        .filter((item): item is EditionSummary => item !== null)
        .sort((a, b) => b.date.localeCompare(a.date));
    } catch {
      return [];
    }
  }

  try {
    await ensureDirs();
    const [summaryFiles, editionFiles] = await Promise.all([
      fs.readdir(SUMMARIES_DIR),
      fs.readdir(EDITIONS_DIR),
    ]);

    const summarySet = new Set(summaryFiles.filter((f) => f.endsWith(".json")));
    const readJobs: Array<Promise<EditionSummary | null>> = [];

    for (const file of summarySet) {
      readJobs.push(
        fs
          .readFile(path.join(SUMMARIES_DIR, file), "utf8")
          .then((txt) => JSON.parse(txt) as EditionSummary)
          .catch(() => null)
      );
    }

    for (const file of editionFiles) {
      if (!file.endsWith(".json") || summarySet.has(file)) continue;
      readJobs.push(
        fs
          .readFile(path.join(EDITIONS_DIR, file), "utf8")
          .then(async (txt) => {
            const ed = JSON.parse(txt) as NewspaperEdition;
            const summary = buildEditionSummary(ed, true);
            await fs
              .writeFile(
                path.join(SUMMARIES_DIR, file),
                JSON.stringify(summary),
                "utf8"
              )
              .catch(() => null);
            return summary;
          })
          .catch(() => null)
      );
    }

    const summaries = await Promise.all(readJobs);
    return summaries
      .filter((item): item is EditionSummary => item !== null)
      .sort((a, b) => b.date.localeCompare(a.date));
  } catch {
    return [];
  }
}

/** Persists a new edition (metadata + any initial pages). */
export async function writeServerEdition(
  edition: NewspaperEdition
): Promise<NewspaperEdition> {
  const safeId = sanitizeId(edition.id) || `uploaded-${Date.now()}`;
  const normalizedPages =
    edition.pages.length > 0
      ? await storePageAssets(safeId, edition.pages)
      : [];

  const stored: NewspaperEdition = {
    ...edition,
    id: safeId,
    isUploaded: true,
    pages: normalizedPages,
  };

  await saveEditionJson(stored);
  return stored;
}

/**
 * Appends a chunk of pages to an existing edition, deduplicating by pageNumber
 * so retried chunks never create duplicate pages.
 */
export async function appendPagesToServerEdition(
  id: string,
  newPages: NewspaperPage[]
): Promise<NewspaperEdition | null> {
  const existing = await getServerEdition(id);
  if (!existing) return null;

  const normalizedChunk = await storePageAssets(existing.id, newPages);
  const byPageNumber = new Map<number, NewspaperPage>();
  for (const p of existing.pages) {
    byPageNumber.set(p.pageNumber, p);
  }
  for (const p of normalizedChunk) {
    byPageNumber.set(p.pageNumber, p);
  }

  const mergedPages = Array.from(byPageNumber.values()).sort(
    (a, b) => a.pageNumber - b.pageNumber
  );

  const updated: NewspaperEdition = {
    ...existing,
    pages: mergedPages,
  };

  await saveEditionJson(updated);
  return updated;
}

/** Updates an existing edition's metadata and optional section page ranges. */
export async function updateServerEditionMetadata(
  id: string,
  patch: EditionMetadataPatch
): Promise<NewspaperEdition | null> {
  const existing = await getServerEdition(id);
  if (!existing) return null;

  const updatedPages = patch.sectionRules
    ? existing.pages.map((p) => {
        const match = patch.sectionRules!.find(
          (r) =>
            p.pageNumber >= r.from &&
            p.pageNumber <= r.to &&
            r.section.trim() !== ""
        );
        return match ? { ...p, section: match.section.trim() } : p;
      })
    : existing.pages;

  const updated: NewspaperEdition = {
    ...existing,
    publication: patch.publication?.trim() || existing.publication,
    category: patch.category ?? existing.category,
    name: patch.name?.trim() || existing.name,
    city: patch.city?.trim() || existing.city,
    date: patch.date || existing.date,
    pages: updatedPages,
  };

  await saveEditionJson(updated);
  return updated;
}

/** Deletes a specific uploaded edition, its summary index, and binary assets. */
export async function removeServerEdition(id: string): Promise<boolean> {
  const safeId = sanitizeId(id);
  if (!safeId) return false;

  if (useVercelBlob) {
    try {
      const [editionBlobs, summaryBlobs, assetBlobs] = await Promise.all([
        list({ prefix: `editions/${safeId}.json` }),
        list({ prefix: `summaries/${safeId}.json` }),
        list({ prefix: `assets/${safeId}/` }),
      ]);
      const urls = [
        ...editionBlobs.blobs,
        ...summaryBlobs.blobs,
        ...assetBlobs.blobs,
      ].map((b) => b.url);
      if (urls.length === 0) return false;
      await del(urls);
      return true;
    } catch {
      return false;
    }
  }

  try {
    await fs.unlink(path.join(EDITIONS_DIR, `${safeId}.json`));
    await fs.unlink(path.join(SUMMARIES_DIR, `${safeId}.json`)).catch(() => null);
    await fs.rm(path.join(ASSETS_DIR, safeId), {
      recursive: true,
      force: true,
    });
    return true;
  } catch {
    return false;
  }
}

/** Resolves a safe local binary asset path. */
export function resolveSafeAssetPath(segments: string[]): string | null {
  if (segments.length !== 2) return null;
  const safeDir = sanitizeId(segments[0]);
  const safeFile = segments[1].replace(/[^a-zA-Z0-9._-]/g, "");
  if (!safeDir || !safeFile || safeFile.includes("..")) return null;
  return path.join(ASSETS_DIR, safeDir, safeFile);
}
