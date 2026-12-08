---
layout: default
title: What's new
---

<!-- Generated from CHANGELOG.md by scripts/package.js. Edit CHANGELOG.md instead. -->

# What's new

All notable changes to Lucid are listed here. Lucid follows [semantic versioning](https://semver.org): patch releases fix bugs, minor releases add features, major releases change how Lucid works.

## [1.0.0] - 2026-12-08

The first public release.

### Added
- Reading settings: four themes (Auto, Light, Sepia, Dark), four typefaces including Atkinson Hyperlegible and OpenDyslexic, and controls for text size, line spacing and line length. Settings sync across your Chrome profile.
- Key points: a short list of an article's main points, written on your device by Chrome's built-in AI.
- Listen: read the article aloud with your system voices, with the current paragraph highlighted.
- Contents sidebar for long articles, a reading progress line and reading-time estimate.
- Focus mode, which dims everything except the paragraph you're reading.
- Show original on every simplified paragraph, with a visible note when a name or number may have changed.
- Right-click any selected text and choose **Simplify with Lucid** to see it in plain words.
- Keyboard shortcut **Alt+Shift+R** to open and close the reader.
- A welcome guide, redesigned popup and settings page.
- Update notices for copies installed from GitHub releases.

### Changed
- Lucid now runs only on pages where you open it, instead of on every site. Install no longer asks to read all your data on all websites.
- Cloud providers need a one-time permission when you turn cloud mode on.
- Cloud rewriting with Anthropic uses Claude Haiku 5.5 by default. You can choose another model in Settings.

### Fixed
- The popup now shows the correct privacy mode for the current site.
- Cancelling a cloud job stops the network request.
- Article HTML is cleaned before display, so page scripts and inline handlers can't run inside the reader.
