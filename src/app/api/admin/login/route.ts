import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  ADMIN_COOKIE_OPTIONS,
  createAdminSessionToken,
  verifyAdminCredentials,
} from "@/lib/adminAuth";
import {
  encryptWithSharedKey,
  parseEncryptedOrPlainBody,
  type EncryptedEnvelope,
} from "@/lib/apiCrypto";
import {
  checkLoginRateLimit,
  clearFailedLogins,
  recordFailedLogin,
} from "@/lib/rateLimit";

interface LoginPayload {
  username?: string;
  password?: string;
}

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "local";
}

export async function POST(request: Request) {
  let sharedKey: Buffer | null = null;
  const clientIp = getClientIp(request);

  try {
    const rawBody = (await request.json()) as
      | EncryptedEnvelope
      | LoginPayload;

    let payload: LoginPayload;
    try {
      const parsed = parseEncryptedOrPlainBody<LoginPayload>(rawBody);
      payload = parsed.data;
      sharedKey = parsed.sharedKey;
    } catch {
      return NextResponse.json(
        { authenticated: false, error: "Invalid or expired encryption handshake" },
        { status: 400 }
      );
    }

    const rateCheck = checkLoginRateLimit(clientIp);
    if (!rateCheck.allowed) {
      const limitBody = {
        authenticated: false,
        error: `Too many failed attempts. Retry in ${rateCheck.retryAfterSeconds}s`,
      };
      return NextResponse.json(
        sharedKey ? encryptWithSharedKey(limitBody, sharedKey) : limitBody,
        {
          status: 429,
          headers: { "Retry-After": String(rateCheck.retryAfterSeconds) },
        }
      );
    }

    const username =
      typeof payload.username === "string" ? payload.username : "";
    const password =
      typeof payload.password === "string" ? payload.password : "";

    if (!verifyAdminCredentials(username, password)) {
      recordFailedLogin(clientIp);
      const errBody = {
        authenticated: false,
        error: "Invalid admin username or password",
      };
      return NextResponse.json(
        sharedKey ? encryptWithSharedKey(errBody, sharedKey) : errBody,
        { status: 401 }
      );
    }

    clearFailedLogins(clientIp);
    const token = createAdminSessionToken(username.trim());
    const successBody = {
      authenticated: true,
      username: username.trim(),
    };
    const response = NextResponse.json(
      sharedKey ? encryptWithSharedKey(successBody, sharedKey) : successBody
    );
    response.cookies.set(ADMIN_COOKIE_NAME, token, ADMIN_COOKIE_OPTIONS);
    return response;
  } catch {
    const errBody = { authenticated: false, error: "Invalid request payload" };
    return NextResponse.json(
      sharedKey ? encryptWithSharedKey(errBody, sharedKey) : errBody,
      { status: 400 }
    );
  }
}
