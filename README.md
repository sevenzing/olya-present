# Olya's little quest

A mouse-playable shared apartment quest built with Next.js, TypeScript, React Three Fiber, Three.js, and Drei. Supabase stores guest identity, session state, quest assignments, answers, and coffee-bean progress.

## Run locally

Use Node.js 20.9 or newer.

```sh
npm install
npm run dev
```

Open the local URL printed by Next.js, usually `http://localhost:3000`.

To work on the lobby, start local Supabase in another terminal with `npx supabase start`, copy the local URL and keys from `npx supabase status` into an ignored `.env.local` using [.env.example](.env.example), and set `HOST_EMAIL` to the Supabase account that may access `/admin`. Room creation and helper access use anonymous Supabase sessions. Details are in [docs/lobby-setup.md](docs/lobby-setup.md). Keep Supabase running for database and browser checks.

Create a production build with `npm run build` and run it with `npm start`.

Format the application code with `npm run format`. Check formatting with `npm run format:check`.

## Project layout

- `app/` contains the Next.js App Router entry point, root layout, and global styles.
- `src/App.tsx` coordinates the game screen and UI state.
- `src/game/` contains interactive apartment object mappings and session-scoped ending-state persistence.
- `src/scene/` contains the apartment loader, object interactions, camera, and wall visibility behavior.
- `public/apartment.glb` is the runtime apartment scene.

The 3D scene is loaded on the client because WebGL and the browser canvas are unavailable during server rendering. The rest of the page uses the Next.js App Router normally.

## Replace the apartment

1. Export the Blender scene as a binary glTF (`.glb`).
2. Replace `public/apartment.glb` with the new export, keeping the filename.
3. Keep stable parent names for interactive objects and the wall groups used by the visibility toggle.
4. Reload the game. Scene bounds and initial camera framing are calculated from the imported hierarchy.

The runtime loader matches configured Blender names at any depth in the hierarchy. A click on a child mesh resolves to the configured interactive object. It does not require changes to quest logic when the apartment model is replaced.

## Register an interactive object

Add an entry to `objects` in `src/game/quests.ts`:

```ts
{
  id: 'sofa',
  label: 'Sofa',
  names: ['sofa-living-room'],
  action: 'message',
  message: 'A perfect place to get comfortable.',
  position: [0, 0.5, 0],
}
```

`names` contains Blender object names or distinctive name fragments. The `position` is a fallback hotspot if no matching object exists. `message` objects offer Inspect, `quest` objects open their associated quest, and `coffee` objects check bean progress and unlock brewing.

## Quests

Quest definitions, private instructions, answer validation, and reward values are maintained in the server-only catalog at `src/server/quests/catalog.ts`. Interactive apartment object names and their flavor messages are configured separately in `src/game/quests.ts`. See the quest inventory and current-state docs before changing the live quest set.

## Controls

- Left click an interactive object to open its contextual menu.
- Right mouse drag rotates the camera.
- Middle mouse drag pans the camera.
- The wheel zooms in and out.
- Settings includes the named wall visibility toggle. The game stores the coffee-ending state per session in local storage; quest progress and coffee-bean rewards are stored in Supabase.
