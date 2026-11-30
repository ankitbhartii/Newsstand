import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { EditionMetadataPatch } from "@/data/epaper";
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
  getServerEdition,
  removeServerEdition,
  updateServerEditionMetadata,
} from "@/lib/serverEditionStore";

function maybeEncrypt(request: Request, payload: unknown): unknown {
  const keyId = request.headers.get("x-e2ee-key-id");
  const clientKey = request.headers.get("x-e2ee-client-key");
  if (!keyId || !clientKey) return payload;

  try {
    const sharedKey = deriveSharedKeyForHeader(keyId, clientKey);
    return encryptWithSharedKey(payload, sharedKey);
  } catch {
    return payload;
  }
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const keyId = request.headers.get("x-e2ee-key-id");
  const clientKey = request.headers.get("x-e2ee-client-key");
  let sharedKey: Buffer | null = null;

  if (keyId && clientKey) {
    try {
      sharedKey = deriveSharedKeyForHeader(keyId, clientKey);
    } catch {
      return NextResponse.json(
        { error: "Invalid or expired encryption handshake" },
        { status: 400 }
      );
    }
  }

  const { id } = await context.params;
  const edition = await getServerEdition(id);

  if (!edition) {
    const errBody = { error: "Newspaper edition not found" };
    return NextResponse.json(
      sharedKey ? encryptWithSharedKey(errBody, sharedKey) : errBody,
      { status: 404 }
    );
  }

  const okBody = { edition };
  return NextResponse.json(
    sharedKey ? encryptWithSharedKey(okBody, sharedKey) : okBody,
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  let sharedKey: Buffer | null = null;

  try {
    const rawBody = (await request.json()) as
      | EncryptedEnvelope
      | EditionMetadataPatch;

    let patch: EditionMetadataPatch;
    try {
      const parsed = parseEncryptedOrPlainBody<EditionMetadataPatch>(rawBody);
      patch = parsed.data;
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

    const { id } = await context.params;
    const updated = await updateServerEditionMetadata(id, patch);

    if (!updated) {
      const errBody = { error: "Newspaper edition not found" };
      return NextResponse.json(
        sharedKey ? encryptWithSharedKey(errBody, sharedKey) : errBody,
        { status: 404 }
      );
    }

    const okBody = { edition: updated };
    return NextResponse.json(
      sharedKey ? encryptWithSharedKey(okBody, sharedKey) : okBody
    );
  } catch {
    const errBody = { error: "Failed to update edition" };
    return NextResponse.json(
      sharedKey ? encryptWithSharedKey(errBody, sharedKey) : errBody,
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  const adminUser = verifyAdminSessionToken(token);

  if (!adminUser) {
    return NextResponse.json(
      maybeEncrypt(request, {
        error: "Admin authentication required to delete newspapers",
      }),
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const deleted = await removeServerEdition(id);

  if (!deleted) {
    return NextResponse.json(
      maybeEncrypt(request, { error: "Newspaper edition not found" }),
      { status: 404 }
    );
  }

  return NextResponse.json(maybeEncrypt(request, { deleted: true, id }));
}
