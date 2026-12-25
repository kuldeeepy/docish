# AI workflow note

## Tools

- **Claude Code** (desktop app) for planning, code, tests, browser checks and drafting these documents. Nearly all of the code was written by AI under my direction.
- One lead agent split the work. Two cheaper agents built the backend and the interface in parallel, and a separate agent reviewed the result.

## How I worked

1. **Understand before building.** I first stopped the AI from coding and talked through the brief: what is really being tested, what to cut, and who may do what.
2. **Agree on the design.** I asked for the approach and the database schema up front, and approved them before any app code was written.
3. **Write a contract, then split.** Shared types, the API, the permission table and file ownership were written down first, so two agents could work at once without colliding.
4. **Review with fresh eyes.** The reviewer was given the code and the requirements, but not the builders' opinions.
5. **Fix, then check again** in a real browser.

## Where AI sped things up

- Backend and interface were built at the same time, against one contract.
- Tests for the whole permission table, conflicts and imports came with the code.
- The review ran a production build and a simulated database failure, which I would probably have skipped in this timebox.

## What I decided, changed or rejected

| AI output | What happened |
|---|---|
| Default styling | I rejected it as generic and asked for shadcn/ui, plus light and dark mode |
| Login page listing only names | I found it unclear who could do what. It now shows live access counts, and a new database starts with sample documents |
| Share dialog asking for an email address | I asked for options instead. It is now a list of people who don't have access yet |
| Delete dialog that ignored outside clicks, full-width title box, cramped menus | Fixed after I used the app myself |
| Framework template with experimental caching switched on | Removed: every page here is per-user |
| 2 MB import limit in the AI's own spec | Wrong: some files under it were refused. Now 1 MB, with a clear message |

## Bugs found by checking, not by generating

| Bug | Found by |
|---|---|
| Toolbar clicks briefly took focus from the editor, so fast typing landed in the wrong place | Browser testing |
| Clicking in some documents triggered a save, and showed viewers a false error | Independent review |
| Browser Back lost text if saving had failed | Independent review |
| A dropped database connection could crash the server | Independent review |

All of the review bugs had passed the test suite at the time. The first three now have regression tests or were rechecked in the browser.

## How I verified it

- **Correctness:** 36 automated tests, type checks and lint.
- **Access:** tested as owner, editor, viewer and outsider, through both the interface and the API.
- **UX:** the main flows in a real browser, in light and dark mode and at phone width.
- **Live site:** permissions, `.md` and `.docx` import, size limits and conflicts rechecked against the deployed app and its real Postgres.
- **Reliability:** forced save conflicts and failed saves, to confirm no text is lost.

**Demo video:** the screen recording was scripted with Playwright against the live site.

**Not covered:** no automated browser tests, and no load testing.
