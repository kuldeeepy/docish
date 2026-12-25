// Every document operation and every permission check. Route handlers and pages
// go through this file, so access rules exist in exactly one place.
import type { JSONContent } from "@tiptap/core";
import { EMPTY_DOCUMENT, parseContent } from "./content";
import type { Db } from "./db";
import { AppError } from "./errors";
import {
  canEdit,
  MAX_TITLE_LENGTH,
  type AccessRole,
  type DemoUser,
  type DocumentDetail,
  type DocumentSummary,
  type Share,
  type ShareRole,
  type User,
} from "./types";

export const DEFAULT_TITLE = "Untitled document";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type SummaryRow = {
  id: string;
  title: string;
  role: AccessRole;
  owner_name: string;
  updated_at: Date;
};

type DocumentRow = SummaryRow & { content: JSONContent; version: number };

// $1 is always the current user. Rows they cannot see are filtered out by
// VISIBLE_TO_USER, so "no access" and "does not exist" look the same.
const SUMMARY_COLUMNS = `
  d.id, d.title, d.updated_at, u.name AS owner_name,
  CASE WHEN d.owner_id = $1 THEN 'owner' ELSE s.role END AS role`;
const FROM_DOCUMENTS = `
  FROM documents d
  JOIN users u ON u.id = d.owner_id
  LEFT JOIN document_shares s ON s.document_id = d.id AND s.user_id = $1`;
const VISIBLE_TO_USER = `(d.owner_id = $1 OR s.user_id IS NOT NULL)`;

function toSummary(row: SummaryRow): DocumentSummary {
  return {
    id: row.id,
    title: row.title,
    role: row.role,
    ownerName: row.owner_name,
    updatedAt: row.updated_at.toISOString(),
  };
}

function toDetail(row: DocumentRow): DocumentDetail {
  return { ...toSummary(row), content: row.content, version: row.version };
}

/** read: any access. edit: owner or editor. manage (share, delete): owner only. */
type Action = "read" | "edit" | "manage";

/** The single permission check. Returns the document if `action` is allowed. */
async function requireAccess(
  db: Db,
  userId: string,
  docId: string,
  action: Action,
): Promise<DocumentRow> {
  // Postgres would reject a malformed UUID with an error (a 500), so check first.
  const [row] = UUID.test(docId)
    ? await db.query<DocumentRow>(
        `SELECT ${SUMMARY_COLUMNS}, d.content, d.version ${FROM_DOCUMENTS}
         WHERE d.id = $2 AND ${VISIBLE_TO_USER}`,
        [userId, docId],
      )
    : [];
  if (!row) throw new AppError("not_found", "Document not found.");

  if (action === "edit" && !canEdit(row.role)) {
    throw new AppError("forbidden", "You can view this document but not edit it.");
  }
  if (action === "manage" && row.role !== "owner") {
    throw new AppError("forbidden", "Only the owner can do that.");
  }
  return row;
}

function parseTitle(title: string): string {
  const trimmed = title.replaceAll("\0", "").toWellFormed().trim();
  if (!trimmed || trimmed.length > MAX_TITLE_LENGTH) {
    throw new AppError("invalid_input", `Titles must be 1 to ${MAX_TITLE_LENGTH} characters.`);
  }
  return trimmed;
}

// ---- Users ----

export async function findUser(db: Db, userId: string): Promise<User | null> {
  const [user] = await db.query<User>("SELECT id, name, email FROM users WHERE id = $1", [userId]);
  return user ?? null;
}

export function listUsers(db: Db): Promise<User[]> {
  return db.query<User>("SELECT id, name, email FROM users ORDER BY name");
}

/** Every user with how many documents they can use, for the login page. */
export function listDemoUsers(db: Db): Promise<DemoUser[]> {
  // Casts because COUNT is a bigint, which pg returns as a string.
  return db.query<DemoUser>(
    `SELECT u.id, u.name, u.email,
       (SELECT COUNT(*) FROM documents d WHERE d.owner_id = u.id)::int AS "owned",
       (COUNT(*) FILTER (WHERE s.role = 'editor'))::int AS "canEdit",
       (COUNT(*) FILTER (WHERE s.role = 'viewer'))::int AS "canView"
     FROM users u
     LEFT JOIN document_shares s ON s.user_id = u.id
     GROUP BY u.id
     ORDER BY u.name`,
  );
}

// ---- Documents ----

export async function listDocuments(db: Db, userId: string): Promise<DocumentSummary[]> {
  const rows = await db.query<SummaryRow>(
    `SELECT ${SUMMARY_COLUMNS} ${FROM_DOCUMENTS}
     WHERE ${VISIBLE_TO_USER}
     ORDER BY d.updated_at DESC`,
    [userId],
  );
  return rows.map(toSummary);
}

