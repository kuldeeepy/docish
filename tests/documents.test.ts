import { beforeAll, describe, expect, it } from "vitest";
import { createPgliteDb, type Db } from "@/lib/db";
import {
  createDocument,
  deleteDocument,
  getDocument,
  listDocuments,
  listShares,
  removeShare,
  setShare,
  updateDocument,
} from "@/lib/documents";

let db: Db;
beforeAll(async () => {
  db = await createPgliteDb(); // in memory
});

const text = (value: string) => ({
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: value }] }],
});

const code = (value: string) => ({ code: value });

/** Alice's document, shared with Bob in the given role. Carol has no access. */
async function sharedDocument(role: "viewer" | "editor") {
  const doc = await createDocument(db, "alice", { title: "Plan", content: text("original") });
  await setShare(db, "alice", doc.id, "bob@example.com", role);
  return doc.id;
}

/** Every operation a user might attempt on a document. */
const attempts = (user: string, id: string) => ({
  read: () => getDocument(db, user, id),
  edit: () => updateDocument(db, user, id, { content: text("changed"), baseVersion: 1 }),
  rename: () => updateDocument(db, user, id, { title: "Renamed" }),
  listShares: () => listShares(db, user, id),
  share: () => setShare(db, user, id, "carol@example.com", "editor"),
  unshare: () => removeShare(db, user, id, "bob"),
  delete: () => deleteDocument(db, user, id),
});

describe("permissions", () => {
  it("lets the owner do everything", async () => {
    const id = await sharedDocument("viewer");
    const owner = attempts("alice", id);
    for (const attempt of Object.values(owner)) await attempt();
    await expect(owner.read()).rejects.toMatchObject(code("not_found")); // deleted
  });

  it("lets an editor read, edit and rename, but not manage", async () => {
    const id = await sharedDocument("editor");
    const bob = attempts("bob", id);
    await bob.read();
    await bob.edit();
    await bob.rename();
    for (const attempt of [bob.listShares, bob.share, bob.unshare, bob.delete]) {
      await expect(attempt()).rejects.toMatchObject(code("forbidden"));
    }
  });

  it("lets a viewer only read", async () => {
    const id = await sharedDocument("viewer");
    const { read, ...others } = attempts("bob", id);
    expect((await read()).role).toBe("viewer");
    for (const attempt of Object.values(others)) {
      await expect(attempt()).rejects.toMatchObject(code("forbidden"));
    }
    expect((await getDocument(db, "alice", id)).title).toBe("Plan");
  });

  it("hides the document from someone without access", async () => {
    const id = await sharedDocument("editor");
    for (const attempt of Object.values(attempts("carol", id))) {
      await expect(attempt()).rejects.toMatchObject(code("not_found"));
    }
    expect((await listDocuments(db, "carol")).map((d) => d.id)).not.toContain(id);
  });

  it("treats malformed and unknown ids as not found", async () => {
    for (const id of ["nope", "00000000-0000-0000-0000-000000000000"]) {
      await expect(getDocument(db, "alice", id)).rejects.toMatchObject(code("not_found"));
    }
  });

  it("applies role changes and revocation immediately", async () => {
    const id = await sharedDocument("editor");
    const shares = await setShare(db, "alice", id, " BOB@example.com ", "viewer");
    expect(shares.map((s) => [s.user.id, s.role])).toEqual([["bob", "viewer"]]);
    await expect(attempts("bob", id).edit()).rejects.toMatchObject(code("forbidden"));

    expect(await removeShare(db, "alice", id, "bob")).toEqual([]);
    await expect(attempts("bob", id).read()).rejects.toMatchObject(code("not_found"));
    expect((await listDocuments(db, "bob")).map((d) => d.id)).not.toContain(id);
  });

  it("rejects sharing with an unknown email or with the owner", async () => {
    const id = await sharedDocument("viewer");
    for (const email of ["nobody@example.com", "alice@example.com"]) {
      await expect(setShare(db, "alice", id, email, "editor")).rejects.toMatchObject(
        code("invalid_input"),
      );
    }
  });
});

