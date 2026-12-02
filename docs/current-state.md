# Current project state

Last updated: 2026-12-02

## Product stage

The product direction has expanded from a solo apartment quest into a live birthday experience for Olya and 7 expected guests, with a maximum of 9. The initial quest inventory has 11 entries. See `docs/product-brief.md`, `docs/quests/quest-inventory.md`, and `docs/plans/first-multiplayer-stage.md` for the confirmed direction and implementation tasks.

## Implemented prototype

- Next.js App Router with TypeScript.
- A client-rendered Three.js / React Three Fiber apartment loaded from `public/apartment.glb`.
- Mouse camera controls, object selection, contextual interactions, hover highlighting, and wall visibility mode.
- Object hover style is selected in `src/scene/highlight-config.ts`: the default is a white silhouette outline based on the object's meshes; the previous bounding-box outline remains available as `bounds`.
- Multiplayer coffee-bean progression and a coffee-machine ending. Quest completion and rewards are stored in Supabase; the ending presentation state is scoped to the active session in localStorage.
- Settings include wall visibility and the host's finish-game action.
- The scene and quest flow were visually checked in a desktop browser after the Next.js migration. The production build and formatting check passed.
- Camera reset controls were removed from the HUD and settings; the scene still frames itself automatically on load.
- TASK-012 adds a confirmed host action to finish a started room. The terminal state is persisted, sent to connected guest phones, and shown after guest reload; the host can create a new room while preserving the finished session.
- Player-facing UI strings are centralized in `src/config/locale.ts` and shown in Russian.
- `/mock` is a development and Vercel Preview test room backed by the current environment's Supabase database. It needs no login, creates a flagged test session and synthetic helper accounts, and routes the TV and simulated phones through the same quest APIs as the live game. It is hidden on Vercel Production. Restart clears only that test session's assignments and progress, then starts a fresh round with 1–9 helpers.
- The standalone solo `/preview` route and its hardcoded sample quest were removed. The apartment game now requires a live or test session; the old local quest-progress flow is gone.
- The `/mock` test-room toolbar has a `Тулзы` section with a skip-dialogue action; it advances the embedded game to the apartment and marks the intro complete for helper phones.
- TASK-003 adds a Russian host lobby with a QR code/link, helper roster, and start action. Guests join with anonymous Supabase accounts and receive a visual emoji identity. Sessions and roster updates are stored in Supabase; private Realtime broadcasts have polling fallback.
- TASK-004 freezes the helper roster when the host starts the game, shuffles the 11 configured quest IDs once, assigns each standard quest to one helper, and assigns the maze quest to every helper. Assignments are balanced and stored in Supabase. Helpers can only open their own assigned task instructions.
- TASK-005 starts the server-backed quest loop for the big-room laptop: the TV shows the assigned helper emoji and `show-4242`, helpers can look up the shared code, and the server validates answers from 25 to 27. Completion is stored once per session and reflected in the coffee-bean counter. Search locks for a valid code belonging to another helper and answer cooldowns are stored in Supabase.
- TASK-006 defines all quests and their server-only codes, Russian draft instructions, configurable integer rewards, and answer validators. The bean total and completed bean count are derived from those rewards; the current 11 quests still yield 11 beans total. Ten standard quests open from their apartment objects; the washing-machine maze remains assigned to every helper, but its object is not wired to the standard answer dialog; owner-approved maze UI is deferred to TASK-008. Tests check IDs, codes, mappings, reward rules, and validator behavior without matching owner-editable copy.
- TASK-007 adds door menus and room access, reads room fog polygons from `FogBounds_*` nodes exported from the Blender scene, and shows each room's `RoomContent_*` group only while its door is open. Door pivots are set to explicit closed poses on load; door leaves stay visible while frames hide in short-wall mode. Laptop quest targets match the current GLB names `olya-laptop` and `lev-laptop` separately. Bathroom-one uses a runtime pivot correction based on its GLB geometry. The current iteration-023 export is included in `public/apartment.glb`; browser checks confirmed the bedroom hides when closed, reveals when opened, and hides again when closed.
- TASK-011 adds a reusable TV dialogue scene for the opening and post-coffee ending. Russian lines, character expressions, and special map/gift reveal events are configured in `src/config/locale.ts`; sprite-sheet frame coordinates are described by JSON alongside the Olya and villain sheets in `public/dialogue/`. The portraits sit above a wide dialogue panel that covers their cropped lower edges. The apartment preloads unseen on a white opening screen, appears for the configured map reveal, and the ending camera focuses the work-room ottoman by its Blender object name. Brewing and the final dialogue state persist in localStorage.
- Lobby database tests cover the agent-code pool, host registration, idempotent reconnect, nine-agent cap, and closed registration after start. Playwright covers the TV and helper lobby flow through the shared test room.
- Dialogue E2E checks sprite states, hides the message-count indicator, confirms the apartment stays concealed before `mapReveal`, and waits through the five-second reveal and final camera event.
- Helper quest errors and already-completed notices use a modal; opened instructions appear in a single title-and-italic-text box. The answer-format hint is sent separately from the private instruction text.
- Olya's answer cooldown is restored from the server whenever a live quest dialog opens, counted down locally, and rechecked once when it reaches zero. Helper search locks use the same local countdown and server recheck behavior.
- Helper phones show an intro-in-progress state until the TV finishes the opening dialogue. The UI follows the session flag; quest search APIs do not enforce this phase.

