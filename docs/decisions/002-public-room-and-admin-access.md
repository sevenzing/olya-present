# ADR-002: Public rooms and Supabase admin access

- **Status:** accepted by owner
- **Date:** 2026-12-04
- **Task:** `TASK-014`

## Context

Olya should be able to open the site on the TV, create a room, and start the game without a user-facing login. Helpers join without logging in. The admin uses the existing Supabase account to monitor and control a selected room. Multiple rooms can be active, and finished sessions remain in history until deleted by the admin.

## Decision

- Public room creation uses an anonymous Supabase Auth identity. The screen identity can start and control only its room. Helpers join by room link and may leave before the game starts.
- Allow multiple unfinished sessions. The admin landing page lists all rooms, and the admin landing page lists all rooms and each room's controls live at `/admin/<public_id>`. The host returns to a specific room at `/play/<public_id>`, while helpers join at `/join/<public_id>`. Database UUIDs remain internal; public room IDs are six uppercase letters or digits. Admins may finish any room; only finished rooms may be permanently deleted.
- Authenticate `/admin` through the existing Supabase account and authorize it only when the signed-in email matches server-side `HOST_EMAIL`. Admin APIs check that Supabase session on every request.
- Keep quest hint drafts in server-only configuration. Store ordered TV commands in Postgres so the display can receive them through polling and replay pending commands after reload; acknowledge each command after display.
- Make quest completion/reopening idempotent and atomic. Reopening withdraws that quest's configured reward and resets coffee/ending state so the final action remains gated by all required beans.

## Alternatives considered

- Require Olya or helpers to use a named account: rejected because they should be able to join and play without logging in.
- Use a separate shared admin password: rejected because the project already has Supabase account authentication for the admin.
- Keep only the latest TV dialogue command on the session row: rejected because fast consecutive commands could overwrite each other before the TV polls.

## Consequences

- `HOST_EMAIL` must match the existing Supabase admin account in local and hosted environments. The Supabase secret key remains server-only.
- Every screen can create a separate room without a named login. The room creator's anonymous identity remains its host; helpers are participants on their own anonymous identities.
- Finished rooms remain available in the admin list until explicitly deleted. Test rooms are excluded from the admin list.
- Quest admin hints for quests added later need tailored copy; otherwise the server supplies a generic editable draft.
