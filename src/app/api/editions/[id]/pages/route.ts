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
import { appendPagesToServerEdition } from "@/lib/serverEditionStore";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  let sharedKey: Buffer | null = null;

  try {
    const rawBody = (await request.json()) as
      | EncryptedEnvelope
      | { pages?: NewspaperPage[] };

    let pages: NewspaperPage[] | undefined;
    try {
      const parsed = parseEncryptedOrPlainBody<{ pages?: NewspaperPage[] }>(
        rawBody
      );
      pages = parsed.data.pages;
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

    if (!Array.isArray(pages) || pages.length === 0) {
      const errBody = { error: "Pages array is required" };
      return NextResponse.json(
        sharedKey ? encryptWithSharedKey(errBody, sharedKey) : errBody,
        { status: 400 }
      );
    }

    const { id } = await context.params;
    const updated = await appendPagesToServerEdition(id, pages);

    if (!updated) {
      const errBody = { error: "Edition not found" };
      return NextResponse.json(
        sharedKey ? encryptWithSharedKey(errBody, sharedKey) : errBody,
        { status: 404 }
      );
    }

    const okBody = { edition: updated, pageCount: updated.pages.length };
    return NextResponse.json(
      sharedKey ? encryptWithSharedKey(okBody, sharedKey) : okBody
    );
  } catch {
    const errBody = { error: "Failed to append pages" };
    return NextResponse.json(
      sharedKey ? encryptWithSharedKey(errBody, sharedKey) : errBody,
      { status: 500 }
    );
  }
}
