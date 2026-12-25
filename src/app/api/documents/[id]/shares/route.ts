import { z } from "zod";
import { authedRoute, readJson } from "@/lib/api";
import { listShares, setShare } from "@/lib/documents";

const NewShare = z.object({
  email: z.string(),
  role: z.enum(["viewer", "editor"]),
});

type Params = { id: string };

export const GET = authedRoute<Params>(async ({ params, db, user }) => {
  return Response.json({ shares: await listShares(db, user.id, params.id) });
});

export const PUT = authedRoute<Params>(async ({ request, params, db, user }) => {
  const { email, role } = await readJson(request, NewShare);
  return Response.json({ shares: await setShare(db, user.id, params.id, email, role) });
});
