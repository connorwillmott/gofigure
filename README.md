# Go Figure

A daily country ranking game. Built as a static mobile-friendly web app.

## Run tests

The project uses Node's built-in test runner, so no npm packages are needed. From the repository root, run:

```sh
node --test tests/*.test.js
```

GitHub Actions runs these tests, checks browser-script syntax, validates all 100 daily editions, and checks the release schedule on every push to `main` and pull request.

## Run browser tests

The browser tests use Playwright to serve the static app, play a full daily edition in Chromium, check scorecard persistence, and exercise the mobile-sized restart flow. Install Node.js and npm, then run:

```sh
npm install
npx playwright install chromium
npm run test:browser
```

GitHub Actions installs Chromium and runs this browser session alongside the unit tests.

## Play locally

Open `dist/index.html` in a browser or serve the `dist` folder with any static file server.

## Review and approve editions

The production game is fixed to the Arcade look and Country games question style. The local review page lets you choose an edition, play all five rounds, and approve it into the ordered release queue. Review-mode runs do not send PostHog events.

From the repository root, run:

```sh
python3 scripts/review_server.py
```

The page opens at `http://127.0.0.1:8765/tools/review/`. Keep the terminal open while reviewing; press `Ctrl+C` to stop the local server. Review status and approvals are saved in `content/review-status.json` and `content/release-queue.json`.

## Weekly release cadence

- Each Monday, play and approve seven editions.
- Approve at least 14 editions before preparing the first schedule, so the launch starts with a two-week runway.
- In the review page, choose **Prepare release dates**. The first game is assigned for the next day; new approvals append after already scheduled editions.
- Commit the changed review files and `dist/content/manifest.json` to `main`. Vercel deploys the update, and the app selects one approved edition per date at midnight Pacific. There is no daily deploy.

## Daily availability across all six games

Run `python3 scripts/release_schedule.py check` to see coverage starting today in Pacific time. Each category stops at its first missing date, game file or required sports picker. The report also shows the first dates with fewer than six and fewer than four games. This command does not schedule content.

GitHub Actions checks daily and keeps one reminder open while any category has fewer than 14 consecutive days. The local check returns 1 for short coverage. Catalog validation uses `--warning-days 0` so a short schedule alone does not block a fix.

The 100 existing editions remain available for review and archive access. Once a date-based release schedule begins, the app does not silently recycle old daily games. If the schedule is empty for a date, the app says the next game is not scheduled.
