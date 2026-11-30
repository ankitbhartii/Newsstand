import crypto from "node:crypto";

export const ADMIN_COOKIE_NAME = "epaper_admin_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 12;

function getCredentials() {
  return {
    username: process.env.ADMIN_USERNAME || "admin",
    password: process.env.ADMIN_PASSWORD || "admin123",
    secret:
      process.env.ADMIN_SESSION_SECRET ||
      "local-dev-epaper-admin-secret-change-me",
  };
}

function signPayload(payload: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/** Verifies admin username and password against configured credentials. */
export function verifyAdminCredentials(
  username: string,
  password: string
): boolean {
  const expected = getCredentials();
  return (
    safeEqual(username.trim(), expected.username) &&
    safeEqual(password, expected.password)
  );
}

/** Issues an HMAC-signed session token for the authenticated admin. */
export function createAdminSessionToken(username: string): string {
  const { secret } = getCredentials();
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS;
  const payload = Buffer.from(JSON.stringify({ u: username, exp })).toString(
    "base64url"
  );
  const sig = signPayload(payload, secret);
  return `${payload}.${sig}`;
}

/** Validates an HMAC-signed session token and returns the admin username if valid. */
export function verifyAdminSessionToken(
  token: string | undefined
): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const { secret } = getCredentials();
  const expectedSig = signPayload(payload, secret);
  if (!safeEqual(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { u?: string; exp?: number };
    if (!parsed.u || !parsed.exp) return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed.u;
  } catch {
    return null;
  }
}

export const ADMIN_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_MAX_AGE_SECONDS,
  secure: process.env.NODE_ENV === "production",
};
