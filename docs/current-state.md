# Current project state

Last updated: 2026-12-06

## Product stage

The product direction has expanded from a solo apartment quest into a live birthday experience for Olya and 7 expected guests, with a maximum of 9. The current quest inventory has 13 entries after adding the toaster wire puzzle and chicken code quest. Public rooms and Supabase-authenticated admin controls are implemented. See `docs/product-brief.md` and `docs/owner-inputs.md` for confirmed direction and owner-supplied prerequisites.

## Implemented prototype

- Next.js App Router with TypeScript.
- A client-rendered Three.js / React Three Fiber apartment loaded from `public/apartment.glb`.
- Mouse camera controls, object selection, contextual interactions, hover highlighting, and wall visibility mode.
- The apartment camera uses a 34-degree vertical field of view. It fits the model at the existing starting angle, sets wheel zoom by moving the camera, and moves closer to the work-room ottoman during the gift reveal.
- The perspective camera adjusts its depth range to the apartment and camera distance. This improves depth precision for the thin rug and fog layers at distant views.
- Object hover style is selected in `src/scene/highlight-config.ts`: the default is a white silhouette outline based on the object's meshes; the previous bounding-box outline remains available as `bounds`.
- Multiplayer coffee-bean progression and a coffee-machine ending. Quest completion, rewards, coffee brewing, and final-dialogue completion are stored in Supabase and restored after TV reload.
- Admin-sent hints and dialogue commands display over open game dialogs and opening/ending scenes on the TV; closing the message returns to the underlying scene. The apartment stays hidden until the opening's `mapReveal` event, including across game-state polling and opening replay. TV command deduplication stays outside state updaters so React Strict Mode does not discard commands during development.
- Settings include wall visibility and the host's finish-game action. The apartment uses one directional daylight source from the big-room window, soft environment fill, and no shadow rendering.
- The scene and quest flow were visually checked in a desktop browser after the Next.js migration. The production build and formatting check passed.
- Camera reset controls were removed from the HUD and settings; the scene still frames itself automatically on load.
- TASK-012 adds a confirmed host action to finish a started room. The terminal state is persisted, sent to connected guest phones, and shown after guest reload; the host can create a new room while preserving the finished session.
- Player-facing UI strings are centralized in `src/config/locale.ts` and shown in Russian.
- `/mock` is a development and Vercel Preview test room backed by the current environment's Supabase database. It needs no login, creates a flagged test session and synthetic helper accounts, and routes the TV and simulated phones through the same quest APIs as the live game. It is hidden on Vercel Production. Restart clears only that test session's assignments and progress, then starts a fresh round with 1–9 helpers.
- The standalone solo `/preview` route and its hardcoded sample quest were removed. The apartment game now requires a live or test session; the old local quest-progress flow is gone.
- The `/mock` test-room toolbar has a `Тулзы` section with a skip-dialogue action; it advances the embedded game to the apartment and marks the intro complete for helper phones.
- TASK-003 adds a Russian host lobby with a QR code/link, helper roster, and start action. Guests join with anonymous Supabase accounts and receive a visual emoji identity. Sessions and roster updates are stored in Supabase; private Realtime broadcasts have polling fallback.
- TASK-004 freezes the helper roster when the host starts the game, shuffles the 13 configured quest IDs once, assigns each standard quest to one helper, and assigns the maze quest to up to three helpers. Assignments are balanced and stored in Supabase. Helpers can only open their own assigned task instructions.
- TASK-005 starts the server-backed quest loop for the big-room laptop: the TV shows the assigned helper emoji and `4242`, helpers can look up the shared code, and the server validates answers from 25 to 27. Completion is stored once per session and reflected in the coffee-bean counter. Search locks for a valid code belonging to another helper and answer cooldowns are stored in Supabase.
- TASK-006 defines all quests and their server-only codes, Russian draft instructions, configurable integer rewards, and answer validators. The bean total and completed bean count are derived from those rewards; the current 13 quests yield 146 beans total. Twelve standard quests open from their apartment objects; the washing-machine maze has a separate screen. Tests check IDs, codes, mappings, reward rules, and validator behavior without matching owner-editable copy.
- TASK-007 adds door menus and room access, reads room fog polygons from `FogBounds_*` nodes exported from the Blender scene, and shows each room's `RoomContent_*` group only while its door is open. Door pivots are set to explicit closed poses on load; door leaves stay visible while frames hide in short-wall mode. Laptop quest targets match the current GLB names `olya-laptop` and `lev-laptop` separately. Bathroom-one uses a runtime pivot correction based on its GLB geometry. The current iteration-023 export is included in `public/apartment.glb`; browser checks confirmed the bedroom hides when closed, reveals when opened, and hides again when closed.
- TASK-011 adds a reusable TV dialogue scene for the opening and post-coffee ending. Russian lines, character expressions, and special map/gift reveal events are configured in `src/config/locale.ts`; sprite-sheet frame coordinates are described by JSON alongside the Olya and villain sheets in `public/dialogue/`. The portraits sit above a wide dialogue panel that covers their cropped lower edges. The apartment preloads unseen on a white opening screen, appears for the configured map reveal, and the ending camera focuses the work-room ottoman by its Blender object name.
- TASK-015 routes object inspection through the same reusable character-dialogue presentation as the opening and ending. Object dialogue can alternate between Olya and the villain, with per-line speaker portrait states and animated text. The object menu closes while dialogue is open; the old bottom toast is reserved for statuses and errors. Localized object dialogue lives in `src/config/locale.ts`; the coffee machine also has an Inspect option beside its brew/progress action.
- Inspect dialogues are also available on the stove, work-room chair, shower cabinet, and toilets in both bathrooms.
- TASK-016 adds the toaster wire puzzle. The ten year-tagged photos are served as optimized files from `public/quests/toaster/`; editable photo/year data and a deliberately shuffled letter-to-year mapping live in `src/server/quests/toaster-puzzle.ts`. Only the assigned helper receives the mapping; the TV API receives photos and terminal letters but not the answer key. Connections persist in Supabase per session, incorrect wires are cleared while correct wires stay connected, and a correct solution awards the configured reward once.
- TASK-017 adds the chicken code quest. Its instruction is sent only to the assigned helper, while the TV accepts the configured `aks-1050` code through the standard answer endpoint. Both new quests are included in the normal randomized assignment and bring the quest count to 13.
- TASK-013 adds the shared coffee-bean reward flight from the completed quest to the counter, uses the shared bean icon, caps visual particles for larger rewards, and respects reduced-motion preferences.
- TASK-014 supports independent public rooms created by anonymous screen sessions, with no shared single-room limit. The home page lists unfinished rooms for the current anonymous host and creates rooms that open at `/play/<public_id>`. Helpers join at `/join/<public_id>` and can leave before the game starts. Public room IDs are six uppercase letters or digits; UUIDs remain internal database identifiers. `/admin` uses the existing Supabase account restricted by `HOST_EMAIL`; it lists every room by creation time, and `/admin/<public_id>` opens its live controls. Admins can finish rooms and delete only finished rooms.
- Admin room controls show helper roster, quest assignments/progress, bean total, and helper/quest lock countdowns. Commands can complete or reopen a quest, clear either lock, send either per-quest hint, send a one-line custom villain message, play one of four named draft dialogues, and replay the opening or post-coffee ending.
- TV dialogue commands are stored in an ordered Supabase queue and acknowledged by the owning screen after display. Hints remain server-side until the host selects one; quests without a tailored draft receive a generic editable fallback.
- TASK-009 persists coffee brewing and completion of the final dialogue in Supabase. The server checks for 100 beans before brewing. A repeat brew request preserves the final-dialogue state.
- Lobby database tests cover the agent-code pool, host registration, idempotent reconnect, nine-agent cap, and closed registration after start. Playwright covers the TV and helper lobby flow through the shared test room.
- The lobby snapshot now returns the host ownership flag required to start roster polling and realtime updates; Playwright covers new guests appearing without a TV reload and the enabled start flow.
- TASK-018 adds the TV music player in the room and during play, lowers music during dialogue, and plays three effects. Both dialogue portraits remain visible; the non-speaking character is dimmed.
- TASK-019 adds four-digit helper entry, assigns the maze to up to three helpers, and sends them Olya’s position. A collision briefly reveals the wall and leaves Olya in place. The TV can restart the maze or show the reward when the admin completes it. The 100-bean and maximum-reward dialogues are stored per room.
- Dialogue E2E checks sprite states, hides the message-count indicator, confirms the apartment stays concealed before `mapReveal`, and waits through the five-second reveal and final camera event.
- Helper quest errors and already-completed notices use a modal; opened instructions appear in a single title-and-italic-text box. The answer-format hint is sent separately from the private instruction text.
- Olya's answer cooldown is restored from the server whenever a live quest dialog opens, counted down locally, and rechecked once when it reaches zero. Helper search locks use the same local countdown and server recheck behavior.
- Helper phones show an intro-in-progress state until the TV finishes the opening dialogue. The UI follows the session flag; quest search APIs do not enforce this phase.

