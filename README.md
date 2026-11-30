# Olya's little quest

A mouse-playable apartment quest built with Next.js, TypeScript, React Three Fiber, Three.js, and Drei. The lobby uses Supabase for guest identity, session state, and realtime updates. Quest assignment and multiplayer gameplay remain future work.

## Run locally

Use Node.js 20.9 or newer.

```sh
npm install
npm run dev
```

Open the local URL printed by Next.js, usually `http://localhost:3000`.

To work on the lobby, start local Supabase in another terminal with `npx supabase start`, copy the local URL and keys from `npx supabase status` into an ignored `.env.local` using [.env.example](.env.example), and create a host account in Supabase Studio at `http://localhost:55323`. Details are in [docs/lobby-setup.md](docs/lobby-setup.md). Keep Supabase running for `npx supabase test db` and `npm run test:e2e`.

Create a production build with `npm run build` and run it with `npm start`.

Format the application code with `npm run format`. Check formatting with `npm run format:check`.

## Project layout

- `app/` contains the Next.js App Router entry point, root layout, and global styles.
- `src/App.tsx` coordinates the game screen and UI state.
- `src/game/` contains quest definitions, reusable quest content, and local progress persistence.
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

## Add a quest

Add a quest definition in `src/game/quests.ts` and set `objectId` to an interactive object's `id`:

```ts
{
  id: 'remember-number',
  title: 'A number to remember',
  description: 'Enter your Serbian phone number.',
  objectId: 'laptop-work-room',
  kind: 'phone',
  reward: 1,
  hint: 'A tiny memory test',
}
```

Quest content is rendered by `src/game/QuestContent.tsx`. Supported kinds are instruction-only tasks (`text`), text or numeric answers (`answer`), multiple choice (`choice`), Serbian phone-number format checks (`phone`), and custom React content (`custom`). The correct private phone number was not supplied, so the current phone quest validates the Serbian prefix and number format rather than checking an exact answer.

Coffee bean totals are derived from quest rewards. Completion is deduplicated by quest ID and persisted in the browser. The coffee machine displays a progress message until all beans are collected.

## Controls

- Left click an interactive object to open its contextual menu.
- Right mouse drag rotates the camera.
- Middle mouse drag pans the camera.
- The wheel zooms in and out.
- Settings includes a camera reset, the named wall visibility toggle, and a game progress reset.

Progress is stored under `olya-sims-quest-v1` in local storage. Reset progress from Settings to start the quest again.
