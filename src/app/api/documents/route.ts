import { z } from "zod";
import { authedRoute, readJson } from "@/lib/api";
import { createDocument, listDocuments } from "@/lib/documents";

const NewDocument = z.object({
  title: z.string().optional(),
  content: z.unknown().optional(),
});

export const GET = authedRoute(async ({ db, user }) => {
  return Response.json({ documents: await listDocuments(db, user.id) });
});

export const POST = authedRoute(async ({ request, db, user }) => {
  const input = await readJson(request, NewDocument);
  const document = await createDocument(db, user.id, input);
  return Response.json({ document }, { status: 201 });
});