- Door hover uses the same outline and pointer cursor as furniture. The door menu closes after either action. Bathroom two requires both its own door and the bedroom door to be open. Quest cards list helpers in join order across refreshes.

- TASK-008 adds the washing-machine maze. The TV shows position and finish, while entering the shared code on a helper phone reveals only that helper’s zones. The server persists moves and awards the configured beans once. The editable wall diagram lives in `src/server/maze/map.ts`; coordinates count from zero with the origin at the top left. Only edit the map between games.

## Automated checks

- GitHub Actions runs formatting, TypeScript, unit tests, production build, Supabase database tests, and Chromium E2E on pull requests to `main`.
- Local test commands and the branch-protection setup are in `docs/testing.md`.

## Not implemented yet

- Final owner-edited quest instructions and answer wording.

## Recently clarified for v1

- Only the assigned agent sees task instructions; Olya sees an abstract answer input.
- Answers are checked automatically, with configured numeric ranges or exact accepted text variants. No host moderation flow in v1.
- Helper identities are 🦄 unicorn, 🦆 duck, 🐸 frog, 🐰 bunny, 🦊 fox, 🐠 fix, 🦁 lion, 🐳 whale, and 🦔 hedgehog in `sort_order`; internal `agent-####` codes are not displayed.
- Helpers enter four digits to open tasks. `aks-####` is an answer format.
- Guests register with their name and receive a free agent identity automatically; they do not choose or enter an agent code.
- Each standard quest is assigned to one helper. Up to three helpers share the maze and see Olya’s position on their phones.
- The owner may change the toaster's shuffled letter-to-year mapping in `src/server/quests/toaster-puzzle.ts`.
- The expected guest count is 7 and the maximum is 9.
- Quests are available in any order. The coffee machine reveals the gift location at 100 beans. Olya can finish the remaining quests after the reveal.
- Hosting choice is Vercel Hobby for the Next.js app and Supabase Free for Postgres/Auth/Realtime. The owner has created both hosted projects and the custom domain `https://olya-gift-2026.llev.me/` exists; preview works. Apply outstanding database migrations before deploying. Production GLB still needs verification in Vercel. The `ferry` server is not part of the initial deployment plan.

