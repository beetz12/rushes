# Changelog

Notable changes to Rushes. Versions follow [Semantic Versioning](https://semver.org/).
Builds are unsigned previews until Rushes has an Apple Developer ID; see
[docs/install.md](docs/install.md) before opening one.

## Unreleased

### Added
- Edit timeline: the recording's waveform with drag handles to trim, drag
  across to select and delete a section, and click to move the playhead.
- Zoom at playhead: click the video where the zoom should centre.
- README screenshots.

### Changed
- The microphone is on by default. Without microphone access Rushes records
  without your voice and says so, instead of blocking the recording.
- After Stop the take opens full size with one main action, Create share link.
  Background processing is listed at the top with plain labels.
- A transcript that needs Apple's speech model offers "Download and
  transcribe" in one click.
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
