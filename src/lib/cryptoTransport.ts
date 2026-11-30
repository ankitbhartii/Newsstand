"use client";

interface HandshakeResponse {
  keyId: string;
  publicKeyJwk: JsonWebKey;
}

interface EncryptedResponseBody {
  encrypted?: boolean;
  iv?: string;
  ciphertext?: string;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function fromBase64(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function createEphemeralSession() {
  const res = await fetch("/api/crypto/handshake", { cache: "no-store" });
  if (!res.ok) {
    throw new Error("Key exchange handshake failed");
  }
  const { keyId, publicKeyJwk } = (await res.json()) as HandshakeResponse;

  const clientKeys = await window.crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"]
  );

  const serverPubKey = await window.crypto.subtle.importKey(
    "jwk",
    publicKeyJwk,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    []
  );

  const sharedBits = await window.crypto.subtle.deriveBits(
    { name: "ECDH", public: serverPubKey },
    clientKeys.privateKey,
    256
  );

  const aesKey = await window.crypto.subtle.importKey(
    "raw",
    sharedBits,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"]
  );

  const clientPublicKeyJwk = await window.crypto.subtle.exportKey(
    "jwk",
    clientKeys.publicKey
  );

  return { keyId, aesKey, clientPublicKeyJwk };
}

async function decryptResponse<T>(
  data: unknown,
  aesKey: CryptoKey
): Promise<T> {
  const body = data as EncryptedResponseBody;
  if (body && body.encrypted && body.iv && body.ciphertext) {
    const iv = fromBase64(body.iv);
    const cipherBytes = fromBase64(body.ciphertext);
    const plainBuffer = await window.crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: iv as unknown as BufferSource,
      },
      aesKey,
      cipherBytes as unknown as BufferSource
    );
    const text = new TextDecoder().decode(plainBuffer);
    return JSON.parse(text) as T;
  }
  return data as T;
}

/**
 * Performs an end-to-end encrypted API call using ECDH P-256 + AES-256-GCM.
 * Request bodies (when present) and JSON responses are encrypted in transit.
 */
export async function encryptedFetchJson<T>(
  url: string,
  options: {
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    body?: unknown;
  } = {}
): Promise<{ ok: boolean; status: number; data: T }> {
  const method = options.method ?? "GET";

  if (typeof window === "undefined" || !window.crypto?.subtle) {
    const fallbackRes = await fetch(url, {
      method,
      headers: options.body
        ? { "Content-Type": "application/json" }
        : undefined,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    const json = (await fallbackRes.json()) as T;
    return { ok: fallbackRes.ok, status: fallbackRes.status, data: json };
  }

  const { keyId, aesKey, clientPublicKeyJwk } = await createEphemeralSession();
  const headers: Record<string, string> = {
    "x-e2ee-key-id": keyId,
    "x-e2ee-client-key": toBase64(
      new TextEncoder().encode(JSON.stringify(clientPublicKeyJwk))
    ),
  };

  let requestBody: string | undefined;
  if (options.body !== undefined) {
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(JSON.stringify(options.body));
    const encryptedBuffer = await window.crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      aesKey,
      encoded
    );

    headers["Content-Type"] = "application/json";
    requestBody = JSON.stringify({
      encrypted: true,
      keyId,
      clientPublicKeyJwk,
      iv: toBase64(iv),
      ciphertext: toBase64(new Uint8Array(encryptedBuffer)),
    });
  }

  const response = await fetch(url, {
    method,
    headers,
    body: requestBody,
  });

  const rawJson = await response.json();
  const decrypted = await decryptResponse<T>(rawJson, aesKey);

  return { ok: response.ok, status: response.status, data: decrypted };
}
