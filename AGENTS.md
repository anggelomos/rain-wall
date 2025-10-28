# Repository Guidelines

## Project Structure & Module Organization
- `manifest.json` declares the MV3 service worker, permissions, and shared assets.
- `background/background.js` owns tab-management logic; `content/` injects the intercept overlay and styling; `popup/` drives the user controls; `intercept_page/` stores the fallback HTML; `icons/` holds browser-facing artwork.
- Keep interception logic in `content/content.js` and UI tweaks in the matching CSS files so updates remain isolated.

## Build, Test, and Development Commands
- `chrome://extensions` → enable Developer Mode → **Load unpacked** → select the repo root. This is the primary “build” loop; Chrome recompiles resources on save.
- `zip -r dist/rain-wall.zip manifest.json background content popup intercept_page icons README.md` packages the extension for distribution; ensure `dist/` exists before running.
- `npx chrome-webstore-upload upload --source dist/rain-wall.zip` (optional) can publish once API credentials are configured.

## Coding Style & Naming Conventions
- Use 2-space indentation across JS, HTML, and CSS (see `content/content.js` for reference); favor `const`/`let` and early returns.
- JavaScript identifiers follow `camelCase`; CSS classes and files use `kebab-case`; directories stay lowercase with hyphens.
- Keep DOM-building templated strings readable by extracting reusable snippets; comment only when intent is non-obvious (e.g., async storage flows).
- No bundler is configured—write browser-ready ES2020 code and avoid Node-only globals.

## Testing Guidelines
- Manual QA: reload the unpacked extension, open a targeted site (e.g., youtube.com), and confirm the intercept overlay enforces the 40-character minimum before unlocking.
- Validate popup actions by toggling rain effects on neutral sites and checking `chrome.storage.sync` persistence via DevTools > Application.
- When modifying tab-close or messaging logic, watch `chrome://extensions/?errors` for runtime logs and ensure no unhandled promise rejections.

## Commit & Pull Request Guidelines
- Follow the short, imperative summaries used in the history (`initial mvp of the extension`); scope commits narrowly per functional change.
- PRs should describe the user-facing behavior, affected files (e.g., `content/*`, `popup/*`), screenshots for UI shifts, and manual test notes.
- Link related issues, request review from a maintainer familiar with Chrome extensions, and confirm `manifest.json` version bumps when shipping.
