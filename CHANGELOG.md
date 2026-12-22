# Changelog

Notable changes to Rushes. Versions follow [Semantic Versioning](https://semver.org/).
Builds are unsigned previews until Rushes has an Apple Developer ID; see
[docs/install.md](docs/install.md) before opening one.

## Unreleased

### Changed
- The README build steps now state that full Xcode is required. The Command
  Line Tools alone cannot build the engine.
- The desktop app's `package.json` now declares Apache-2.0, matching the repo
  license.
- Removed internal planning notes, run logs and personal file paths from the
  repository.

## 0.2.7

### Fixed
- First launch: the Access window replaces the recorder until you press
  Continue, so the two no longer open on top of each other.
- Each Allow button in the Access window works on its own. When macOS shows no
  prompt, the button opens the right System Settings pane instead.
- The drag-to-Settings card appears only after System Settings opened and the
  permission is still off.
- The drag card loads the app icon from a bundled PNG. Before, loading it from
  the app bundle could crash Rushes.
- Quitting waits for a draft save only when an edit is open.

## 0.2.6 and earlier

Preview builds published on
[GitHub Releases](https://github.com/beetz12/rushes/releases).
