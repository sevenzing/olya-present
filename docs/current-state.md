# Current project state

Last updated: 2026-11-30

## Product stage

The product direction has expanded from a solo apartment quest into a live birthday experience for Olya and 7 expected guests, with a maximum of 9. The initial quest inventory has 11 entries. See `docs/product-brief.md`, `docs/quests/quest-inventory.md`, and `docs/plans/first-multiplayer-stage.md` for the confirmed direction and implementation tasks.

## Implemented prototype

- Next.js App Router with TypeScript.
- A client-rendered Three.js / React Three Fiber apartment loaded from `public/apartment.glb`.
- Mouse camera controls, object selection, contextual interactions, hover highlighting, and wall visibility mode.
- Object hover style is selected in `src/scene/highlight-config.ts`: the default is a white silhouette outline based on the object's meshes; the previous bounding-box outline remains available as `bounds`.
- One laptop quest, coffee-bean progression, coffee-machine ending, and localStorage progress persistence.
- Settings include camera reset, wall visibility, and progress reset.
- The scene and quest flow were visually checked in a desktop browser after the Next.js migration. The production build and formatting check passed.
- The prototype UI and sample quest are currently in English; the intended game language is Russian.

## Automated checks

- GitHub Actions runs formatting, TypeScript, unit tests, production build, and Chromium E2E on pull requests to `main`.
- Local test commands and the branch-protection setup are in `docs/testing.md`.
- TASK-001 test and CI foundation is implemented in branch `task/001-test-ci`. Formatting, typecheck, unit tests, normal production build, and the full browser E2E passed locally. The E2E waits for the scene canvas to finish its initial resize before it calculates click coordinates.

## Not implemented yet

- Guest lobby, QR join flow, friend roster, or shared session.
- Separate agent and host/admin phone interfaces.
- Backend, database, authentication/guest identity, or real-time synchronization.
- Server-side answer validation using configured ranges and accepted variants.
- Agent task unlock codes and attendance-aware assignment.
- Maze collaboration or other multi-device puzzles.
- Interior door open/close interactions and room fog-of-war access.
- Finalized 11-quest configuration and the scripted Olya/villain dialogue presentation; current owner-provided ending lines and gift hint are recorded, but the scenes are not implemented.
- Reusable Olya/villain dialogue presentation for the opening and ending; specified in `TASK-011`, with owner-supplied portraits tracked in `docs/owner-inputs.md`.
- Russian localization of the current UI and quest content.

## Recently clarified for v1

- Only the assigned agent sees task instructions; Olya sees an abstract answer input.
- Answers are checked automatically, with configured numeric ranges or exact accepted text variants. No host moderation flow in v1.
- Agent identity, task-opening, and code-answer formats use `agent-####`, `show-####`, and `aks-####` families. `aks-####` is an answer format, not a separate finish action.
- Guests register with their name and receive a free agent identity automatically; they do not choose or enter an agent code.
- Quest assignments and maze map pieces are distributed from the actual pre-start guest roster.
- The expected guest count is 7 and the maximum is 9.
- Quests are available in any order; after all 11 current beans, the coffee machine reveals the real gift location.
- Hosting choice is Vercel Hobby for the Next.js app and Supabase Free for Postgres/Auth/Realtime. The intended domain is `olya-gift-2026.llev.me`; DNS setup by the owner is pending. The `ferry` server is not part of the initial deployment plan.

## Current technical shape

Quest definitions and interactive object mappings are in `src/game/quests.ts`. Game orchestration is in `src/App.tsx`; scene loading and interactions are in `src/scene/Apartment.tsx`; current persistence is browser localStorage in `src/game/storage.ts`.

The current implementation assumes one browser and one local save. Treat it as a visual/gameplay prototype, not as the architecture for a multi-user event session. The hosting architecture is documented in `docs/decisions/001-multiplayer-session-backend.md`; no hosted Supabase project or Vercel deployment has been created yet. Supabase Free may pause after a week of low activity, so check its status close to the event.

## Scene issues and requirements

- Blender iteration 020 cuts through the rebuilt full walls at the work-room window, bedroom window, and entrance doorway. The Blender mesh is manifold, and 30 direct rays from both sides pass through those openings. `public/apartment.glb` currently contains this export. See `reports/scene-iteration-020-wall-openings.md`.
- The marked laundry/closet area was checked at four corner columns; the full-height wall volume is continuous there. No geometry was added because a missing corner could not be reproduced from the current scene data. A close-up game view may be needed to locate any remaining visual issue.
- The bathroom-one door currently swings incorrectly: its hinge appears on the wrong side and the door rotates outside the doorway. The cause may be the GLB pivot or runtime rotation; diagnose before assigning a Blender or code fix.
- Room access and the short-wall representation are specified in `docs/features/room-access.md` but are not implemented yet.
- Short-view decision: keep door leaves visible and hide door frames.

## Next useful step

Follow the task breakdown in `docs/plans/first-multiplayer-stage.md`. Its first task establishes automated checks before multiplayer implementation begins.
