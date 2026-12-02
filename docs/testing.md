# Automated checks

Run these checks before opening a PR:

```sh
npm ci
npm run format:check
npm run typecheck
npm run test:unit
npm run build
npx playwright install chromium
npm run test:e2e
```

## Local Supabase

Start the local database and API before running the app against local credentials:

```sh
npx supabase start
npx supabase migration up --local
```

The Supabase CLI may request the unpublished `postgrest:v17.1` container tag and fail with `manifest unknown`. In that case, use the available `v16.3` image for the local stack only, then start Supabase again:

```sh
mkdir -p supabase/.temp
printf 'v16.3' > supabase/.temp/rest-version
npx supabase start
```

`supabase/.temp` is ignored local CLI state; this does not change the hosted database or project migrations. Disable CLI telemetry with `SUPABASE_TELEMETRY_DISABLED=1` if desired.

`test:e2e` generates a tiny temporary GLB with the interactive laptop and coffee machine, builds the production app against that fixture, runs Playwright on the production server, and removes the generated file. This keeps CI independent from the 99 MB apartment asset in Git LFS while exercising the same GLB loader and click-to-quest flow. The normal `build` check still builds the app with its default `/apartment.glb` URL.

The browser scenarios check that the coffee machine is unavailable before collecting the bean, that the solo prototype quest awards one bean, that the coffee machine then allows brewing, and that progress survives reload. The multiplayer lobby scenario checks guest registration/reconnect, start, helper code search (including unknown and foreign codes), private instructions for both assigned helpers, a persisted search lock, host answer validation and cooldown, exactly-once bean completion reflected on TV and helper phones, non-host access rejection, game end, and creating a new room while preserving the old one. Playwright saves screenshots and traces on failures; CI uploads the report and test results as artifacts. Re-awarding an already completed prototype quest is covered by a unit test for `awardQuest`.

`/mock` is a no-login test room on non-production deployments. It creates one flagged Supabase session and synthetic helper accounts, then runs the same host and helper game endpoints as a birthday session. Restarting it resets only its flagged session. Because it writes test rows to the Supabase project configured for that deployment, Preview should point to a separate Supabase project if test records must not share a database with production.

The test waits for the React Three Fiber canvas to match the browser viewport before calculating object coordinates. The canvas starts at its default 300×150 size and expands after its resize observer runs; taking coordinates before that resize caused Playwright clicks to miss the visible objects.

## Require checks before merging

In GitHub, open **Settings → Branches → Add branch protection rule**, target `main`, enable **Require a pull request before merging** and **Require status checks to pass before merging**, then select the checks **Quality checks**, **Production build**, and **Browser E2E** after the workflow has run once. Do not allow bypass for routine task branches. The workflow checks code automatically; UI/3D changes still need a human browser inspection and screenshot in their PR.
