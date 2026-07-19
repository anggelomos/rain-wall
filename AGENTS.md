# Repository Guidelines

## Build, Test, and Development Commands
- `chrome://extensions` → enable Developer Mode → **Load unpacked** → select the repo root. This is the primary “build” loop; Chrome recompiles resources on save.
- `npm test` runs the complete Node test suite.
- `npm run package` creates `dist/rain-wall-v2.zip` with only the runtime extension files.
- `npx chrome-webstore-upload upload --source dist/rain-wall-v2.zip` (optional) can publish once API credentials are configured.

## Coding Style & Naming Conventions
- Use 2-space indentation across JS, HTML, and CSS (see `content/content.js` for reference); favor `const`/`let` and early returns.
- JavaScript identifiers follow `camelCase`; CSS classes and files use `kebab-case`; directories stay lowercase with hyphens.
- Keep DOM-building templated strings readable by extracting reusable snippets; comment only when intent is non-obvious (e.g., async storage flows).
- No bundler is configured—write browser-ready ES2020 code and avoid Node-only globals.

## Testing Guidelines
- Reload the unpacked extension before manual QA.
- Validate popup add, remove, recategorization, exact allowed sub-domains, title-replacement preview, and sync persistence after reopening the popup.
- On a managed domain, verify the page never remains hidden; on an exact allowed sub-domain, verify RainWall scripts are excluded.
- Inspect `chrome.scripting.getRegisteredContentScripts()` from service-worker DevTools when changing registration behavior.
- Check `chrome://extensions/?errors` and the service-worker console for extension errors or unhandled promise rejections.

## Development Logs
- Store milestone implementation plans in `dev-logs/` using
  `m{n}-implementation-plan.md`, for example
  `dev-logs/m1-implementation-plan.md`.
- Keep implementation plans current when material scope, sequencing, testing,
  or acceptance criteria change during development.
- Store decision logs in `dev-logs/` using the template and naming rules in `dev-logs/README.md`.
- Logs explain meaningful decisions and their reasoning.
- Log meaningful decisions, you can decide what's a meaningful decision but just as reference, it could be considered a meaningful decision when it involves alternatives, defines behavior or boundaries, resolves ambiguity, accepts a tradeoff, or would help future debugging or modification.
- Every commit should normally include at least one new log and may include multiple logs for independent decisions.
- A commit may omit logs when it is purely mechanical and introduces or revises no meaningful decision, such as formatting or typo corrections.
- Before each commit, review the change with the user and brainstorm, identify, and finalize its required logs.
- At each completed implementation-slice review, summarize what was implemented
  and list the concrete automated and manual deliverables the user can verify.

## Commit Guidelines
- Keep each commit small and focused on one logical change. Separate unrelated fixes, refactors, and formatting changes.
- Format commit titles as `<type>: <short summary>` or `<type>(<scope>): <short summary>` when a scope adds clarity.
- Use one of these types:
  - `feat`: new user-facing behavior
  - `fix`: bug fix
  - `docs`: documentation-only change
  - `refactor`: code change with no intended behavior change
  - `test`: test or QA-related change
  - `chore`: maintenance, tooling, or dependency change
- Write the summary in the imperative mood, keep it concise (preferably under 72 characters), and omit the trailing period.
- Add a body only when needed to explain why the change was made, important implementation details, or testing performed. Separate it from the title with a blank line.
- Examples:
  - `feat(popup): add domain session controls`
  - `fix(content): prevent duplicate intercept overlays`
  - `docs: clarify manual QA steps`
- PRs should describe the user-facing behavior, affected files, screenshots for UI changes, and manual test results. Link related issues and confirm the `manifest.json` version is bumped when shipping.
