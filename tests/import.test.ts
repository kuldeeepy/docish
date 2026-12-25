import { beforeAll, describe, expect, it } from "vitest";
import { createPgliteDb, type Db } from "@/lib/db";
import { createDocument } from "@/lib/documents";
import { importFile } from "@/lib/import-file";
import { MAX_IMPORT_BYTES } from "@/lib/types";
import { buildDocx } from "./docx-fixture";

let db: Db;
beforeAll(async () => {
  db = await createPgliteDb(); // in memory
});

/** Imports and stores a file the way the route does. */
async function importAndSave(name: string, body: string | Buffer) {
  const file = new File([new Uint8Array(Buffer.from(body))], name);
  return createDocument(db, "alice", await importFile(file));
}

const rejects = (name: string, body: string, code: string) =>
  expect(importAndSave(name, body)).rejects.toMatchObject({ code });

describe("import", () => {
  it("turns each line of a .txt file into a paragraph, without reading markup", async () => {
    const doc = await importAndSave("notes.TXT", "first\r\n\r\n<b>second</b>\n");
    expect(doc.title).toBe("notes");
    expect(doc.content.content).toMatchObject([
      { type: "paragraph", content: [{ text: "first" }] },
      { type: "paragraph" },
      { type: "paragraph", content: [{ text: "<b>second</b>" }] },
    ]);
  });

  it("keeps markdown formatting and drops what the editor can't hold", async () => {
    const doc = await importAndSave(
      "readme.md",
      "# Head\n\n**bold**\n\n- item\n\n![pic](x.png)\n\n<script>alert(1)</script>\n\n[bad](javascript:alert(1))",
    );
    expect(doc.content.content?.slice(0, 3)).toMatchObject([
      { type: "heading", attrs: { level: 1 } },
      { type: "paragraph", content: [{ marks: [{ type: "bold" }] }] },
      { type: "bulletList" },
    ]);
    const json = JSON.stringify(doc.content);
    for (const dropped of ["image", "script", "alert", "javascript:"]) {
      expect(json).not.toContain(dropped);
    }
  });

  it("reads headings, bold and underline from a .docx", async () => {
    const doc = await importAndSave("plan.docx", buildDocx());
    expect(doc.title).toBe("plan");
    expect(doc.content.content).toMatchObject([
      { type: "heading", attrs: { level: 1 }, content: [{ text: "Quarterly plan" }] },
      {
        type: "paragraph",
        content: [
          { text: "Ship ", marks: [{ type: "bold" }] },
          { text: "soon", marks: [{ type: "underline" }] },
        ],
      },
    ]);
  });

  it("accepts a file just under the size limit", async () => {
    const line = `${"word ".repeat(20)}\n`;
    const body = line.repeat(Math.floor((MAX_IMPORT_BYTES - 1) / line.length));
    await expect(importAndSave("long.txt", body)).resolves.toMatchObject({ title: "long" });
  });

  it("explains when a small file expands past the document limit", async () => {
    // Every two bytes become a whole paragraph of JSON.
    await expect(importAndSave("lines.txt", "a\n".repeat(200_000))).rejects.toMatchObject({
      code: "too_large",
      message: expect.stringContaining("too long to import"),
    });
  });

  it("rejects text that is not UTF-8", async () => {
    const latin1 = Buffer.from("caf\xe9", "latin1");
    await expect(importAndSave("menu.txt", latin1)).rejects.toMatchObject({
      code: "invalid_input",
    });
    await expect(importAndSave("menu.md", latin1)).rejects.toMatchObject({
      code: "invalid_input",
    });
  });

  it("limits the title length", async () => {
    const doc = await importAndSave(`${"a".repeat(300)}.txt`, "x");
    expect(doc.title).toHaveLength(200);
  });

  it("rejects files it cannot use", async () => {
    await rejects("photo.png", "x", "unsupported_file");
    await rejects("noextension", "x", "unsupported_file");
    await rejects("big.txt", "x".repeat(MAX_IMPORT_BYTES + 1), "too_large");
    await rejects("empty.txt", "", "invalid_input");
    await rejects("blank.md", "  \n\n", "invalid_input");
    await rejects("binary.txt", "a\0b", "invalid_input");
    await rejects("broken.docx", "not a zip", "invalid_input");
  });
});
