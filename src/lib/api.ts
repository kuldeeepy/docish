// Shared plumbing for route handlers: authentication, body parsing, errors.
import type { z } from "zod";
import { getDb, type Db } from "./db";
import { AppError } from "./errors";
import { getCurrentUser } from "./session";
import type { ApiErrorBody, User } from "./types";

type Context<P> = { params: Promise<P> };

/** Wraps a handler so thrown errors become ApiErrorBody responses. */
export function route<P = Record<string, never>>(
  handler: (request: Request, params: P) => Promise<Response>,
) {
  return async (request: Request, context: Context<P>): Promise<Response> => {
    try {
      return await handler(request, await context.params);
    } catch (error) {
      let known = error;
      if (!(known instanceof AppError)) {
        console.error(error); // details stay in the server log
        known = new AppError("internal", "Something went wrong.");
      }
      const { code, message, status } = known as AppError;
      return Response.json({ error: { code, message } } satisfies ApiErrorBody, { status });
    }
  };
}

/** Like `route`, for signed-in users only. */
export function authedRoute<P = Record<string, never>>(
  handler: (args: { request: Request; params: P; user: User; db: Db }) => Promise<Response>,
) {
  return route<P>(async (request, params) => {
    const user = await getCurrentUser();
    if (!user) throw new AppError("unauthenticated", "Please sign in.");
    return handler({ request, params, user, db: await getDb() });
  });
}

export async function readJson<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  const result = schema.safeParse(await request.json().catch(() => undefined));
  if (!result.success) throw new AppError("invalid_input", "The request body is not valid.");
  return result.data;
}