## Current technical shape

Player-facing text is centralized in `src/config/locale.ts`. Quest definitions and answer rules are in the server-only `src/server/quests/catalog.ts`; interactive object mappings are in `src/game/quests.ts`. Game orchestration is in `src/App.tsx`; scene loading and interactions are in `src/scene/Apartment.tsx`. Quest and ending progress are stored in Supabase; game completion no longer depends on browser localStorage.

Quest windows share the `src/ui/QuestModal.tsx` shell. `SimpleAnswerQuestModal`, `ToasterQuestModal`, and `MazeQuestModal` provide quest-specific content and behavior.

New TV rooms and guest phones use anonymous Supabase Auth sessions without a user-facing login. `/admin` uses the existing Supabase account and checks its email against `HOST_EMAIL`. `/mock` shares the current environment's Supabase project and keeps its test session marked with `is_test`; it does not ask for a password. The hosting architecture is documented in `docs/decisions/001-multiplayer-session-backend.md`; setup steps are in `docs/lobby-setup.md`. Supabase Free may pause after a week of low activity, so check its status close to the event.

## Scene issues and requirements

- Blender iteration 020 cuts through the rebuilt full walls at the work-room window, bedroom window, and entrance doorway. The Blender mesh is manifold, and 30 direct rays from both sides pass through those openings. `public/apartment.glb` currently contains this export. See `reports/scene-iteration-020-wall-openings.md`.
- The marked laundry/closet area was checked at four corner columns; the full-height wall volume is continuous there. No geometry was added because a missing corner could not be reproduced from the current scene data. A close-up game view may be needed to locate any remaining visual issue.
- The room fog polygons and room-content groups are authored in the current GLB as named `FogBounds_*` markers and `RoomContent_*` groups. The game renders the contours and hides room contents until access is granted. The iteration-023 contours were exported from the saved Blender file after the owner's manual point adjustments; the Blender source was not changed.
- Blender iteration 026 includes the chicken on `computer-table-big-room` at 45°, places `microwave` and `toaster` under `RoomContent_BigRoom`, and places `olya-notes` under `RoomContent_WorkRoom`. The appliance and notes hierarchy changes preserve their positions in the apartment.
- The current `public/apartment.glb` is Blender iteration 029, based on the saved iteration-028 scene. It retains the room, wall, door, and fog-bound hierarchy, and adds the supplied *Funny Story* cover image to the top faces of the bedroom `red-book`; the image is embedded in the GLB. The export includes objects even when their Blender viewport eye is off. The iteration export is `output/iterations/029-apartment-book-cover.glb`.
- Iteration 028's washing-machine replacement remains in the current scene: it preserves the runtime root name `washing-machine` under `RoomContent_LaundryRoom`, uses six 1024×1024 textures, has 1,396 triangles, and leaves about 13 cm clearance on each side of the laundry niche. See `output/iterations/028-apartment-washing-machine-replacement.glb` for that iteration export.
- The iteration-027 geometry-only washer test retained the 4K maps and did not resolve the browser hitch. The owner confirmed that reducing the washer texture resolution in iteration 028 improved the hitch. The whole apartment GLB fell from about 95 MiB to 68 MiB.
- Room access and the short-wall door representation are implemented as specified in `docs/features/room-access.md`.
- Full walls are shown by default; the short-wall view can be enabled in settings. Door leaves stay visible while door frames hide in short-wall view.

## Next useful step

The latest [playtest feedback](playtest-feedback.md) records the settings and dialogue added in TASK-018 and TASK-019.

Verify that every migration through `202612050004_limit_maze_assignments.sql` is applied to hosted Supabase, and set `HOST_EMAIL` in Vercel Production and Preview. Confirm the production GLB loads and run the lobby flow on the deployed site. See `docs/lobby-setup.md` and `docs/testing.md` for setup details.
