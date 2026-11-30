import crypto from "node:crypto";

export interface EncryptedEnvelope {
  encrypted: true;
  keyId: string;
  clientPublicKeyJwk: JsonWebKey;
  iv: string;
  ciphertext: string;
}

interface ServerKeyEntry {
  keyId: string;
  publicKeyJwk: JsonWebKey;
  privateKey: crypto.KeyObject;
}

const globalForCrypto = globalThis as typeof globalThis & {
  __epaperServerKey?: ServerKeyEntry;
};

/**
 * Derives a deterministic ECDH P-256 keypair from the configured secret so
 * all Vercel serverless instances and Turbopack route bundles share the same key.
 */
function getOrCreateServerKey(): ServerKeyEntry {
  if (globalForCrypto.__epaperServerKey) {
    return globalForCrypto.__epaperServerKey;
  }

  const secret =
    process.env.ADMIN_SESSION_SECRET ||
    process.env.ADMIN_PASSWORD ||
    "local-dev-epaper-ecdh-secret";

  const privBytes = crypto
    .createHash("sha256")
    .update(`epaper-p256-v1:${secret}`)
    .digest();

  const ecdh = crypto.createECDH("prime256v1");
  ecdh.setPrivateKey(privBytes);
  const pubBytes = ecdh.getPublicKey();

  const x = pubBytes.subarray(1, 33).toString("base64url");
  const y = pubBytes.subarray(33, 65).toString("base64url");
  const d = privBytes.toString("base64url");

  const publicKeyJwk: JsonWebKey = {
    kty: "EC",
    crv: "P-256",
    x,
    y,
    ext: true,
  };

  const privateKey = crypto.createPrivateKey({
    key: { kty: "EC", crv: "P-256", x, y, d },
    format: "jwk",
  });

  const keyId = crypto
    .createHash("sha256")
    .update(`${x}.${y}`)
    .digest("hex")
    .slice(0, 16);

  const entry: ServerKeyEntry = { keyId, publicKeyJwk, privateKey };
  globalForCrypto.__epaperServerKey = entry;
  return entry;
}

/** Returns the shared server ECDH P-256 public key for API key exchange. */
export function getServerHandshakeKey(): {
  keyId: string;
  publicKeyJwk: JsonWebKey;
} {
  const entry = getOrCreateServerKey();
  return { keyId: entry.keyId, publicKeyJwk: entry.publicKeyJwk };
}

function deriveSharedAesKey(
  keyId: string,
  clientPublicKeyJwk: JsonWebKey
): Buffer {
  const entry = getOrCreateServerKey();
  if (entry.keyId !== keyId) {
    throw new Error("Unknown or expired handshake keyId");
  }

  const clientPublicKey = crypto.createPublicKey({
    key: clientPublicKeyJwk as crypto.JsonWebKey,
    format: "jwk",
  });

  return crypto.diffieHellman({
    privateKey: entry.privateKey,
    publicKey: clientPublicKey,
  });
}

/** Decrypts an AES-256-GCM envelope using ECDH P-256 key agreement. */
export function decryptEnvelope<T>(envelope: EncryptedEnvelope): {
  data: T;
  sharedKey: Buffer;
} {
  const sharedKey = deriveSharedAesKey(
    envelope.keyId,
    envelope.clientPublicKeyJwk
  );
  const iv = Buffer.from(envelope.iv, "base64");
  const combined = Buffer.from(envelope.ciphertext, "base64");

  if (combined.length < 16) {
    throw new Error("Malformed ciphertext");
  }

  const ciphertext = combined.subarray(0, combined.length - 16);
  const authTag = combined.subarray(combined.length - 16);

  const decipher = crypto.createDecipheriv("aes-256-gcm", sharedKey, iv);
  decipher.setAuthTag(authTag);

  const plaintext = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]).toString("utf8");

  return { data: JSON.parse(plaintext) as T, sharedKey };
}

/** Encrypts a JSON payload with AES-256-GCM using the derived 256-bit shared key. */
export function encryptWithSharedKey(
  payload: unknown,
  sharedKey: Buffer
): { encrypted: true; iv: string; ciphertext: string } {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", sharedKey, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const combined = Buffer.concat([encrypted, authTag]);

  return {
    encrypted: true,
    iv: iv.toString("base64"),
    ciphertext: combined.toString("base64"),
  };
}

/** Derives a shared key from a client public JWK header for GET responses. */
export function deriveSharedKeyForHeader(
  keyId: string,
  encodedClientJwk: string
): Buffer {
  const clientJwk = JSON.parse(
    Buffer.from(encodedClientJwk, "base64").toString("utf8")
  ) as JsonWebKey;
  return deriveSharedAesKey(keyId, clientJwk);
}

/** Parses either a plaintext JSON body or an E2EE envelope, throwing HandshakeError on stale keyIds. */
export function parseEncryptedOrPlainBody<T>(
  rawBody: EncryptedEnvelope | T
): { data: T; sharedKey: Buffer | null } {
  if (
    rawBody &&
    typeof rawBody === "object" &&
    "encrypted" in rawBody &&
    (rawBody as EncryptedEnvelope).encrypted
  ) {
    return decryptEnvelope<T>(rawBody as EncryptedEnvelope);
  }
  return { data: rawBody as T, sharedKey: null };
}
