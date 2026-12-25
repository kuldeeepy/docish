"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto my-auto max-w-sm p-4 text-center">
      <h1 className="mb-2 text-xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="mb-4 text-sm text-muted-foreground">We couldn&apos;t load this page.</p>
      <Button onClick={() => retry()}>Try again</Button>
    </main>
  );
}
