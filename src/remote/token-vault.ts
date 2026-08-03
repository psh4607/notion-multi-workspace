import type { TokenVault } from "./connection-service.js";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function decodeBase64(value: string): Uint8Array<ArrayBuffer> {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function encodeBase64Url(value: ArrayBuffer | Uint8Array): string {
  const bytes = value instanceof Uint8Array ? value : new Uint8Array(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export class AesGcmTokenVault implements TokenVault {
  private readonly key: Promise<CryptoKey>;

  constructor(base64Key: string) {
    const rawKey = decodeBase64(base64Key);
    if (rawKey.byteLength !== 32) {
      throw new Error("TOKEN_ENCRYPTION_KEY must decode to exactly 32 bytes");
    }
    this.key = crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, [
      "encrypt",
      "decrypt",
    ]);
  }

  async encrypt(value: string): Promise<string> {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ciphertext = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      await this.key,
      encoder.encode(value),
    );
    return `v1.${encodeBase64Url(iv)}.${encodeBase64Url(ciphertext)}`;
  }

  async decrypt(value: string): Promise<string> {
    const [version, encodedIv, encodedCiphertext, extra] = value.split(".");
    if (version !== "v1" || !encodedIv || !encodedCiphertext || extra) {
      throw new Error("Unsupported encrypted token format");
    }
    const plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: decodeBase64(encodedIv) },
      await this.key,
      decodeBase64(encodedCiphertext),
    );
    return decoder.decode(plaintext);
  }
}
