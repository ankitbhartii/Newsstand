import fs from "node:fs/promises";
import path from "node:path";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  verifyAdminSessionToken,
} from "@/lib/adminAuth";

const DATA_ROOT =
  process.env.VERCEL === "1"
    ? path.join("/tmp", "epaper-data")
    : path.join(process.cwd(), "data");
const ASSETS_DIR = path.join(DATA_ROOT, "assets");

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "");
}

function sanitizeFileName(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9._-]/g, "");
}

/**
 * Multipart binary fallback upload route for local-disk environments where
 * direct Vercel Blob client uploads aren't configured.
 */
export async function POST(request: Request) {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  const adminUser = verifyAdminSessionToken(token);
  if (!adminUser) {
    return NextResponse.json(
      { error: "Admin authentication required" },
      { status: 401 }
    );
  }

  try {
    const formData = await request.formData();
    const rawEditionId = String(formData.get("editionId") ?? "");
    const safeId = sanitizeId(rawEditionId) || `uploaded-${Date.now()}`;
    const rawFileName = String(formData.get("fileName") ?? "source.pdf");
    const safeFileName = sanitizeFileName(rawFileName) || "upload.bin";
    const file = formData.get("file");

    if (!(file instanceof Blob)) {
      return NextResponse.json(
        { error: "Binary file field is required" },
        { status: 400 }
      );
    }

    const editionDir = path.join(ASSETS_DIR, safeId);
    await fs.mkdir(editionDir, { recursive: true });
    const bytes = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(path.join(editionDir, safeFileName), bytes);

    return NextResponse.json({
      url: `/api/assets/${safeId}/${safeFileName}`,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to save binary asset" },
      { status: 500 }
    );
  }
}
