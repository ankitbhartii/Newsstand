import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { NewspaperPage } from "@/data/epaper";
import {
  ADMIN_COOKIE_NAME,
  verifyAdminSessionToken,
} from "@/lib/adminAuth";
import {
  encryptWithSharedKey,
  parseEncryptedOrPlainBody,
  type EncryptedEnvelope,
} from "@/lib/apiCrypto";
import { storeServerPageAssets } from "@/lib/serverEditionStore";

interface UploadAssetsPayload {
  editionId?: string;
  pages?: NewspaperPage[];
}

/**
 * Stores binary page images and thumbnails before atomic edition creation,
 * avoiding Vercel Blob overwrite races across chunked page uploads.
 */
export async function POST(request: Request) {
  let sharedKey: Buffer | null = null;

  try {
    const rawBody = (await request.json()) as
      | EncryptedEnvelope
      | UploadAssetsPayload;

    let payload: UploadAssetsPayload;
    try {
      const parsed = parseEncryptedOrPlainBody<UploadAssetsPayload>(rawBody);
      payload = parsed.data;
      sharedKey = parsed.sharedKey;
    } catch {
      return NextResponse.json(
        { error: "Invalid or expired encryption handshake" },
        { status: 400 }
      );
    }

    const cookieStore = await cookies();
    const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
    const adminUser = verifyAdminSessionToken(token);

    if (!adminUser) {
      const errBody = { error: "Admin authentication required" };
      return NextResponse.json(
        sharedKey ? encryptWithSharedKey(errBody, sharedKey) : errBody,
        { status: 401 }
      );
    }

    if (
      !payload.editionId ||
      !Array.isArray(payload.pages) ||
      payload.pages.length === 0
    ) {
      const errBody = { error: "editionId and pages array are required" };
      return NextResponse.json(
        sharedKey ? encryptWithSharedKey(errBody, sharedKey) : errBody,
        { status: 400 }
      );
    }

    const storedPages = await storeServerPageAssets(
      payload.editionId,
      payload.pages
    );
    const okBody = { pages: storedPages };
    return NextResponse.json(
      sharedKey ? encryptWithSharedKey(okBody, sharedKey) : okBody
    );
  } catch {
    const errBody = { error: "Failed to store page assets" };
    return NextResponse.json(
      sharedKey ? encryptWithSharedKey(errBody, sharedKey) : errBody,
      { status: 500 }
    );
  }
}
