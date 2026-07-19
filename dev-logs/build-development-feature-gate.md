# Build: Gate temporary controls behind development builds
2026-Jul-18_02:00

## Context

Twenty-second breathing and session durations are useful for manual testing but
must not appear in a Chrome Web Store production package.

## Goal

Retain fast testing controls without exposing them accidentally to normal users.

## Decision

Packaging reads `RAINWALL_ENVIRONMENT`. Only the exact value `development` adds
`version_name: development` to the staged manifest. Runtime UI and background
validation use that manifest marker to enable the temporary durations. Every
other value, including an unset variable, creates a production build. Packaging
also creates `dist/rain-wall-build` as the canonical load-unpacked directory.

## Alternatives considered

- Keep a user-facing testing toggle. Rejected because production users could
  enable unsupported durations accidentally.
- Read an environment variable at runtime. Rejected because browser extensions
  cannot access the packaging shell environment.
- Maintain separate source manifests. Rejected because they can drift.

## Reasoning

A generated manifest marker provides a small build-time boundary without adding
a bundler or maintaining parallel source trees. Background validation ensures a
forged message cannot bypass the production UI restriction.

## Risks and implications

Loading the repository root directly is production-mode. Developers who need
the temporary controls must package with the environment variable and load
`dist/rain-wall-build`.

## Follow-ups

Remove the temporary controls entirely when short-duration manual testing is no
longer useful.

## References

- `scripts/package-extension.ps1`
- `content/content.js`
- `background/background.js`
- `README.md`
