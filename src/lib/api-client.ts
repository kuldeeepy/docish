// Browser-side wrapper around the HTTP API.
import type { JSONContent } from "@tiptap/react";
import type {
  ApiErrorBody,
  ApiErrorCode,
  DocumentDetail,
  Share,
  ShareRole,
  User,
} from "./types";

export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(method: string, url: string, body?: object): Promise<T> {
  // For FormData the browser must set the multipart Content-Type itself.
  const isJson = body !== undefined && !(body instanceof FormData);
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: isJson ? { "Content-Type": "application/json" } : undefined,
      body: isJson ? JSON.stringify(body) : (body as FormData | undefined),
      cache: "no-store",
    });
  } catch {
    throw new ApiError("internal", "Can't reach the server. Check your connection.");
  }
  if (response.status === 204) return undefined as T;

  // A proxy or crash page may answer with something other than JSON.
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    const error = (data as ApiErrorBody | null)?.error;
    throw new ApiError(
      error?.code ?? "internal",
      error?.message ?? "Something went wrong. Please try again.",
    );
  }
  return data as T;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}

type DocumentResponse = { document: DocumentDetail };
type SharesResponse = { shares: Share[] };

const documentUrl = (id: string) => `/api/documents/${encodeURIComponent(id)}`;

export const api = {
  signIn: (userId: string) => request<{ user: User }>("POST", "/api/session", { userId }),
  signOut: () => request<void>("DELETE", "/api/session"),

  getDocument: (id: string) => request<DocumentResponse>("GET", documentUrl(id)),
  createDocument: (input: { title?: string; content?: JSONContent } = {}) =>
    request<DocumentResponse>("POST", "/api/documents", input),
  importDocument: (file: File) => {
    const form = new FormData();
    form.set("file", file);
    return request<DocumentResponse>("POST", "/api/documents/import", form);
  },
  updateDocument: (
    id: string,
    changes: { title?: string; content?: JSONContent; baseVersion?: number },
  ) => request<DocumentResponse>("PATCH", documentUrl(id), changes),
  deleteDocument: (id: string) => request<void>("DELETE", documentUrl(id)),

  listShares: (id: string) => request<SharesResponse>("GET", `${documentUrl(id)}/shares`),
  setShare: (id: string, email: string, role: ShareRole) =>
    request<SharesResponse>("PUT", `${documentUrl(id)}/shares`, { email, role }),
  removeShare: (id: string, userId: string) =>
    request<SharesResponse>("DELETE", `${documentUrl(id)}/shares/${encodeURIComponent(userId)}`),
};
