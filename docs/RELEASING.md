# Releasing Shelf

Releases are built by `.github/workflows/release.yml` when a `v*.*.*` tag is pushed. The workflow builds macOS (Apple Silicon DMG), Windows (NSIS installer) and Linux (AppImage and .deb), writes `SHA256SUMS.txt`, and attaches everything to a **draft** release. Nothing is public until the draft is published.

## Checklist

1. `version` in `package.json` is the new version, and `CHANGELOG.md` has a section for it with today's date.
2. Checks pass locally:
   ```bash
   node --test server/test/*.test.js
   npm run lint
   ```
3. Build the real installer for your platform, install it, and launch it. `electron-builder --dir` is not enough: it keeps dev dependencies around, so a missing runtime dependency only shows up in the installer.
   ```bash
   npm run electron:build
   ```
   Open a folder of photos, check thumbnails load, close the window and reopen from the Dock, then quit and confirm no `server/index.js` process is left running.
4. Tag and push:
   ```bash
   git tag v1.2.3
   git push origin v1.2.3
   ```
5. When the workflow finishes, open the draft release on GitHub, check that all four installers and `SHA256SUMS.txt` are attached, edit the notes, and publish.

The workflow can also be started by hand from the Actions tab (**Run workflow**, with a tag name) to produce a draft without pushing a tag.

## Signing

Builds are unsigned today. macOS gets an ad-hoc signature in `scripts/after-pack.mjs`, which avoids the "damaged" message but not the Gatekeeper prompt. When signing is set up:

- **macOS:** a Developer ID Application certificate and notarization. electron-builder signs and notarizes when `CSC_LINK`, `CSC_KEY_PASSWORD` and the notarization credentials (`APPLE_API_KEY`, `APPLE_API_KEY_ID`, `APPLE_API_ISSUER`) are present as repository secrets, `mac.identity: null` is removed from `package.json`, and `scripts/after-pack.mjs` stops ad-hoc signing. The hardened runtime is on by default once signing is real, so test the notarized build end to end: the server child process and the `sharp` native module both have to load under it.
- **Windows:** signing happens in CI through the chosen provider (SignPath or Azure Artifact Signing); each release then needs that provider's approval step before the draft is published.
