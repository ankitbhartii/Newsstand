import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  verifyAdminSessionToken,
} from "@/lib/adminAuth";
import {
  deriveSharedKeyForHeader,
  encryptWithSharedKey,
} from "@/lib/apiCrypto";
import {
  getServerEdition,
  removeServerEdition,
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
  const { id } = await context.params;
  const edition = await getServerEdition(id);

  if (!edition) {
    return NextResponse.json(
      maybeEncrypt(request, { error: "Newspaper edition not found" }),
      { status: 404 }
    );
  }

  return NextResponse.json(maybeEncrypt(request, { edition }));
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