describe("saving", () => {
  it("rejects a stale save and keeps the first one intact", async () => {
    const id = await sharedDocument("editor");
    const first = await updateDocument(db, "alice", id, {
      content: text("alice's edit"),
      baseVersion: 1,
    });
    expect(first.version).toBe(2);

    await expect(
      updateDocument(db, "bob", id, {
        title: "Bob's title",
        content: text("bob's edit"),
        baseVersion: 1,
      }),
    ).rejects.toMatchObject(code("version_conflict"));

    const stored = await getDocument(db, "alice", id);
    expect(stored).toMatchObject({ title: "Plan", version: 2 });
    expect(stored.content).toEqual(first.content);
  });

  it("lets only one of two simultaneous saves win", async () => {
    const id = await sharedDocument("editor");
    const results = await Promise.allSettled(
      ["alice", "bob"].map((user) =>
        updateDocument(db, user, id, { content: text(user), baseVersion: 1 }),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
  });

  it("returns what this save wrote, even if another lands right after", async () => {
    const id = await sharedDocument("editor");
    // Bob saves in the gap between Alice's UPDATE and her response.
    const racing: Db = {
      async query<T>(sql: string, params?: unknown[]) {
        const rows = await db.query<T>(sql, params);
        if (sql.includes("UPDATE documents")) {
          await updateDocument(db, "bob", id, { content: text("bob"), baseVersion: 2 });
        }
        return rows;
      },
    };
    const saved = await updateDocument(racing, "alice", id, {
      content: text("alice"),
      baseVersion: 1,
    });
    expect(saved).toMatchObject({ version: 2, content: text("alice") });
  });

  it("does not bump the version when only renaming", async () => {
    const id = await sharedDocument("editor");
    const renamed = await updateDocument(db, "alice", id, { title: "  New name  " });
    expect(renamed).toMatchObject({ title: "New name", version: 1 });
  });

  it("round-trips formatting", async () => {
    const marked = (value: string, type: string) => ({
      type: "text",
      text: value,
      marks: [{ type }],
    });
    const item = (value: string) => ({
      type: "listItem",
      content: [{ type: "paragraph", content: [{ type: "text", text: value }] }],
    });
    const content = {
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Title" }] },
        {
          type: "paragraph",
          content: [marked("b", "bold"), marked("i", "italic"), marked("u", "underline")],
        },
        { type: "bulletList", content: [item("one")] },
        { type: "orderedList", attrs: { start: 1, type: null }, content: [item("two")] },
      ],
    };
    const { id } = await createDocument(db, "alice", { content });
    expect((await getDocument(db, "alice", id)).content).toEqual(content);
  });
});

describe("validation", () => {
  const rejects = (input: { title?: string; content?: unknown }, errorCode = "invalid_input") =>
    expect(createDocument(db, "alice", input)).rejects.toMatchObject(code(errorCode));

  it("rejects bad titles and content", async () => {
    await rejects({ title: "   " });
    await rejects({ title: "x".repeat(201) });
    await rejects({ content: null });
    await rejects({ content: { type: "paragraph" } });
    await rejects({ content: { type: "doc", content: [{ type: "image" }] } });
    await rejects({
      content: { type: "doc", content: [{ type: "text", text: "loose" }] },
    });
    await rejects({
      content: { type: "doc", content: [{ type: "heading", attrs: { level: 6 } }] },
    });
    await rejects({ content: text("x".repeat(4 * 1024 * 1024)) }, "too_large");
  });

  it("requires baseVersion for content", async () => {
    const { id } = await createDocument(db, "alice");
    await expect(
      updateDocument(db, "alice", id, { content: text("x") }),
    ).rejects.toMatchObject(code("invalid_input"));
  });

  it("removes unsafe links but keeps safe ones and the text", async () => {
    const link = (href: string) => ({
      type: "text",
      text: href,
      marks: [{ type: "link", attrs: { href } }],
    });
    const hrefs = ["javascript:alert(1)", "data:text/html,x", " javascript:x", "https://ok.test"];
    const doc = await createDocument(db, "alice", {
      content: { type: "doc", content: [{ type: "paragraph", content: hrefs.map(link) }] },
    });
    const nodes = doc.content.content![0].content!;
    expect(nodes.map((n) => n.text).join("")).toBe(hrefs.join(""));
    const stored = nodes.flatMap((n) => n.marks ?? []).map((m) => m.attrs?.href);
    expect(stored).toEqual(["https://ok.test"]);
  });
});
