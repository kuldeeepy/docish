import { redirect } from "next/navigation";
import { Dashboard } from "@/components/dashboard";
import { getDb } from "@/lib/db";
import { listDocuments } from "@/lib/documents";
import { getCurrentUser } from "@/lib/session";

export default async function HomePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const documents = await listDocuments(await getDb(), user.id);

  return <Dashboard user={user} documents={documents} />;
}
