// Simulated login for the demo: anyone may pick a seeded user. The cookie is
// still signed, so after that the browser cannot claim to be someone else.
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getDb } from "./db";
import { findUser } from "./documents";
import type { User } from "./types";

export const SESSION_COOKIE = "session";

export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax",
  path: "/",
  maxAge: 60 * 60 * 24 * 7,
  secure: process.env.NODE_ENV === "production",
} as const;

// Read on each use rather than at import, so `next build` works without it.
function secret(): string {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be set in production.");
  }
  return "dev-only-session-secret"; // public on purpose; never used in production
}

function sign(userId: string): string {
  return createHmac("sha256", secret()).update(userId).digest("base64url");
}

export function createSessionToken(userId: string): string {
  return `${userId}.${sign(userId)}`;
}

/** Returns the user id if the signature is genuine, otherwise null. */
export function readSessionToken(token: string): string | null {
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;

  const userId = token.slice(0, dot);
  const given = Buffer.from(token.slice(dot + 1));
  const expected = Buffer.from(sign(userId));
  const genuine = given.length === expected.length && timingSafeEqual(given, expected);
  return genuine ? userId : null;
}

export async function getCurrentUser(): Promise<User | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const userId = token ? readSessionToken(token) : null;
  return userId ? findUser(await getDb(), userId) : null;
}
