# Starter issues (drafts, not posted)

The README tells contributors that starter issues are labeled, but on 2026-12-01
the repo had 0 open `good first issue` issues. These four come from ROADMAP.md
"Contribution directions we want help with". Post them only after David's OK;
each gets the labels shown.

## 1. Add a fixture-based regression test for a recorded session
Labels: `good first issue`, `help wanted`

Rushes writes screen, camera, mic and system audio as separate files on one
clock. Add one test under `Tests/RushCoreTests` that loads a small fixture
session and checks the track files share the same start time within a stated
tolerance. Done when `swift test` runs it and it fails if one track's start
time is shifted.

## 2. Write a "first recording in 5 minutes" guide
Labels: `good first issue`, `documentation`

`docs/install.md` covers installing. Add `docs/first-recording.md`: install,
grant Screen Recording and Microphone permissions, record 30 seconds, find the
four files, open one in an editor. Screenshots welcome. Link it from the README.

## 3. Self-host sharing: step-by-step deploy check
Labels: `good first issue`, `documentation`, `help wanted`

Follow `docs/self-host-sharing.md` from a clean account and note every step
that is missing, unclear or out of date. Open a PR with the fixes. Done when
someone new can publish a share link by following the page alone.

## 4. Viewer: keyboard and screen-reader pass
Labels: `good first issue`, `accessibility`

Check the share viewer with keyboard only and with VoiceOver: play/pause,
seek, captions, download. List what fails and fix one item per PR (for
example a missing label on the play button).
