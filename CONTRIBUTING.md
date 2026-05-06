# Contributing

Thanks for considering a contribution! This is a small project that aims to stay small — vanilla JS, no bundler, no TypeScript, lightweight tooling. Please read this short guide before opening a PR.

## Quick start

```bash
git clone <your-fork>
cd alias_email_gen
npm install
npm run lint
```

### Run in Chrome

1. Visit `chrome://extensions`.
2. Toggle **Developer mode** on.
3. **Load unpacked** → select the project root.
4. After edits, click the reload icon on the extension card.

### Run in Firefox

```bash
npm run dev:firefox
```

This launches a clean Firefox profile with the extension auto-loaded and reloaded on file change.

## Project layout

```
alias_email_gen/
├── manifest.json            # MV3 manifest (Chrome + Firefox via browser_specific_settings)
├── src/
│   ├── popup.{html,js}      # Toolbar popup UI
│   ├── options.{html,js}    # Settings + history + backup
│   ├── background.js        # Service worker: keyboard command + context menu
│   └── lib/                 # Pure modules: no DOM, no chrome.* (except storage.js)
│       ├── generate.js      # Random suffixes + buildAlias()
│       ├── format.js        # Format model + validation
│       ├── site.js          # Hostname → site slug + override lookup
│       ├── storage.js       # chrome.storage.local wrapper + schema migration
│       └── autofill.js      # Function injected into the page via chrome.scripting
└── assets/icons/            # PNG icons (16/32/48/128)
```

`src/lib/*.js` should stay pure and DOM-free (with `storage.js` as the only `chrome.*` consumer). That keeps them trivial to reason about and easy to unit-test if anyone adds a test framework.

## Coding style

- Vanilla ES2023 modules. No frameworks, no TypeScript, no JSX.
- Prettier (`npm run format`) for formatting.
- ESLint (`npm run lint`) for correctness.
- Default to **no comments**. Only add one when the _why_ is non-obvious.
- Don't add features beyond what the task requires. Three similar lines beat a premature abstraction.
- Stay local-first. Anything that would make a network request, require an API key, or send telemetry is out of scope for this project — open an issue first to discuss.

## PR checklist

- [ ] `npm run lint` passes
- [ ] Tested in Chrome (load unpacked)
- [ ] Tested in Firefox (`npm run dev:firefox`) if changing UI or background/manifest behavior
- [ ] Updated [CHANGELOG.md](CHANGELOG.md) under "Unreleased"
- [ ] Updated [README.md](README.md) if user-visible behavior changed

## Reporting bugs

Use the bug template in [.github/ISSUE_TEMPLATE/bug.md](.github/ISSUE_TEMPLATE/bug.md). Please include browser + version, steps to reproduce, and a screenshot of the relevant DevTools console output.

## Code of conduct

This project follows the [Contributor Covenant 2.1](CODE_OF_CONDUCT.md).
