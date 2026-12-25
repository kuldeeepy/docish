import { z } from "zod";
import { authedRoute, readJson } from "@/lib/api";
import { deleteDocument, getDocument, updateDocument } from "@/lib/documents";

const Changes = z.object({
  title: z.string().optional(),
  content: z.unknown().optional(),
  // Upper bound is Postgres INTEGER's.
  baseVersion: z.int().min(1).max(2_147_483_647).optional(),
});

type Params = { id: string };

export const GET = authedRoute<Params>(async ({ params, db, user }) => {
  return Response.json({ document: await getDocument(db, user.id, params.id) });
});

export const PATCH = authedRoute<Params>(async ({ request, params, db, user }) => {
  const changes = await readJson(request, Changes);
  const document = await updateDocument(db, user.id, params.id, changes);
  return Response.json({ document });
});

export const DELETE = authedRoute<Params>(async ({ params, db, user }) => {
  await deleteDocument(db, user.id, params.id);
  return new Response(null, { status: 204 });
});
