import fs from "node:fs/promises";
import path from "node:path";
import { del, list, put } from "@vercel/blob";
import type {
  NewspaperEdition,
  NewspaperPage,
  PublicationCategory,
} from "@/data/epaper";

const DATA_ROOT =
  process.env.VERCEL === "1"
    ? path.join("/tmp", "epaper-data")
    : path.join(process.cwd(), "data");
const EDITIONS_DIR = path.join(DATA_ROOT, "editions");
const ASSETS_DIR = path.join(DATA_ROOT, "assets");

const useVercelBlob = Boolean(process.env.BLOB_READ_WRITE_TOKEN);

export interface EditionSummary {
  id: string;
  publication: string;
  category: PublicationCategory;
  name: string;
  city: string;
  date: string;
  isUploaded?: boolean;
  pageCount: number;
  coverThumbnailUrl?: string;
  coverHeadline?: string;
  coverSummary?: string;
  searchText: string;
}

export interface EditionMetadataPatch {
  publication?: string;
  category?: PublicationCategory;
  name?: string;
  city?: string;
  date?: string;
  sectionRules?: Array<{ from: number; to: number; section: string }>;
}

function sanitizeId(rawId: string): string {
  return rawId.replace(/[^a-zA-Z0-9_-]/g, "");
}

async function ensureDirs(): Promise<void> {
  await fs.mkdir(EDITIONS_DIR, { recursive: true });
  await fs.mkdir(ASSETS_DIR, { recursive: true });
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

function buildSummary(ed: NewspaperEdition): EditionSummary {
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
    isUploaded: true,
    pageCount: ed.pages.length,
    coverThumbnailUrl: cover?.thumbnailUrl || cover?.imageUrl,
    coverHeadline: cover?.articles?.[0]?.headline,
    coverSummary: cover?.articles?.[0]?.summary,
    searchText: searchParts.join(" ").slice(0, 4000),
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
            }
          );
          thumbnailUrl = blob.url;
        }
      }

      return { ...page, imageUrl, thumbnailUrl };
    })
  );
}

async function saveEditionJson(edition: NewspaperEdition): Promise<void> {
  const safeId = sanitizeId(edition.id);
  if (useVercelBlob) {
    await put(`editions/${safeId}.json`, JSON.stringify(edition), {
      access: "public",
      allowOverwrite: true,
      contentType: "application/json",
    });
    return;
  }

  await ensureDirs();
  await fs.writeFile(
    path.join(EDITIONS_DIR, `${safeId}.json`),
    JSON.stringify(edition),
    "utf8"
  );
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

/** Reads lightweight summaries of all stored editions. */
export async function listServerEditionSummaries(): Promise<EditionSummary[]> {
  if (useVercelBlob) {
    try {
      const { blobs } = await list({ prefix: "editions/" });
      const jsonBlobs = blobs.filter((b) => b.pathname.endsWith(".json"));
      const summaries = await Promise.all(
        jsonBlobs.map(async (b): Promise<EditionSummary | null> => {
          try {
            const res = await fetch(b.url, { cache: "no-store" });
            if (!res.ok) return null;
            const ed = (await res.json()) as NewspaperEdition;
            return buildSummary(ed);
          } catch {
            return null;
          }
        })
      );
      return summaries
        .filter((item): item is EditionSummary => item !== null)
        .sort((a, b) => b.date.localeCompare(a.date));
    } catch {
      return [];
    }
  }

  try {
    await ensureDirs();
    const files = await fs.readdir(EDITIONS_DIR);
    const jsonFiles = files.filter((f) => f.endsWith(".json"));

    const summaries = await Promise.all(
      jsonFiles.map(async (file): Promise<EditionSummary | null> => {
        try {
          const content = await fs.readFile(
            path.join(EDITIONS_DIR, file),
            "utf8"
          );
          const ed = JSON.parse(content) as NewspaperEdition;
          return buildSummary(ed);
        } catch {
          return null;
        }
      })
    );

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

/** Appends a chunk of pages to an existing edition (for Vercel 4.5MB limit). */
export async function appendPagesToServerEdition(
  id: string,
  newPages: NewspaperPage[]
): Promise<NewspaperEdition | null> {
  const existing = await getServerEdition(id);
  if (!existing) return null;

  const normalizedChunk = await storePageAssets(existing.id, newPages);
  const mergedPages = [...existing.pages, ...normalizedChunk].sort(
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

/** Deletes a specific uploaded edition and its binary assets. */
export async function removeServerEdition(id: string): Promise<boolean> {
  const safeId = sanitizeId(id);
  if (!safeId) return false;

  if (useVercelBlob) {
    try {
      const [editionBlobs, assetBlobs] = await Promise.all([
        list({ prefix: `editions/${safeId}.json` }),
        list({ prefix: `assets/${safeId}/` }),
      ]);
      const urls = [...editionBlobs.blobs, ...assetBlobs.blobs].map(
        (b) => b.url
      );
      if (urls.length === 0) return false;
      await del(urls);
      return true;
    } catch {
      return false;
    }
  }

  try {
    await fs.unlink(path.join(EDITIONS_DIR, `${safeId}.json`));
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
