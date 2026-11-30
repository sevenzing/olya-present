# Lobby setup

## Local development

1. Install dependencies with `npm ci`.
2. Start the local Supabase stack with `npx supabase start`. The first run downloads Docker images.
3. Copy the local URL, publishable key, and secret key from `npx supabase status` into `.env.local` using the variable names in `.env.example`.
4. Set `HOST_EMAIL` to the email address for the local host account. Create that account in Supabase Studio at `http://localhost:55323`.
5. Start Next.js with `npm run dev`.

Local Supabase applies both migrations in `supabase/migrations/` when it starts. The second migration adds the nine helper emoji/slug identities and removes the two unused pool entries. Anonymous sign-in is enabled for guests; email/password sign-in is enabled for the host while public email sign-up stays disabled.

Player-facing text is centralized in `src/config/locale.ts`. The guest identity list is managed by `sort_order` in `public.agent_code_pool`; its `slug` is a stable text identifier and its `emoji` is shown on the helper's phone and host screen. The internal `agent-####` codes remain database-only.

Run `npx supabase test db` for database rules and `npm run test:e2e` for the solo game plus the TV/two-guest lobby flow. `npm run test:e2e` expects local Supabase to be running and creates a disposable `host@example.test` account in that local database. It does not use hosted project credentials.

## Vercel and hosted Supabase

The owner has created the Supabase and Vercel projects. The custom domain `https://olya-gift-2026.llev.me/` exists. Hosted preview is available; production lobby setup and migration application still need a final verification.

1. In Supabase Auth settings, enable anonymous sign-ins and email/password authentication. Keep public email sign-up disabled; create a host user manually with an email and password.
2. Apply pending migrations to the hosted project. From a trusted local checkout, link the Supabase CLI to the owner's project and run `npx supabase db push`. This includes the helper identity migration. Do not commit or paste project access tokens into the repository.
3. In Vercel project settings, add the following variables for Production and Preview:

   - `NEXT_PUBLIC_SUPABASE_URL`: the hosted Supabase project URL.
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: the hosted publishable key.
   - `SUPABASE_SECRET_KEY`: the hosted secret key. Keep it server-only; never use a `NEXT_PUBLIC_` prefix.
   - `HOST_EMAIL`: the email address of the provisioned host account.

4. Redeploy after saving environment variables. Check the hosted lobby sign-in, guest join, realtime roster, start, and closed-entry behavior before the event.
5. In Vercel Git settings, enable Git LFS and redeploy so `public/apartment.glb` is downloaded as the model rather than served as a Git LFS pointer. Confirm the model request returns a GLB file from the deployed domain.

The local test keys are generated demo credentials. Never use them in Vercel. Do not add `.env.local` or hosted keys to Git.
