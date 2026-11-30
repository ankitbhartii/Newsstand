import fs from "node:fs/promises";
import path from "node:path";
import type { NewspaperEdition, NewspaperPage } from "@/data/epaper";

const EDITIONS_DIR = path.join(process.cwd(), "data", "editions");
const ASSETS_DIR = path.join(process.cwd(), "data", "assets");

export interface EditionSummary {
  id: string;
  publication: string;
  category: NewspaperEdition["category"];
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

function sanitizeId(rawId: string): string {
  return rawId.replace(/[^a-zA-Z0-9_-]/g, "");
}

async function ensureDirs(): Promise<void> {
  await fs.mkdir(EDITIONS_DIR, { recursive: true });
  await fs.mkdir(ASSETS_DIR, { recursive: true });
}

function decodeDataUrl(dataUrl: string): { ext: string; buffer: Buffer } | null {
  const match = /^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/.exec(dataUrl);
  if (!match) return null;
  const subtype = match[1].toLowerCase();
  const ext =
    subtype === "jpeg" ? "jpg" : subtype.replace(/[^a-z0-9]/g, "") || "webp";
  return { ext, buffer: Buffer.from(match[2], "base64") };
}

/** Reads a single full edition from disk by ID. */
export async function getServerEdition(
  id: string
): Promise<NewspaperEdition | null> {
  const safeId = sanitizeId(id);
  if (!safeId) return null;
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

/** Reads lightweight summaries of all server-stored editions for fast Newsstand loading. */
export async function listServerEditionSummaries(): Promise<EditionSummary[]> {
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

/** Persists an uploaded edition, extracting page images into separate binary asset files. */
export async function writeServerEdition(
  edition: NewspaperEdition
): Promise<NewspaperEdition> {
  await ensureDirs();
  const safeId = sanitizeId(edition.id) || `uploaded-${Date.now()}`;
  const editionAssetDir = path.join(ASSETS_DIR, safeId);
  await fs.mkdir(editionAssetDir, { recursive: true });

  const normalizedPages: NewspaperPage[] = await Promise.all(
    edition.pages.map(async (page, idx) => {
      let imageUrl = page.imageUrl;
      let thumbnailUrl = page.thumbnailUrl;

      if (imageUrl && imageUrl.startsWith("data:image/")) {
        const decoded = decodeDataUrl(imageUrl);
        if (decoded) {
          const fileName = `page-${idx + 1}.${decoded.ext}`;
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
          const fileName = `thumb-${idx + 1}.${decoded.ext}`;
          await fs.writeFile(
            path.join(editionAssetDir, fileName),
            decoded.buffer
          );
          thumbnailUrl = `/api/assets/${safeId}/${fileName}`;
        }
      }

      return {
        ...page,
        imageUrl,
        thumbnailUrl,
      };
    })
  );

  const stored: NewspaperEdition = {
    ...edition,
    id: safeId,
    isUploaded: true,
    pages: normalizedPages,
  };

  await fs.writeFile(
    path.join(EDITIONS_DIR, `${safeId}.json`),
    JSON.stringify(stored),
    "utf8"
  );
  return stored;
}

/** Deletes a specific uploaded edition JSON and its binary asset folder. */
export async function removeServerEdition(id: string): Promise<boolean> {
  const safeId = sanitizeId(id);
  if (!safeId) return false;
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

/** Resolves a safe binary asset path under data/assets/. */
export function resolveSafeAssetPath(segments: string[]): string | null {
  if (segments.length !== 2) return null;
  const safeDir = sanitizeId(segments[0]);
  const safeFile = segments[1].replace(/[^a-zA-Z0-9._-]/g, "");
  if (!safeDir || !safeFile || safeFile.includes("..")) return null;
  return path.join(ASSETS_DIR, safeDir, safeFile);
}
