import { notFound, redirect } from "next/navigation";
import { DocumentLoader } from "@/components/document-loader";
import { getDb } from "@/lib/db";
import { getDocument, listUsers } from "@/lib/documents";
import { AppError } from "@/lib/errors";
import { getCurrentUser } from "@/lib/session";

export default async function DocumentPage({ params }: PageProps<"/documents/[id]">) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const db = await getDb();
  try {
    // Gives missing or unshared documents a real 404 page.
    await getDocument(db, user.id, id);
  } catch (error) {
    if (error instanceof AppError && error.code === "not_found") notFound();
    throw error;
  }

  return <DocumentLoader key={id} documentId={id} currentUser={user} users={await listUsers(db)} />;
}
