# Releasing Lucid

## Every release

1. Make sure `main` is green in CI and the [manual checklist](RELEASE_CHECKLIST.md) passes.
2. Add a section to `CHANGELOG.md`:
   ```
   ## [1.1.0] - YYYY-MM-DD
   ### Added
   - …
   ```
   This section becomes the GitHub release notes and the in-extension "What's new".
3. Bump the version. This updates `package.json` and `manifest.json`, commits, and tags:
   ```bash
   npm version minor        # or patch / major
   npm version prerelease --preid rc   # for a tester build, e.g. 1.1.0-rc.0
   ```
4. Push the commit and tag:
   ```bash
   git push --follow-tags
   ```
5. The **Release** workflow tests and packages the extension, then creates a GitHub release with `lucid-vX.Y.Z.zip` attached. Versions with a `-` suffix are marked as pre-releases and never go to the store.
6. GitHub-installed copies show an update notice within a day. Once the store secrets are set (below), stable tags also upload to the Chrome Web Store and submit for review.

Chrome only accepts numeric versions, so for `1.1.0-rc.0` the manifest gets `"version": "1.1.0"` and `"version_name": "1.1.0-rc.0"`.

## First Chrome Web Store submission (one time, by hand)

1. Register at the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) (one-time $5 fee) and turn on 2-step verification for the Google account.
2. Turn on GitHub Pages: repository **Settings → Pages → Deploy from a branch → `main` / `/docs`**. Check that `https://anubhav-kayal.github.io/Lucid/privacy` loads.
3. In the dashboard, click **New item** and upload `dist/lucid-v1.0.0.zip` (from the GitHub release or `npm run package`).
4. Fill in the tabs from the `store/` folder:
   - **Store listing:** `store/listing.md`, screenshots from `store/screenshots/` (choose 5), promo tiles from `store/promo/`
   - **Privacy practices:** `store/permissions.md` and `store/data-disclosure.md`
   - **Distribution:** visibility **Unlisted** for the first release, all regions
5. **Submit for review.** Review usually takes from a few days to a couple of weeks.
6. Once approved, share the store link with testers. When you're ready, change visibility to **Public**, add the store link to `README.md`, `docs/index.md` and `docs/guide.md`, and release a patch so GitHub-installed users are pointed to the store.

## Automatic store uploads (after the first submission)

The release workflow uploads stable tags when these repository secrets exist (**Settings → Secrets and variables → Actions**):

| Secret | Where to find it |
|---|---|
| `CWS_EXTENSION_ID` | The 32-letter ID in the dashboard URL for Lucid |
| `CWS_PUBLISHER_ID` | Dashboard → **Account** → Publisher ID |
| `CWS_CLIENT_ID`, `CWS_CLIENT_SECRET` | A Google Cloud OAuth client with the Chrome Web Store API enabled |
| `CWS_REFRESH_TOKEN` | Generated once for that client |

Follow the step-by-step guide at [fregante/chrome-webstore-upload-keys](https://github.com/fregante/chrome-webstore-upload-keys) to create the client and refresh token. Until the secrets exist, the workflow skips the store step without failing.

Each store upload is reviewed again. Changing permissions in `manifest.json` triggers a longer review and asks existing users to accept the new permissions, so avoid it where possible.
