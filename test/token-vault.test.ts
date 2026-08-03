import { describe, expect, it } from "vitest";

import { AesGcmTokenVault } from "../src/remote/token-vault.js";

describe("AesGcmTokenVault", () => {
  const key = Buffer.alloc(32, 7).toString("base64");

  it("round-trips tokens without embedding plaintext", async () => {
    const vault = new AesGcmTokenVault(key);
    const encrypted = await vault.encrypt("ntn_secret_token");

    expect(encrypted).toMatch(/^v1\./);
    expect(encrypted).not.toContain("ntn_secret_token");
    await expect(vault.decrypt(encrypted)).resolves.toBe("ntn_secret_token");
  });

  it("rejects tampered ciphertext", async () => {
    const vault = new AesGcmTokenVault(key);
    const encrypted = await vault.encrypt("ntn_secret_token");
    const parts = encrypted.split(".");
    parts[2] = `${parts[2][0] === "A" ? "B" : "A"}${parts[2].slice(1)}`;
    const tampered = parts.join(".");

    await expect(vault.decrypt(tampered)).rejects.toThrow();
  });

  it("requires a 256-bit key", () => {
    expect(() => new AesGcmTokenVault(Buffer.alloc(16).toString("base64"))).toThrow(
      /32 bytes/,
    );
  });
});
