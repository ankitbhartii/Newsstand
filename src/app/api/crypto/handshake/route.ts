import { connection, NextResponse } from "next/server";
import { getServerHandshakeKey } from "@/lib/apiCrypto";

export async function GET() {
  await connection();
  const { keyId, publicKeyJwk } = getServerHandshakeKey();
  return NextResponse.json(
    { keyId, publicKeyJwk },
    { headers: { "Cache-Control": "no-store" } }
  );
}
