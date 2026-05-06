# Changelog

All notable user-visible changes are recorded here. Dates are YYYY-MM-DD.

## [1.2.0] — 2026-05-05

This release reduces friction on sites you sign up to repeatedly and adds an advanced template mode for users who want full control over the local-part shape. Generation stays purely local — no network requests, no telemetry, no API keys.

### Added

- **Reuse-before-generate.** When the popup opens on a site you already have aliases for, the matching history entries appear above the generated alias with one-click Copy / Use buttons. Cuts down on accidental duplicate aliases for sites you re-visit.
- **Template format mode.** A new "Use template (advanced)" toggle in the format editor exposes a single template string controlling the entire local part. Supported tokens: `{site}`, `{yyyy}`, `{yy}`, `{mm}`, `{dd}`, `{rand:N}`, `{hex:N}`, `{word}`, `{counter}`. Example: `{site}-{yyyy}-{rand:4}` → `amazon-2026-8431`.
- **Per-(site, domain) counter.** The `{counter}` template token reads a persistent, per-(site, domain) integer that bumps each time you commit a new alias. So `{site}-{counter}` produces `amazon-1`, `amazon-2`, `amazon-3` over time.
- **Shortcut overlay.** Pressing the keyboard shortcut on a page with a focused email field now shows a small in-page overlay with the generated alias and any reuse suggestions for that site. Click "Use" to fill the field. The previous silent-autofill behaviour is preserved as a fallback when no field is focused. No new permissions required.

### Changed

- Storage schema bumped to v3. A v2 → v3 migration runs silently on first launch and seeds the new `counters` map as empty.
- `buildAlias` now accepts an optional `ctx.counter` argument used by the template engine; behaviour for non-template formats is unchanged.

### Browser support

- Chrome 116+ and other Chromium browsers (Edge, Brave, Opera).
- Firefox 115+.

### Out of scope (for context)

- Always-visible inline page badge — deferred to a future release. Would require a new `<all_urls>` host permission, and v1.2.0 keeps the permission surface unchanged.
- Provider API integrations and cloud sync remain out of scope as documented in v1.1.0.

## [1.1.0] — 2026-05-04

This release reorganizes the extension for outside contributors and adds the polish needed for store submission. Generation stays purely local — no network requests, no telemetry, no API keys.

### Added

- Customizable alias format: separator (`.` `-` `_` none), suffix kind (digits / hex / random word / none), suffix length, order (site-first or suffix-first), force-lowercase toggle.
- Plus-addressing mode: domains entered as `you@gmail.com` produce `you+alias@gmail.com` so the extension also works for users without a custom catch-all domain.
- Per-domain format overrides — different domains can use different formats.
- Local history with search, per-entry notes, copy-back, JSON and CSV export, configurable cap, FIFO eviction, and a "disable history" option (set max to 0).
- Site-name override map for shortening long hostnames (e.g. `news.ycombinator.com` → `hn`).
- "Use on page" button and matching right-click menu item that fill the focused email field on the current tab. Triggers React/Vue change detection by dispatching `input` and `change` events.
- Default keyboard shortcut `Alt+Shift+E` (rebindable in your browser's extension shortcut UI) for one-press generate + autofill + clipboard.
- Backup: export full settings + history as JSON; import on another machine.
- Dark-mode styling that follows the OS preference.
- Cryptographically strong randomness (`crypto.getRandomValues` with rejection sampling) for all suffixes.
- Storage migration from the v1.0 schema runs silently on first launch.
- First-run popup state guides the user to add a domain instead of falling back to `example.com`.

### Changed

- Project layout: source moved into `src/` with a pure `src/lib/` of generation, format, storage, and site-slug helpers. Manifest paths updated.
- Extension version bumped to 1.1.0.

### Browser support

- Chrome 116+ and other Chromium browsers (Edge, Brave, Opera).
- Firefox 115+ via `browser_specific_settings`. Tested with `web-ext run`.

### Tooling

- Added `package.json` scripts for `lint`, `format`, `package`, and `dev:firefox`.
- Added ESLint flat config and Prettier config.
- Added GitHub Actions workflow that lints on pull requests and produces an unsigned zip artifact on tagged releases.
- Added contributor docs: README, CONTRIBUTING, PRIVACY, CODE_OF_CONDUCT, issue and PR templates.

### Out of scope (for context)

- No provider API integrations (SimpleLogin / AnonAddy / Fastmail / Firefox Relay create-via-API). The local-only model is a deliberate design choice; opening a discussion issue first is encouraged for anyone interested in changing this.
- No cloud sync. Use Backup / Restore to move between machines.

## [1.0.0]

Initial release — single-popup extension that generated `sitename.NNNNN@domain` and copied to clipboard.