export async function getDocument(db: Db, userId: string, docId: string): Promise<DocumentDetail> {
  return toDetail(await requireAccess(db, userId, docId, "read"));
}

export async function createDocument(
  db: Db,
  userId: string,
  input: { title?: string; content?: unknown } = {},
): Promise<DocumentDetail> {
  const title = parseTitle(input.title ?? DEFAULT_TITLE);
  const content = input.content === undefined ? EMPTY_DOCUMENT : parseContent(input.content);
  const [{ id }] = await db.query<{ id: string }>(
    "INSERT INTO documents (owner_id, title, content) VALUES ($1, $2, $3::jsonb) RETURNING id",
    [userId, title, JSON.stringify(content)],
  );
  return getDocument(db, userId, id);
}

/**
 * Renames and/or saves content. Content saves must say which version they were
 * based on; if someone else saved since then, nothing is written.
 */
export async function updateDocument(
  db: Db,
  userId: string,
  docId: string,
  changes: { title?: string; content?: unknown; baseVersion?: number },
): Promise<DocumentDetail> {
  const before = await requireAccess(db, userId, docId, "edit");

  const title = changes.title === undefined ? null : parseTitle(changes.title);
  const content =
    changes.content === undefined ? null : JSON.stringify(parseContent(changes.content));
  if (title === null && content === null) {
    throw new AppError("invalid_input", "Nothing to update.");
  }
  if (content !== null && changes.baseVersion === undefined) {
    throw new AppError("invalid_input", "baseVersion is required when saving content.");
  }

  // The version test is part of the UPDATE, so two racing saves can't both win.
  const [saved] = await db.query<Pick<DocumentRow, "title" | "content" | "version" | "updated_at">>(
    `UPDATE documents SET
       title = COALESCE($2::text, title),
       content = COALESCE($3::jsonb, content),
       version = version + CASE WHEN $3::jsonb IS NULL THEN 0 ELSE 1 END,
       updated_at = now()
     WHERE id = $1 AND ($3::jsonb IS NULL OR version = $4::integer)
     RETURNING title, content, version, updated_at`,
    [docId, title, content, changes.baseVersion ?? null],
  );
  if (!saved) {
    await requireAccess(db, userId, docId, "edit"); // deleted meanwhile? then 404
    throw new AppError("version_conflict", "This document was changed somewhere else.");
  }
  // Answer with what this UPDATE wrote: a re-read could include someone else's
  // later save, and the client would then overwrite it using that version.
  return toDetail({ ...before, ...saved });
}

export async function deleteDocument(db: Db, userId: string, docId: string): Promise<void> {
  await requireAccess(db, userId, docId, "manage");
  await db.query("DELETE FROM documents WHERE id = $1", [docId]); // shares cascade
}

// ---- Sharing ----

async function sharesOf(db: Db, docId: string): Promise<Share[]> {
  const rows = await db.query<User & { role: ShareRole }>(
    `SELECT u.id, u.name, u.email, s.role
     FROM document_shares s JOIN users u ON u.id = s.user_id
     WHERE s.document_id = $1
     ORDER BY u.name`,
    [docId],
  );
  return rows.map(({ role, ...user }) => ({ user, role }));
}

export async function listShares(db: Db, userId: string, docId: string): Promise<Share[]> {
  await requireAccess(db, userId, docId, "manage");
  return sharesOf(db, docId);
}

/** Grants a role to the user with this email, or changes the one they have. */
export async function setShare(
  db: Db,
  userId: string,
  docId: string,
  email: string,
  role: ShareRole,
): Promise<Share[]> {
  await requireAccess(db, userId, docId, "manage");

  const [target] = await db.query<{ id: string }>("SELECT id FROM users WHERE email = $1", [
    email.trim().toLowerCase(),
  ]);
  if (!target) throw new AppError("invalid_input", "No user has that email address.");
  // Only the owner reaches this point, so this is them sharing with themselves.
  if (target.id === userId) {
    throw new AppError("invalid_input", "You already own this document.");
  }

  await db.query(
    `INSERT INTO document_shares (document_id, user_id, role) VALUES ($1, $2, $3)
     ON CONFLICT (document_id, user_id) DO UPDATE SET role = EXCLUDED.role`,
    [docId, target.id, role],
  );
  return sharesOf(db, docId);
}

export async function removeShare(
  db: Db,
  userId: string,
  docId: string,
  targetUserId: string,
): Promise<Share[]> {
  await requireAccess(db, userId, docId, "manage");
  await db.query("DELETE FROM document_shares WHERE document_id = $1 AND user_id = $2", [
    docId,
    targetUserId,
  ]);
  return sharesOf(db, docId);
}
