# M1-008: Package only runtime extension resources
2026-Jun-21_18:48

## Context

The repository's documented packaging command still referenced the removed
`intercept_page/` directory and omitted the shared runtime modules introduced
during M1. It also depended on a Unix-style `zip` command in a Windows-first
development environment.

## Goal

Make the final M1 archive reproducible, complete, and free of development-only
files.

## Decision

Add `npm run package`, backed by a PowerShell script using
`Compress-Archive`. The archive contains:

- `manifest.json`
- `README.md`
- `background/`
- `content/`
- `popup/`
- `shared/`

Write the result to `dist/rain-wall-v2.zip` and ignore `dist/` in Git.

Keep `icons/.gitkeep` for now because the directory remains intentionally
empty and the M1 manifest does not reference icon assets.

## Alternatives considered

- Keep a documented manual `zip` command. Rejected because it had already
  drifted from the runtime dependency graph and was not available consistently
  on the development machine.
- Add a JavaScript ZIP dependency. Rejected because M1 has no third-party
  dependencies and PowerShell already provides the required archive support.
- Package the entire repository. Rejected because tests, plans, logs, and
  development configuration are not extension runtime resources.

## Reasoning

A checked-in script gives development and release workflows one source of
truth. An explicit runtime allowlist also makes accidental inclusion of specs,
tests, or local project files less likely.

## Risks and implications

The packaging command currently assumes PowerShell 7 (`pwsh`). A future
cross-platform release workflow may replace it with CI-managed packaging.

## Follow-ups

- Add icon assets and include them in the archive when the manifest references
  them.
- Move packaging to release automation if publishing becomes recurring.

## References

- `package.json`
- `scripts/package-extension.ps1`
- `manifest.json`
- `dev-logs/m1-implementation-plan.md`
