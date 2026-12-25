import { authedRoute } from "@/lib/api";
import { createDocument } from "@/lib/documents";
import { AppError } from "@/lib/errors";
import { FILE_TOO_LARGE, importFile } from "@/lib/import-file";
import { MAX_IMPORT_BYTES } from "@/lib/types";

// The multipart wrapper adds a little on top of the file itself.
const MAX_REQUEST_BYTES = MAX_IMPORT_BYTES + 64 * 1024;

export const POST = authedRoute(async ({ request, db, user }) => {
  // Refuse obviously huge uploads before reading them into memory.
  if (Number(request.headers.get("content-length")) > MAX_REQUEST_BYTES) {
    throw new AppError("too_large", FILE_TOO_LARGE);
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw new AppError("invalid_input", "Choose a file to import.");

  const document = await createDocument(db, user.id, await importFile(file));
  return Response.json({ document }, { status: 201 });
});
