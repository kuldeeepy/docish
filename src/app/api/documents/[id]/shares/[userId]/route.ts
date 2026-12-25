import { authedRoute } from "@/lib/api";
import { removeShare } from "@/lib/documents";

type Params = { id: string; userId: string };

export const DELETE = authedRoute<Params>(async ({ params, db, user }) => {
  return Response.json({ shares: await removeShare(db, user.id, params.id, params.userId) });
});
