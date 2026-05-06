# Privacy Policy — Email Alias Generator

Effective date: 2026-05-04

This extension is local-first by design. It does not collect, transmit, sell, or share any personal information.

## What it accesses

- **The hostname of the active tab** — used to suggest a site name slug for the alias. Read only when you open the popup or trigger the keyboard/context-menu shortcut. Never transmitted.
- **`chrome.storage.local`** — stores your alias domains, format settings, site-name overrides, and (optionally) a local history of generated aliases. Never transmitted.
- **The clipboard** — written to when you click Copy or Use on page. Never read.
- **The active tab's DOM** (only when you grant the optional `scripting` permission and click "Use on page" or use the shortcut) — fills the focused email field. The extension does not read other page content.

## What it does NOT do

- No network requests. Confirm with browser DevTools → Network tab while using every feature.
- No analytics, telemetry, crash reporting, A/B tests, or remote configuration.
- No third-party services. The extension does not call SimpleLogin, AnonAddy, Fastmail, or any other API. Aliases are generated locally as plain strings — they work because **you** have configured a catch-all or plus-addressing on a domain you control.
- No accounts, sign-up, or login.
- No data sharing with the developer or any third party.

## Permissions explained

- `activeTab` — read the current tab's URL when the popup is open or the shortcut is pressed.
- `storage` — save your settings and history locally.
- `scripting` (optional, requested at first use of "Use on page") — inject the autofill helper into the active tab.
- `contextMenus` (optional) — add the "Generate alias email for this site" right-click item on email fields.

## Your data

It lives on your machine. Export it any time from **Settings → Backup → Export everything**. Delete it any time by removing the extension or clearing **Settings → History → Clear all**.

## Contact

Open an issue on the project's GitHub repository.
