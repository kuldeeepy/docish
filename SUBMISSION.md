# Submission

| | |
|---|---|
| **Live app** | https://docish.vercel.app |
| **Git repository** | https://github.com/kuldeeepy/docish |
| **Walkthrough video** | see `VIDEO_URL.txt` |
| **Test accounts** | Alice, Bob and Carol, on the login page. No passwords |

## What is included

Paths are for the Drive folder. In the Git repository, `source-code/` is the root.

| Item | Where |
|---|---|
| Source code | `source-code/` (app in `src/`, tests in `tests/`) |
| Setup and run instructions | `README.md` |
| Architecture note, with diagrams | `ARCHITECTURE.md` ([view on GitHub](https://github.com/kuldeeepy/docish/blob/main/ARCHITECTURE.md) to see them drawn) |
| AI workflow note | `AI_WORKFLOW.md` |
| Video link | `VIDEO_URL.txt` |
| Screenshots | `screenshots/` |
| Sample file for import | `source-code/samples/project-brief.md` |

The quickest way to review sharing is the two-minute walkthrough in `README.md`.

## What works

- Create, rename, edit, autosave, reopen and delete documents
- Bold, italic, underline, headings, bulleted and numbered lists
- Import `.txt`, `.md` and `.docx` files up to 1 MB
- Share as viewer or editor, change a role, remove access, all enforced by the server
- Conflict warning when two people edit the same document
- Light, dark and system themes

## What is incomplete or simplified

- **Login is simulated.** Anyone with the link can act as any demo user.
- **No real-time co-editing.** A conflict offers "save as a copy", not a merge.
- **Imports drop** images, tables, comments and page layout.

## Next, with 2 to 4 more hours

1. Show who else has the document open
2. Version history
3. Automated browser tests for sharing and conflicts
