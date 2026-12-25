# Architecture note

## System design

One Next.js app holds the interface and the API.

![System design: browser, API routes, document service, Postgres](diagrams/system-design.png)

<details>
<summary>Mermaid source</summary>

```mermaid
flowchart LR
    UI["Browser<br/>React + Tiptap editor"] -->|JSON| API["API routes<br/>Who are you?<br/>Is the input valid?"]
    API --> DOC["Document service<br/>Every permission rule"]
    DOC --> DB[("Postgres<br/>users, documents, shares")]
```

</details>

| Part | Where |
|---|---|
| Interface | `src/components` |
| API routes | `src/app/api` |
| Document service | `src/lib/documents.ts` |
| Database | `src/lib/db.ts`: Neon in production, embedded Postgres locally |

Three tables: `users`, `documents`, and `document_shares` (one row per person per document, with a role).

## User journey

![User journey: Alice creates, edits and shares with Bob; Carol sees not found](diagrams/user-journey.png)

<details>
<summary>Mermaid source</summary>

```mermaid
flowchart LR
    A["Alice<br/>creates or imports"] --> E["Edits<br/>autosaved"]
    E --> S["Shares<br/>with Bob"]
    S -->|as viewer| V["Bob can read"]
    S -->|as editor| W["Bob can edit"]
    S -->|not shared| C["Carol sees<br/>not found"]
```

</details>

## What I prioritized, and why

The brief is wide, so I put depth into one story: *Alice writes or imports a document, shares it with Bob, and nobody loses work or sees something they shouldn't.*

**1. Access is enforced on the server.** Login is simulated, but authorization is not. Every read and write goes through one function, `requireAccess`, so the rules exist in exactly one place.

| | Owner | Editor | Viewer | No access |
|---|---|---|---|---|
| Read | yes | yes | yes | 404 |
| Edit, rename | yes | yes | 403 | 404 |
| Share, delete | yes | 403 | 403 | 404 |

People without access get "not found", not "forbidden", so the app doesn't reveal that a document exists.

**2. Saving never silently destroys someone's work.** As soon as sharing exists, two people can have the same document open. Each content save names the version it started from, and the database only accepts it if that version is still current. Otherwise the user chooses: save their text as a copy, or load the latest version.

![Save conflict: Bob saves first, so the older save from Alice is refused](diagrams/save-conflict.png)

<details>
<summary>Mermaid source</summary>

```mermaid
sequenceDiagram
    participant A as Alice
    participant S as Server
    participant B as Bob
    Note over A,B: Both open version 1
    B->>S: Save, based on version 1
    S-->>B: Saved as version 2
    A->>S: Save, based on version 1
    S-->>A: Refused, version 2 exists
    Note over A: Save as a copy, or load the latest
```

</details>

If a save fails, the text stays on screen with a Retry button. If the user leaves with the browser's Back button, it is kept and restored when they reopen the document in that tab.

**3. Formatting survives.** Content is stored as the editor's own JSON rather than HTML. The browser and the server share one definition of what a document may contain (`editor-extensions.ts`), and the server checks content against it before storing. Imported files go through the same check.

## Main decisions

| Decision | Instead of | Why |
|---|---|---|
| Tiptap | Building an editor | Rich-text editing has many edge cases, and none of them are what this product is about |
| Whole document as one JSON value | A row per paragraph | It is always loaded and saved whole |
| Conflict check on save | Real-time co-editing | Protects work at a fraction of the cost and infrastructure |
| Plain SQL | An ORM | Three tables and about ten queries |
| Embedded Postgres (PGlite) locally | SQLite, or Docker | Reviewers need no setup, and the SQL is the same as in production |
| Seeded users | Real sign-up | The brief allows it, and reviewers can switch user in one click |

## Deliberately left out

- **Real-time co-editing and cursors.** The largest item, and it needs its own sync infrastructure.
- **Comments, suggestions, version history, export.** Useful, but not needed to prove the core flow.
- **Real authentication.** Only `src/lib/session.ts` and the login page would change.
- **Images and tables**, including those in imported files.
- **Migrations.** The schema is created on first connection. A real product needs a migration tool.

## Known limits

- Anyone with the live link can act as any demo user, so it should only hold demo content.
- A conflict offers a copy, not a merge.
- Unsaved text is kept in memory only, so closing the tab after ignoring the browser's warning loses it.
- All tabs in one browser share a login. Use a private window to act as two users at once.
- If a save succeeds but its response is lost, the retry shows a conflict. No text is lost.

## With another 2 to 4 hours

1. Show who else has the document open, so conflicts become rare.
2. Version history, which the `version` column already points towards.
3. Browser tests in CI for the share and conflict flows, which are checked in a browser but not in CI.
