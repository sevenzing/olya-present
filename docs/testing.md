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

`test:e2e` generates a tiny temporary GLB with the interactive laptop and coffee machine, builds the production app against that fixture, runs Playwright on the production server, and removes the generated file. This keeps CI independent from the 99 MB apartment asset in Git LFS while exercising the same GLB loader and click-to-quest flow. The normal `build` check still builds the app with its default `/apartment.glb` URL.

The browser scenarios check that the coffee machine is unavailable before collecting the bean, that the laptop quest awards one bean, that the coffee machine then allows brewing, and that progress survives reload. The lobby scenario also checks guest registration/reconnect, start, non-host access rejection, cancelling and confirming game end, the finished state on TV and guest phones, finished-room reload, and creating a new room while preserving the old one. Playwright saves screenshots and traces on failures; CI uploads the report and test results as artifacts. Re-awarding an already completed quest is covered by a unit test for `awardQuest`.

The test waits for the React Three Fiber canvas to match the browser viewport before calculating object coordinates. The canvas starts at its default 300×150 size and expands after its resize observer runs; taking coordinates before that resize caused Playwright clicks to miss the visible objects.

## Require checks before merging

In GitHub, open **Settings → Branches → Add branch protection rule**, target `main`, enable **Require a pull request before merging** and **Require status checks to pass before merging**, then select the checks **Quality checks**, **Production build**, and **Browser E2E** after the workflow has run once. Do not allow bypass for routine task branches. The workflow checks code automatically; UI/3D changes still need a human browser inspection and screenshot in their PR.
