# Diagnosis: pages that will not open

No code or data was changed. Nothing below is applied until you approve.

## What was checked and what happened

| Check | Result |
| --- | --- |
| Preview, signed in (animeroaster345@gmail.com, admin role): /dashboard, /reports, /jobs, /research, /voice-analysis, /workspace, /about, /contact | All opened with content. No blank screen, spinner, redirect, console error or failed request. |
| Preview, signed out | /research, /about, /contact open. /dashboard, /reports, /jobs, /voice-analysis redirect to the sign-in page, as designed. |
| Published site, signed out | Same as the preview. |
| /voice (preview and published) | 404 "page not found". The Voice AI page lives at /voice-analysis; the menu links there correctly. |
| Published site in a browser that blocks site storage | Every page, including Research, About and Home, fails with "This page didn't load". Console: `SecurityError: The operation is insecure.` |
| Preview in the same storage-blocked browser | All pages open normally. |
| Published site error and visit records, last 7 days | None recorded. |
| Sign-in service error log, last 7 days | No errors. |

## Finding 1: the published site is on an older version (confirmed)

- Published from commit `06d7552`, dated 21 Nov 2026.
- Latest saved version and preview: `a7dea16`, dated 16 Dec 2026.
- The published site is 12 commits behind. It lacks the Research "Reference datasets" section, the Dashboard and Jobs failure reasons, the frame-rate and interval work, and the wording changes.

## Finding 2: the published version crashes on every page when the browser blocks site storage (reproduced)

- Error: `SecurityError: The operation is insecure.`, shown to the visitor as "This page didn't load".
- Responsible line, in the published version only: `src/integrations/supabase/previewAuthStorage.ts` line 58, `if (!projectId || !framed) return localStorage;`. Reading the browser's storage throws when it is blocked (private mode, strict privacy settings, cookies turned off, some in-app browsers). The menu bar loads this on every page, so public pages fail too.
- The current code already handles this (line 70, `return safeLocalStorage();`), which is why the preview works.
- This matches the report (Research and all other panels fail together), but it is not confirmed that the reporting user's browser blocks storage.

## Finding 3: role and guard code (no failure found, two weak points)

- Both existing accounts have the admin role. Admin-only paths (Workspace roles, Research reference data) loaded without errors. Role policies use the security-definer `has_role`, so no policy loop.
- `src/routes/_authenticated/route.tsx` lines 7-8: the guard contacts the sign-in service on every protected page. Any error, including a brief network failure, sends the user to the sign-in page. `src/routes/auth.tsx` lines 24-26 then sees the stored session and sends them to the Dashboard, whose loader (`dashboard.tsx` lines 61-62) repeats the check and shows an error.
- No protected page has a loading state while that check runs, so a slow connection shows a blank page until it answers.

## Not checked

- A signed-in account with no role: none exists, and creating one changes data.
- The published site while signed in: the sandbox sign-in only works on the preview.

## Proposed fix (awaiting approval)

1. Publish the current version. This replaces the 21 Nov build and removes the storage crash. No code change needed.
2. Ask the affected user which address they use, which browser, and what they see on screen; have them retry after the publish.
3. Optional, guard hardening in `src/routes/_authenticated/route.tsx`: read the stored session first, redirect to sign-in only when there is no session or the service says it is invalid, and show a retry message on a network failure. Add a loading state for protected pages.
4. Optional: redirect /voice to /voice-analysis.
5. Optional: create a temporary role-less test account, open every page with it, then remove it.

## Technical details

- Publish state: `published_commit_sha 06d7552…`, `published_at 2026-11-21T04:52:15Z`, `has_unpublished_changes true`. Preview build `a7dea16…`, in sync.
- Storage block was simulated by making `window.localStorage` throw a `SecurityError` before page scripts run.
- With storage blocked, the current code keeps the session in memory only, so that user must sign in again after each full page reload.
