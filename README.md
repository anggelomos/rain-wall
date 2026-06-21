# RainWall

RainWall is a Chrome extension that adds a deliberate reflection pause before
opening distracting websites.

## Development

Run the automated tests:

```sh
npm test
```

Create the distribution archive:

```sh
npm run package
```

The archive is written to `dist/rain-wall-v2.zip`.

Load the extension in Chrome:

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Select **Load unpacked** and choose this repository's root directory.
4. After making changes, reload RainWall from the extensions page.

For manual QA, manage rules through the popup, reopen it to verify sync
persistence, confirm managed pages never remain hidden, and check
`chrome://extensions/?errors` for extension errors.

## Documentation

Implementation plans and decision logs live in [`dev-logs/`](dev-logs/README.md).
Canonical product specifications live in [`docs/plans_and_specs/`](docs/plans_and_specs/).
