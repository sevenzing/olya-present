## Project workflow

Before starting a task, read `docs/product-brief.md` and `docs/current-state.md`, then inspect any relevant decision records in `docs/decisions/`. Treat the brief's confirmed direction as current product intent; provisional details and open questions are not fixed requirements.

Check `git status` before editing. Preserve unrelated user changes and work in progress. The Blender scene is maintained separately: do not edit Blender files, scene scripts, materials, or references unless the user explicitly assigns that work. Do not stage unrelated files in a commit.

Before writing code, fetch `origin/main` and verify it is current. Start task branches from the latest `origin/main`; for an existing PR branch, merge the latest main and resolve conflicts before implementation.

For each substantive task, check whether bounded work can be split safely. Proactively use subagents for independent implementation, research, or review when useful, coordinate ownership of shared files, and integrate and verify their results. Do not skip delegation because conversation context was compacted; re-read this instruction each task. Tell the user what work was delegated.

Tests should verify behavior and stable data contracts, not exact owner-editable quest copy. Prefer stable selectors and structured state assertions over matching quest instructions or draft dialogue verbatim.

Keep code straightforward and readable without comments that merely restate the code. Add comments only where intent or a non-obvious constraint cannot be expressed clearly in code. For UI changes, launch the app and inspect the result in a browser before reporting that the work is complete. Report what was actually checked and any remaining uncertainty.

After a task, update `docs/current-state.md` when implementation status, known issues, or the next useful step changed. Add a decision record only for a durable choice with meaningful alternatives; do not use the product brief as a changelog.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
