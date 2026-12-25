// Gatekeeper for document JSON: nothing is stored without passing through here.
import { getSchema, type JSONContent } from "@tiptap/core";
import { documentExtensions } from "./editor-extensions";
import { AppError } from "./errors";

// Editor JSON is several times larger than the text in it, so this sits well
// above the import limit, and below Vercel's 4.5 MB request limit.
const MAX_CONTENT_BYTES = 4 * 1024 * 1024;
const SAFE_LINK = /^(https?:|mailto:|tel:)/i;

const schema = getSchema(documentExtensions);

export const EMPTY_DOCUMENT: JSONContent = { type: "doc", content: [{ type: "paragraph" }] };

/** Validates untrusted editor JSON and returns a normalised copy of it. */
export function parseContent(input: unknown): JSONContent {
  const serialized = JSON.stringify(input) ?? "";
  if (Buffer.byteLength(serialized) > MAX_CONTENT_BYTES) {
    throw new AppError(
      "too_large",
      `This document is too large to save (limit ${MAX_CONTENT_BYTES / 1024 / 1024} MB).`,
    );
  }

  try {
    const node = schema.nodeFromJSON(clean(JSON.parse(serialized)));
    if (node.type.name !== "doc") throw new Error("root is not a doc");
    node.check();
    return node.toJSON() as JSONContent;
  } catch {
    throw new AppError("invalid_input", "The document content is not valid.");
  }
}

// ProseMirror checks structure but not most attribute values, so we do that here.
function clean(node: JSONContent): JSONContent {
  if (node.type === "heading" && ![1, 2, 3].includes(node.attrs?.level ?? 1)) {
    throw new Error("unsupported heading level");
  }

  return {
    ...node,
    // Postgres cannot store NUL characters or unpaired surrogates.
    ...(node.text !== undefined && { text: node.text.replaceAll("\0", "").toWellFormed() }),
    // Unsafe links (javascript:, data:, ...) are removed; their text stays.
    // Safe ones keep only the address, so callers can't set target/rel/class.
    ...(node.marks && {
      marks: node.marks.flatMap((mark) => {
        if (mark.type !== "link") return [mark];
        const href: unknown = mark.attrs?.href;
        return typeof href === "string" && SAFE_LINK.test(href)
          ? [{ type: "link", attrs: { href } }]
          : [];
      }),
    }),
    ...(node.content && { content: node.content.map(clean) }),
  };
}
