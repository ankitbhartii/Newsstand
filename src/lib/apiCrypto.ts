import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export interface EncryptedEnvelope {
  encrypted: true;
  keyId: string;
  clientPublicKeyJwk: JsonWebKey;
  iv: string;
  ciphertext: string;
}

interface PersistedKeyFile {
  keyId: string;
  publicKeyJwk: JsonWebKey;
  privateKeyJwk: JsonWebKey;
}

interface ServerKeyEntry {
  keyId: string;
  publicKeyJwk: JsonWebKey;
  privateKey: crypto.KeyObject;
}

const KEY_FILE_PATH = path.join(process.cwd(), "data", ".ecdh-key.json");

const globalForCrypto = globalThis as typeof globalThis & {
  __epaperKeyCache?: Map<string, ServerKeyEntry>;
  __epaperActiveKeyId?: string;
};

function getKeyCache(): Map<string, ServerKeyEntry> {
  if (!globalForCrypto.__epaperKeyCache) {
    globalForCrypto.__epaperKeyCache = new Map<string, ServerKeyEntry>();
  }
  return globalForCrypto.__epaperKeyCache;
}

function loadOrCreateServerKey(): ServerKeyEntry {
  const cache = getKeyCache();
  if (
    globalForCrypto.__epaperActiveKeyId &&
    cache.has(globalForCrypto.__epaperActiveKeyId)
  ) {
    return cache.get(globalForCrypto.__epaperActiveKeyId)!;
  }

  try {
    if (fs.existsSync(KEY_FILE_PATH)) {
      const raw = JSON.parse(
        fs.readFileSync(KEY_FILE_PATH, "utf8")
      ) as PersistedKeyFile;
      if (raw.keyId && raw.publicKeyJwk && raw.privateKeyJwk) {
        const privateKey = crypto.createPrivateKey({
          key: raw.privateKeyJwk as crypto.JsonWebKey,
          format: "jwk",
        });
        const entry: ServerKeyEntry = {
          keyId: raw.keyId,
          publicKeyJwk: raw.publicKeyJwk,
          privateKey,
        };
        cache.set(entry.keyId, entry);
        globalForCrypto.__epaperActiveKeyId = entry.keyId;
        return entry;
      }
    }
  } catch {
    // Regenerate keypair if persisted file is unreadable.
  }

  const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", {
    namedCurve: "P-256",
  });
  const publicKeyJwk = publicKey.export({ format: "jwk" }) as JsonWebKey;
  const privateKeyJwk = privateKey.export({ format: "jwk" }) as JsonWebKey;
  const keyId = crypto.randomUUID();

  try {
    fs.mkdirSync(path.dirname(KEY_FILE_PATH), { recursive: true });
    fs.writeFileSync(
      KEY_FILE_PATH,
      JSON.stringify({ keyId, publicKeyJwk, privateKeyJwk }),
      "utf8"
    );
  } catch {
    // Continue with in-memory key if disk write fails.
  }

  const entry: ServerKeyEntry = { keyId, publicKeyJwk, privateKey };
  cache.set(keyId, entry);
  globalForCrypto.__epaperActiveKeyId = keyId;
  return entry;
}

/** Returns the shared server ECDH P-256 public key for API key exchange. */
export function getServerHandshakeKey(): {
  keyId: string;
  publicKeyJwk: JsonWebKey;
} {
  const entry = loadOrCreateServerKey();
  return { keyId: entry.keyId, publicKeyJwk: entry.publicKeyJwk };
}

function deriveSharedAesKey(
  keyId: string,
  clientPublicKeyJwk: JsonWebKey
): Buffer {
  const cache = getKeyCache();
  let entry = cache.get(keyId);

  if (!entry) {
    const loaded = loadOrCreateServerKey();
    if (loaded.keyId === keyId) {
      entry = loaded;
    }
  }

  if (!entry) {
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
