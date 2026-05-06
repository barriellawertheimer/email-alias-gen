# Email Alias Generator

A small browser extension that generates disposable alias emails from the current tab — locally, in your browser, with no account, no API keys, and no network requests.

It pairs naturally with **any** email setup that supports catch-all routing or plus-addressing:

| You use…                                                    | How it works                                                                                  |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| **SimpleLogin** with a custom domain (catch-all on)         | Generated alias `amazon.74302@yourdomain.com` is delivered to your real inbox via SimpleLogin |
| **AnonAddy / addy.io** custom domain (catch-all on)         | Same — anything `*@yourdomain` is forwarded                                                   |
| **Proton Pass** custom domain (catch-all on)                | Same                                                                                          |
| **Apple iCloud Mail** with a custom domain (catch-all on)   | Same                                                                                          |
| **Fastmail** Masked Email or catch-all on a Fastmail domain | Same                                                                                          |
| **Self-hosted** (Mailcow, Mailu, Postfix `+` alias, etc.)   | Same                                                                                          |
| **Gmail / Outlook / Proton without a custom domain**        | Use **plus-addressing** mode — generates `you+amazon.74302@gmail.com`                         |

Everything is generated client-side. The extension never makes a network request, never registers anything with a third party, and stores all data in `chrome.storage.local`. See [PRIVACY.md](PRIVACY.md).

## Features

- **Provider-agnostic** — works with any catch-all domain or plus-addressed inbox.
- **Customizable format** — pick separator (`.` `-` `_` none), suffix kind (digits / hex / random word / none), suffix length, order, plus-addressing, lowercase forcing.
- **Template mode (advanced)** — for full control, switch the format editor to a single template string with tokens like `{site}`, `{yyyy}`, `{mm}`, `{dd}`, `{rand:N}`, `{hex:N}`, `{word}`, `{counter}`. Example: `{site}-{yyyy}-{rand:4}` → `amazon-2026-8431`.
- **Per-domain format overrides** — your personal catch-all uses one format, your Gmail plus-address uses another.
- **Auto-detect site** from the active tab; user-defined site name overrides for ugly hostnames.
- **Reuse-before-generate** — when you re-visit a site you already have aliases for, the popup surfaces them with one-click Copy / Use so you don't accidentally generate a duplicate.
- **Local history** — searchable, with notes, copy-back, JSON/CSV export. Capped to keep storage small. Disable by setting max to 0.
- **Autofill** the focused email field on the current page (`Use on page` button or context menu).
- **Shortcut overlay** — pressing the keyboard shortcut on a page with a focused email field shows a small in-page overlay with the generated alias plus reuse suggestions; click "Use" to fill the field.
- **Keyboard shortcut** — default `Alt+Shift+E` (rebindable in your browser's extension shortcut settings).
- **Dark mode** — follows your OS preference.
- **Backup / restore** — export everything to JSON and import on another machine.
- **Cryptographically strong randomness** for suffixes.

## Install

### Chrome / Edge / Brave / Opera (load unpacked)

1. Clone or download this repo.
2. Visit `chrome://extensions` (or `edge://extensions`, `brave://extensions`).
3. Toggle **Developer mode** on.
4. Click **Load unpacked** and select the project root (the folder with `manifest.json`).

A Chrome Web Store listing is planned — until it's live, the load-unpacked path above is the recommended install.

### Firefox (temporary install)

1. Clone the repo.
2. Visit `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on…** and select `manifest.json`.

The temporary install lasts until Firefox restarts. For persistent install, use a build from GitHub Releases (signed `.xpi`) once available, or run Firefox Developer Edition with `xpinstall.signatures.required` disabled.

## How to use

1. Click the extension icon on any site.
2. The site name is auto-filled from the hostname; the suffix is randomised; the domain dropdown picks your default.
3. Hit **Copy** (or **Use on page** to autofill the focused email field).
4. Paste the alias into the signup form — your catch-all does the rest.

## What is a catch-all? (60-second version)

A catch-all on a domain you own means **any** address at that domain (`literally-anything@yourdomain.com`) is delivered to your inbox. So you can invent unique addresses on the fly — `amazon@`, `weatherapp@`, `signup-2026-04@` — without registering each one. If a site leaks or sells your address, you know exactly who did it, and you can block that one address forever without affecting any other.

Most modern email forwarders (SimpleLogin, AnonAddy, Proton Pass, iCloud, Fastmail) support catch-all on custom domains. This extension just generates well-formed addresses on the fly so you don't have to invent them yourself.

If you don't have a custom domain, **plus-addressing** mode (`you+anything@gmail.com`) gives you most of the same benefit on Gmail/Outlook/Proton — though some sites strip the `+` part on signup.

## Development

```bash
npm install
npm run lint           # ESLint + web-ext lint (catches CWS/AMO issues)
npm run format         # Prettier
npm run package        # Builds web-ext-artifacts/email_alias_generator-1.1.0.zip for stores
npm run dev:firefox    # Auto-reloading Firefox profile with the extension loaded
```

For Chrome dev: just **Load unpacked** the project root and reload after edits.

See [CONTRIBUTING.md](CONTRIBUTING.md) for more.

## Privacy

- **Zero network requests.** Verify with DevTools → Network panel.
- **Zero telemetry.** No analytics, no error reporting, no phone-home.
- **All data stays in `chrome.storage.local`** on your machine.
- **No API keys** — the extension does not integrate with any provider's API.

Full statement in [PRIVACY.md](PRIVACY.md).

## License

MIT — see [LICENSE](LICENSE).

## Acknowledgements

Built for Proton Mail + SimpleLogin catch-all users, then opened up so anyone with a similar setup on any provider can use it. PRs welcome.
