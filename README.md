# Docish

A lightweight collaborative document editor: write, import, and share documents.

**Live app:** https://docish.vercel.app

**Walkthrough video:** https://www.loom.com/share/7165e568d4644eda8e539cb11cea4938

![A shared document with the Share dialog open](screenshots/3-share.png)

<details>
<summary>More screenshots</summary>

**Login: who can open what**
![Login page listing three demo users and their access](screenshots/1-login.png)

**Documents**
![Dashboard with owned and shared documents](screenshots/2-dashboard.png)

**Two people edited at once**
![Conflict banner offering to save a copy or load the latest version](screenshots/4-conflict.png)

**Dark mode**
![Editor in dark mode](screenshots/5-dark-mode.png)

</details>

## Run it locally

You need Node.js 22 or newer. There is no database to install and nothing to configure.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Data is stored in `.data/`; delete that folder to start again.

## Demo users

Login is simulated: pick a user, no password. The login page shows what each one can open. Use **Switch user** to change.

| User | Email |
|---|---|
| Alice Johnson | alice@example.com |
| Bob Smith | bob@example.com |
| Carol Lee | carol@example.com |

A new database starts with two sample documents, owned by Alice and shared with Bob: one he can edit, one he can only view. Carol starts with nothing.

Anyone with the live link can use these accounts, so please don't put private content in it.

## Try it in two minutes

1. Sign in as **Alice**, choose **Import file**, and pick `samples/project-brief.md`.
2. Edit it and wait for **Saved**. Refresh: everything is still there.
3. Choose **Share**, pick **Bob Smith**, and add them as a **Viewer**.
4. Switch to **Bob**. The document is under **Shared with me**, and read-only.
5. Copy its address, switch to **Carol**, and open it. She gets "not found".

To see conflict protection, make Bob an **Editor**, open the document as Alice in one browser and as Bob in a private window, then type in both.

## Features

- Create, rename, edit, delete and reopen documents, with autosave
- Bold, italic, underline, three heading levels, bulleted and numbered lists, undo and redo
- Import `.txt`, `.md` and `.docx` files up to 1 MB as new documents
- Share as viewer or editor, change the role, or remove access
- A warning instead of a silent overwrite when two people edit at once
- Light and dark themes, following your system by default

**Import limits:** headings, bold, italic, underline, lists and links are kept. Images, tables, comments and page layout are not. Text files must be UTF-8.

## Checks

```bash
npm test
npm run typecheck
npm run lint
```

The tests run against an in-memory Postgres and cover the permission table, revoked access, conflicting saves, autosave (including failures and unsaved drafts), formatting, imports and forged session cookies.

## Deploy

Any host that runs Next.js will work. Set two variables (see `.env.example`):

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string. Tables and demo users are created on first use |
| `SESSION_SECRET` | Signs the session cookie. Generate one with `openssl rand -base64 32` |

## More

- [ARCHITECTURE.md](ARCHITECTURE.md): design, priorities and tradeoffs
- [AI_WORKFLOW.md](AI_WORKFLOW.md): how AI was used
- [SUBMISSION.md](SUBMISSION.md): what is included
