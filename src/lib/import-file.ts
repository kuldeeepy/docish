// Turns an uploaded .txt, .md or .docx file into a document title and content.
import type { JSONContent } from "@tiptap/core";
import { generateJSON } from "@tiptap/html/server";
import mammoth from "mammoth";
import { marked } from "marked";
import { parseContent } from "./content";
import { DEFAULT_TITLE } from "./documents";
import { documentExtensions } from "./editor-extensions";
import { AppError } from "./errors";
import { IMPORT_EXTENSIONS, MAX_IMPORT_BYTES, MAX_TITLE_LENGTH } from "./types";

export const FILE_TOO_LARGE = `Files can be at most ${MAX_IMPORT_BYTES / 1024 / 1024} MB.`;

type Extension = (typeof IMPORT_EXTENSIONS)[number];

// Parsing into the editor schema drops anything it doesn't support (images,
// tables, scripts, styles), so the HTML needs no separate sanitising step.
function fromHtml(html: string): JSONContent {
  return generateJSON(html, documentExtensions) as JSONContent;
}

function decodeText(bytes: Buffer): string {
  const notText = new AppError(
    "invalid_input",
    "That file doesn't look like plain text (use UTF-8).",
  );
  let text: string;
  try {
    // `fatal` rejects other encodings instead of silently garbling them.
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); // also strips a BOM
  } catch {
    throw notText;
  }
  if (text.includes("\0")) throw notText;
  return text;
}

const CONVERTERS: Record<Extension, (bytes: Buffer) => Promise<JSONContent>> = {
  // One paragraph per line, so the text keeps the shape it had in the file.
  ".txt": async (bytes) => ({
    type: "doc",
    content: decodeText(bytes)
      .trimEnd()
      .split(/\r\n|\r|\n/)
      .map((line) => ({
        type: "paragraph",
        content: line ? [{ type: "text", text: line }] : [],
      })),
  }),

  ".md": async (bytes) => fromHtml(await marked.parse(decodeText(bytes))),

  ".docx": async (bytes) => {
    try {
      // mammoth skips underline unless told to keep it.
      const { value } = await mammoth.convertToHtml({ buffer: bytes }, { styleMap: ["u => u"] });
      return fromHtml(value);
    } catch {
      throw new AppError("invalid_input", "That Word file could not be read. Is it damaged?");
    }
  },
};

// A small file can still grow past the document limit once converted.
function parseImported(converted: JSONContent): JSONContent {
  try {
    return parseContent(converted);
  } catch (error) {
    if (error instanceof AppError && error.code === "too_large") {
      throw new AppError("too_large", "That file is too long to import. Try splitting it up.");
    }
    throw error;
  }
}

function hasText(node: JSONContent): boolean {
  return Boolean(node.text?.trim()) || (node.content ?? []).some(hasText);
}

export async function importFile(file: File): Promise<{ title: string; content: JSONContent }> {
  const dot = file.name.lastIndexOf(".");
  const extension = file.name.slice(dot).toLowerCase() as Extension;
  if (dot < 0 || !IMPORT_EXTENSIONS.includes(extension)) {
    throw new AppError("unsupported_file", "Only .txt, .md and .docx files can be imported.");
  }
  if (file.size > MAX_IMPORT_BYTES) {
    throw new AppError("too_large", FILE_TOO_LARGE);
  }

  const converted = await CONVERTERS[extension](Buffer.from(await file.arrayBuffer()));
  const content = parseImported(converted);
  if (!hasText(content)) {
    throw new AppError("invalid_input", "That file has no text to import.");
  }

  // Cut by code point so an emoji is never split in half.
  const name = Array.from(file.name.slice(0, dot).trim());
  let title = "";
  for (const char of name) {
    if (title.length + char.length > MAX_TITLE_LENGTH) break;
    title += char;
  }
  return { title: title.trim() || DEFAULT_TITLE, content };
}
