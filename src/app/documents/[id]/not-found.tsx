import Link from "next/link";

export default function DocumentNotFound() {
  return (
    <main className="mx-auto my-auto max-w-sm p-4 text-center">
      <h1 className="mb-2 text-xl font-semibold">Document not found</h1>
      <p className="mb-4 text-sm text-muted-foreground">It may have been deleted, or it isn&apos;t shared with you.</p>
      <Link href="/" className="text-sm underline underline-offset-4">
        Back to your documents
      </Link>
    </main>
  );
}
