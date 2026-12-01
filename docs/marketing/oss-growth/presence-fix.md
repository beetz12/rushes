# Rushes presence fix (2026-12-01)

Audit before: description FAIL (empty), topics FAIL (0), homepage FAIL (empty),
release WARN (v0.2.6 unsigned prerelease), README keyword WARN, good first
issues WARN (0 open), traffic 1 view / 1 unique in 14 days, 0 stars.

| Field | Value | Status |
|---|---|---|
| Description | Open source Loom alternative for Mac: screen, camera, mic and system audio as separate files. CLI + MCP for AI agents. | APPLIED 2026-12-01 (David approved in thread) |
| Topics | ai-agents, claude, cli, electron, loom-alternative, macos, mcp-server, open-source, screen-recorder, screen-recording, self-hosted, swift, transcription, video-editing | APPLIED 2026-12-01 |
| Homepage | https://github.com/beetz12/rushes/blob/main/docs/coming-from-loom.md, switch to https://beetz12.github.io/rushes/ once Pages is live | APPLIED (interim) |
| README tagline | "The open source Loom alternative for Mac that gives you the files." | in this PR |
| README starter-issues line | no longer claims "six" (0 were open) | in this PR |
| Social preview | `site/assets/social-preview.png` (1280x640) | owner step: Settings > General > Social preview |
| Release | notarized lane exists in release.yml but all 6 signing secrets are missing | owner step: add RUSHES_DEVELOPER_ID_P12, RUSHES_DEVELOPER_ID_P12_PASSWORD, RUSHES_SIGN_IDENTITY, APPLE_API_KEY_P8, APPLE_API_KEY_ID, APPLE_API_ISSUER, then dispatch release.yml with lane=notarized |
| Good first issues | 4 scoped issues from ROADMAP "contribution directions" | see issues labelled good first issue |
| GitHub Pages | `site/` + `.github/workflows/pages.yml` | owner step: Settings > Pages > Source: GitHub Actions, after merge |
