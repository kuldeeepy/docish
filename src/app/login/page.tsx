import { connection } from "next/server";
import { LoginButtons } from "@/components/login-buttons";
import { ThemeToggle } from "@/components/theme-toggle";
import { getDb } from "@/lib/db";
import { listDemoUsers } from "@/lib/documents";

export default async function LoginPage() {
  // Without this the page would be prerendered and query the database at build time.
  await connection();
  const users = await listDemoUsers(await getDb());

  return (
    <main className="mx-auto my-auto w-full max-w-sm p-4">
      <div className="fixed top-2 right-2">
        <ThemeToggle />
      </div>
      <h1 className="text-xl font-semibold tracking-tight">Docish</h1>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">
        Simulated login for this demo: pick a user, no password needed.
      </p>
      <LoginButtons users={users} />
      <p className="mt-4 text-xs text-muted-foreground">
        Access is set per document. Sign in as different people to see how sharing works.
      </p>
    </main>
  );
}
