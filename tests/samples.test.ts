import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { setUpDatabase, type Db } from "@/lib/db";
import {
  deleteDocument,
  listDemoUsers,
  listDocuments,
  removeShare,
  setShare,
} from "@/lib/documents";

let db: Db;
let restart: () => Promise<unknown>;

beforeAll(async () => {
  const pglite = new PGlite(); // in memory
  restart = () => pglite.transaction((tx) => setUpDatabase(tx, { samples: true }));
  await restart();
  db = { query: async <T>(sql: string, params?: unknown[]) => (await pglite.query<T>(sql, params)).rows };
});

/** [name, owned, canEdit, canView] per user. */
const counts = async () =>
  (await listDemoUsers(db)).map((u) => [u.id, u.owned, u.canEdit, u.canView]);

describe("sample documents and demo users", () => {
  it("gives a new database two of Alice's documents, shared with Bob", async () => {
    const forBob = await listDocuments(db, "bob");
    expect(forBob.map((d) => [d.title, d.role]).sort()).toEqual([
      ["Product roadmap", "editor"],
      ["Team handbook", "viewer"],
    ]);
    expect(await counts()).toEqual([
      ["alice", 2, 0, 0],
      ["bob", 0, 1, 1],
      ["carol", 0, 0, 0],
    ]);
  });

  it("updates counts on sharing and revoking", async () => {
    const [{ id }] = await listDocuments(db, "alice");
    await setShare(db, "alice", id, "carol@example.com", "viewer");
    expect((await counts())[2]).toEqual(["carol", 0, 0, 1]);
    await removeShare(db, "alice", id, "carol");
    expect((await counts())[2]).toEqual(["carol", 0, 0, 0]);
  });

  it("does not bring a deleted sample back on the next start", async () => {
    const [deleted, kept] = await listDocuments(db, "alice");
    await deleteDocument(db, "alice", deleted.id);
    await restart();
    expect((await listDocuments(db, "alice")).map((d) => d.id)).toEqual([kept.id]);
  });
});
