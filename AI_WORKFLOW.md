# AI workflow note

I ran this project as a small team of AI agents. I set the direction and made the product decisions. The agents wrote nearly all of the code. The hard part of working this way is not producing code, but staying in control of it, so I set up the work around that.

## Tools

| Tool | Used for |
|---|---|
| Claude Code | Planning, orchestrating agents, code, tests and drafting these notes |
| Playwright | Driving the app in a real browser, and recording the demo |
| [Excalidraw](https://excalidraw.com/#json=-CjvTAK7RDte1YwNl2Q3n,twaWo-4plnlyBd0ySflVRA) and Mermaid | Architecture diagrams |

## How I set it up

1. **Decisions before code.** I settled the scope, sharing roles and database schema before the build started.
2. **One written contract.** Shared types, API, permission rules and file ownership were fixed up front, so agents could work in parallel without inventing their own rules.
3. **Parallel build.** One agent built the backend and another the interface, with a lead agent coordinating.
4. **Independent review.** I asked for a separate reviewer that had not built any of it, so it would judge the code and not defend it.
5. **Simple enough to follow.** I asked for simple, maintainable code. Every permission rule goes through one file, so the riskiest part can be checked in one place.

## Where AI sped things up

- The backend and interface were built at the same time.
- Tests for permissions, save conflicts and imports were written alongside the code.
- The review covered failures that are easy to skip under time pressure, such as a dropped database connection.

## What I changed or rejected

| AI output | Outcome |
|---|---|
| Generic styling | Rejected. Rebuilt with shadcn/ui, with light and dark mode |
| Login page that only listed names | Unclear who could do what. It now shows each person's access |
| Share box asking for an email address | Replaced with a list of people to pick from |
| No feedback while pages loaded | Added loading states throughout |

Agent checks also corrected agent work: experimental caching was removed because every page is per-user, and the import limit was cut from 2 MB to 1 MB because some files under 2 MB were refused.

## How I verified it

Passing tests were not treated as proof. These bugs got past the tests:

| Bug, now fixed | Caught by |
|---|---|
| Fast typing after a toolbar click landed in the wrong place | Browser testing |
| Just clicking in a document could trigger a save and a false error | Independent review |
| Browser Back lost text after a failed save | Independent review |
| A dropped database connection could crash the server | Independent review |

- **Correctness:** 36 automated tests, type checks and lint.
- **Access:** agents tested as owner, editor, viewer and outsider, in the interface and the API.
- **Reliability:** forced save conflicts and failed saves, to confirm no text is lost.
- **Live site:** permissions, imports and conflicts rechecked against the deployed app and its database.
- **UX:** I used the app myself, and most of the interface changes above came from that.

**Not covered:** browser tests are not automated in the repo, and there was no load testing.
