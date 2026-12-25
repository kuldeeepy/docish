import { describe, expect, it } from "vitest";
import { createSessionToken, readSessionToken } from "@/lib/session";

describe("session cookie", () => {
  it("accepts a token it signed", () => {
    expect(readSessionToken(createSessionToken("alice"))).toBe("alice");
  });

  it("rejects forged or malformed tokens", () => {
    const signature = createSessionToken("bob").split(".")[1];
    for (const forged of [`alice.${signature}`, "alice", "alice.", ".x", "", "alice.AAAA"]) {
      expect(readSessionToken(forged)).toBeNull();
    }
  });
});
