# Lobby setup

## Local development

1. Install dependencies with `npm ci`.
2. Start the local Supabase stack with `npx supabase start`. The first run downloads Docker images.
3. Copy the local URL, publishable key, and secret key from `npx supabase status` into `.env.local` using the variable names in `.env.example`.
4. Set `HOST_EMAIL` in `.env.local` to the email of the existing Supabase admin account. Sign in to `/admin` with that account's Supabase credentials.
5. Start Next.js with `npm run dev`.

Local Supabase applies migrations in `supabase/migrations/` when it starts. Anonymous sign-in is enabled for TV screens and helpers. Each TV screen can create its own room; several unfinished rooms can run at once. Helpers can leave a room before it starts. Test rooms are separate.

Player-facing text is centralized in `src/config/locale.ts`. The guest identity list is managed by `sort_order` in `public.agent_code_pool`; its `slug` is a stable text identifier and its `emoji` is shown on the helper's phone and host screen. The internal `agent-####` codes remain database-only.

Only the Supabase account whose email matches `HOST_EMAIL` can access `/admin` and its APIs. Other Supabase accounts, anonymous TV sessions, and helpers cannot use the admin controls.

## Vercel and hosted Supabase

The owner has created the Supabase and Vercel projects. The custom domain `https://olya-gift-2026.llev.me/` exists. Hosted preview is available; production lobby setup and migration application still need a final verification.

1. In Supabase Auth settings, enable anonymous sign-ins.
2. Apply pending migrations to the hosted project. From a trusted local checkout, link the Supabase CLI to the owner's project and run `npx supabase db push`. This includes the helper identity migration. Do not commit or paste project access tokens into the repository.
3. In Vercel project settings, add the following variables for Production and Preview:

   - `NEXT_PUBLIC_SUPABASE_URL`: the hosted Supabase project URL.
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: the hosted publishable key.
   - `SUPABASE_SECRET_KEY`: the hosted secret key. Keep it server-only; never use a `NEXT_PUBLIC_` prefix.
   - `HOST_EMAIL`: the email address of the existing Supabase account allowed into `/admin`.

4. Redeploy after saving environment variables. Check public room creation, QR guest join/leave, roster, TV start, `/admin` room list, and live controls before the event.
5. In Vercel Git settings, enable Git LFS and redeploy so `public/apartment.glb` is downloaded as the model rather than served as a Git LFS pointer. Confirm the model request returns a GLB file from the deployed domain.

The local test keys are generated demo credentials. Never use them in Vercel. Do not add `.env.local` or hosted keys to Git.
