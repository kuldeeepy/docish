"use client";

import { useLinkStatus } from "next/link";
import type { ReactNode } from "react";
import { Spinner } from "@/components/ui/spinner";

// Use inside a <Link>: the icon becomes a spinner while the next page loads.
// A loading.tsx would also do this, but it turns "not found" pages into 200s.
export function LinkIcon({ children }: { children: ReactNode }) {
  const { pending } = useLinkStatus();
  return pending ? <Spinner /> : children;
}
