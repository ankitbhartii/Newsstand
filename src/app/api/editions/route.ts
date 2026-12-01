import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { NewspaperEdition } from "@/data/epaper";
import {
  ADMIN_COOKIE_NAME,
  verifyAdminSessionToken,
} from "@/lib/adminAuth";
import {
  deriveSharedKeyForHeader,
  encryptWithSharedKey,
  parseEncryptedOrPlainBody,
  type EncryptedEnvelope,
} from "@/lib/apiCrypto";
import {
  getServerStorageStatus,
  listServerEditionSummaries,
  writeServerEdition,
} from "@/lib/serverEditionStore";

export async function GET(request: Request) {
  const summaries = await listServerEditionSummaries();
  const payload = { summaries, storage: getServerStorageStatus() };

  const keyId = request.headers.get("x-e2ee-key-id");
  const clientKey = request.headers.get("x-e2ee-client-key");

  if (keyId && clientKey) {
    try {
      const sharedKey = deriveSharedKeyForHeader(keyId, clientKey);
      return NextResponse.json(encryptWithSharedKey(payload, sharedKey), {
        headers: { "Cache-Control": "no-store" },
      });
    } catch {
      return NextResponse.json(
        { error: "Invalid or expired encryption handshake" },
        { status: 400 }
      );
    }
  }

  return NextResponse.json(payload, {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  let sharedKey: Buffer | null = null;

  try {
    const rawBody = (await request.json()) as
      | EncryptedEnvelope
      | { edition?: NewspaperEdition };

    let edition: NewspaperEdition | undefined;
    try {
      const parsed = parseEncryptedOrPlainBody<{ edition?: NewspaperEdition }>(
        rawBody
      );
      edition = parsed.data.edition;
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
      const errBody = {
        error: "Admin authentication required to upload newspapers",
      };
      return NextResponse.json(
        sharedKey ? encryptWithSharedKey(errBody, sharedKey) : errBody,
        { status: 401 }
      );
    }

    if (
      !edition ||
      !edition.id ||
      !edition.publication ||
      !Array.isArray(edition.pages)
    ) {
      const errBody = { error: "Invalid newspaper edition payload" };
      return NextResponse.json(
        sharedKey ? encryptWithSharedKey(errBody, sharedKey) : errBody,
        { status: 400 }
      );
    }

    const saved = await writeServerEdition(edition);
    const successBody = { edition: saved };
    return NextResponse.json(
      sharedKey ? encryptWithSharedKey(successBody, sharedKey) : successBody,
      { status: 201 }
    );
  } catch {
    const errBody = { error: "Failed to store newspaper edition" };
    return NextResponse.json(
      sharedKey ? encryptWithSharedKey(errBody, sharedKey) : errBody,
      { status: 500 }
    );
  }
}
