import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  verifyAdminSessionToken,
} from "@/lib/adminAuth";
import { getServerStorageStatus } from "@/lib/serverEditionStore";

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  const username = verifyAdminSessionToken(token);
  const storage = getServerStorageStatus();

  if (!username) {
    return NextResponse.json(
      { authenticated: false, storage },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  return NextResponse.json(
    { authenticated: true, username, storage },
    { headers: { "Cache-Control": "no-store" } }
  );
}