- Door hover uses the same outline and pointer cursor as furniture. The door menu closes after either action. Bathroom two requires both its own door and the bedroom door to be open. Quest cards list helpers in join order across refreshes.

## Automated checks

- GitHub Actions runs formatting, TypeScript, unit tests, production build, Supabase database tests, and Chromium E2E on pull requests to `main`.
- Local test commands and the branch-protection setup are in `docs/testing.md`.

## Not implemented yet

- Final owner-edited quest instructions and answer wording.
- Host/admin controls from a phone.
- Maze collaboration UI and movement; the owner has approved the screen behavior in `docs/owner-inputs.md`.
- Maze victory still needs to call the shared coffee-bean reward callback when TASK-008 adds its UI.

## Recently clarified for v1

- Only the assigned agent sees task instructions; Olya sees an abstract answer input.
- Answers are checked automatically, with configured numeric ranges or exact accepted text variants. No host moderation flow in v1.
- Helper identities are 🦄 unicorn, 🦆 duck, 🐸 frog, 🐰 bunny, 🦊 fox, 🐠 fix, 🦁 lion, 🐳 whale, and 🦔 hedgehog in `sort_order`; internal `agent-####` codes are not displayed.
- `show-####` opens tasks and `aks-####` is an answer format, not a separate finish action.
- Guests register with their name and receive a free agent identity automatically; they do not choose or enter an agent code.
- Each standard quest is assigned to one helper; the maze quest is assigned to all registered helpers. Maze UI and map pieces are not implemented yet; the owner-approved screen behavior is recorded under `OWNER-INPUT-006`.
- The expected guest count is 7 and the maximum is 9.
- Quests are available in any order; after all 11 current beans, the coffee machine reveals the real gift location.
- Hosting choice is Vercel Hobby for the Next.js app and Supabase Free for Postgres/Auth/Realtime. The owner has created both hosted projects and the custom domain `https://olya-gift-2026.llev.me/` exists; preview works. Apply pending migrations, including the new multi-helper assignment migration, to hosted Supabase before deploying this update. Production GLB still needs verification in Vercel. The `ferry` server is not part of the initial deployment plan.

## Current technical shape

Player-facing text is centralized in `src/config/locale.ts`. Quest definitions and answer rules are in the server-only `src/server/quests/catalog.ts`; interactive object mappings are in `src/game/quests.ts`. Game orchestration is in `src/App.tsx`; scene loading and interactions are in `src/scene/Apartment.tsx`. Quest progress is stored in Supabase; localStorage only remembers the ending presentation for the active session.

The lobby and quest loop use Supabase sessions. `/mock` shares the current environment's Supabase project and keeps its test session marked with `is_test`; it does not ask for a password. The hosting architecture is documented in `docs/decisions/001-multiplayer-session-backend.md`; setup steps are in `docs/lobby-setup.md`. Supabase Free may pause after a week of low activity, so check its status close to the event.

## Scene issues and requirements

- Blender iteration 020 cuts through the rebuilt full walls at the work-room window, bedroom window, and entrance doorway. The Blender mesh is manifold, and 30 direct rays from both sides pass through those openings. `public/apartment.glb` currently contains this export. See `reports/scene-iteration-020-wall-openings.md`.
- The marked laundry/closet area was checked at four corner columns; the full-height wall volume is continuous there. No geometry was added because a missing corner could not be reproduced from the current scene data. A close-up game view may be needed to locate any remaining visual issue.
- The room fog polygons and room-content groups are authored in the current GLB as named `FogBounds_*` markers and `RoomContent_*` groups. The game renders the contours and hides room contents until access is granted. The iteration-023 contours were exported from the saved Blender file after the owner's manual point adjustments; the Blender source was not changed.
- Room access and the short-wall door representation are implemented as specified in `docs/features/room-access.md`.
- Short-view decision: keep door leaves visible and hide door frames.

## Next useful step

TASK-008 can reuse TASK-013's shared coffee-bean reward flight when maze victory is implemented. Apply migrations `202612010003_quest_gameplay.sql` and `202612010004_gameplay_intro_state.sql` to hosted Supabase before deploying updates that need them. Local Supabase is running; its CLI needed the ignored `supabase/.temp/rest-version` override to use PostgREST `v16.3` because the requested `v17.1` image is not published yet. Local migrations through `202612010004` are applied. See `docs/testing.md` for the startup workaround.
