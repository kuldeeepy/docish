import { cookies } from "next/headers";
import { z } from "zod";
import { readJson, route } from "@/lib/api";
import { getDb } from "@/lib/db";
import { findUser } from "@/lib/documents";
import { AppError } from "@/lib/errors";
import { createSessionToken, SESSION_COOKIE, SESSION_COOKIE_OPTIONS } from "@/lib/session";

const Body = z.object({ userId: z.string() });

/** Simulated sign-in: no password, just pick a seeded user. */
export const POST = route(async (request) => {
  const { userId } = await readJson(request, Body);
  const user = await findUser(await getDb(), userId);
  if (!user) throw new AppError("invalid_input", "Unknown user.");

  (await cookies()).set(SESSION_COOKIE, createSessionToken(user.id), SESSION_COOKIE_OPTIONS);
  return Response.json({ user });
});

export const DELETE = route(async () => {
  (await cookies()).delete(SESSION_COOKIE);
  return new Response(null, { status: 204 });
});
