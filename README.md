# LKNZMZD Social Clipper 1.1.0

A Chrome extension and a web workspace for saving references, writing LinkedIn drafts and planning editorial dates. The public website has no database, account keys or publishing endpoints. Transfers open the extension for review.

## Deploy from GitHub to Cloudflare Pages

In [Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages), choose **Create application**, continue to **Pages**, and import the GitHub repository `lknzmzd/LKNZMZD-SOCIAL-CLIPPER`. Choose these settings.

| Setting | Value |
| --- | --- |
| Project name | `lknzmzd-social-clipper` |
| Production branch | `main` |
| Framework preset | None |
| Root directory | Repository root |
| Build command | `python3 scripts/build.py` |
| Build output directory | `dist` |
| Environment variables and secrets | None |

Select **Save and Deploy**. Check the actual domain assigned to the project. The installed extension enables its navigation buttons on `https://lknzmzd-social-clipper.pages.dev` and the optional `https://clipper.lknzmzd.com`. These are configured targets, not a claim that either is live. If the assigned hostname differs, update the exact matching URL in `extensions/chrome/manifest.json` and its test in `tests/core.test.cjs`. Rebuild and reload the extension. Never grant the website bridge to every Pages site.

[Cloudflare setup, checks and rollback](docs/cloudflare.html) · [Data and permissions](PRIVACY.md)

## Use the website

- **Open workspace** keeps clips and drafts in the browser's storage for this site. Start with **New clip**, add an idea or source, then choose **Save & draft**. Templates use the supplied text locally.
- **Get extension** offers a Chrome ZIP and installation steps. Extract it, enable Developer mode at `chrome://extensions`, choose **Load unpacked** and select the folder containing `manifest.json`. To upgrade, keep the same folder and reload. The source folder `extensions/chrome` also works as-is.
- **Connections** opens the extension library, web library, calendar or Manager setup. After installation, refresh the page. A successful connection check confirms that the extension responds. Manager sign-in is separate.
- **Send to Manager** in the web library opens an item preview. Choose **Review in extension**, then review the item in Chrome. In the extension use **Send to Manager** or **Save & review for Social Manager**. Choose the destination, sign in on Manager itself and verify the account name and mode. Confirm the final transfer in Chrome.
- The web and Chrome libraries are separate. One selected item can pass from web to Chrome. Neither library syncs automatically. Settings exports include private notes. A single-draft export contains only its post text as JSON.

## Manager compatibility

The connector is for the existing Social Manager 1.5.1 classic dashboard. It supports the authenticated web application at `https://social.lknzmzd.com` and a trusted local process on `http://127.0.0.1:8765` or `http://127.0.0.1:8766`. Manager is deployed separately. Never expose a loopback console as a public service.

The original Manager stores clips as labeled reference drafts and editorial dates as topics. A compatible Manager with the inbox feature can keep clips separate and show planned drafts on the main calendar. The private server code and optional upgrade are outside this public project.

Saving a date does not schedule a live publication. The connector checks for an occupied date first. The original server can still be changed by another editor between checking and saving. Drafts and dates are separate saves. If a transfer is interrupted, check the queue and planner before retrying. Changes to items in a local library do not update previously sent records.

## Development

From this repository root, build and serve only the output directory.

```sh
python3 scripts/build.py
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open `http://127.0.0.1:8080/`. The standalone workspace and ZIP work locally. The Chrome website buttons activate on the configured HTTPS origins.

The build uses Python's standard library. The included browser assets require no JavaScript install. Node 22+ runs the optional checks.

```sh
npm test
npm install --prefix tests
cd tests
npx playwright install chromium
cd ..
npm run test:web
npm run test:ui
npm run test:chrome
```

For the optional integration tests, run `node tests/manager.cjs /path/to/clean-manager /path/to/inbox-enabled-manager`. This requires local private checkouts and free ports 8765 and 18766. Tests use disposable databases and intercept web-mode requests. The regular site build does not depend on these private files.

`python3 scripts/build.py --package` creates the site and Chrome ZIPs, source archive and guide under `artifacts/`. The checked-in artwork and icons are ready to use. Optional regeneration uses sharp 0.35.6 and lucide 1.8.0 with the scripts in `scripts/`. License notices for Inter and Lucide are in the packaged assets.
