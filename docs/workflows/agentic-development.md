# Agentic development workflow

## Before work

1. Read the root `AGENTS.md`.
2. Read `docs/product-brief.md` for product intent and `docs/current-state.md` for what exists now.
3. Read only the decision records and implementation files relevant to the task.
4. Before writing code, fetch `origin/main` and verify the feature branch is based on the latest main. Create a new task branch from it, or merge the latest main into an existing PR branch and resolve conflicts before implementation. Do not rely on a stale local `main`.
5. Check `git status` and identify user edits, other-agent work, and generated files before changing anything.
6. If the task changes product direction or depends on an unresolved product question, explain the uncertainty and continue only with work that does not depend on guessing.
7. For substantive tasks, delegate bounded independent implementation, research, or review to subagents when practical. Coordinate ownership where files are shared, integrate and review their work, and report what was delegated. Re-check this guidance after context compaction.

Agent work items use `TASK-00N` IDs and must produce one focused PR. Questions or private content needed from the project owner use separate `OWNER-INPUT-00N` entries; do not turn owner decisions into agent tasks or label agent research tasks as questions for the owner.

## During work

- Keep changes focused on the requested milestone; do not build future multiplayer, admin, or puzzle features ahead of their design.
- Preserve parallel work. In particular, Blender scene files, scripts, materials, and references are owned by the Blender workflow unless the user explicitly assigns them.
- Keep the game readable and modular. Prefer clear names and small components over compressed code or comments that repeat behavior.
- Every behavior-changing task must have appropriate automated tests. A bug fix must include a regression test that would fail before the fix. Run the checks required by the task and the full relevant suite before opening a PR; explain any check that cannot run.
- Tests should check behavior and stable data contracts rather than exact owner-editable quest copy or draft dialogue. Use structured state or stable selectors so copy edits do not break unrelated tests.
- For visual changes, run the app and inspect the actual browser result before reporting completion. Separate what was visually observed from what was only inferred from code.
- For 3D/UI work, include a screenshot or short recording of the running result in the PR. Automated screenshot diffs can support review, but do not replace inspecting the actual scene.

## After work

- Update `docs/current-state.md` if implemented behavior, known issues, or the next useful step changed.
- Update `docs/product-brief.md` only when the user clarifies product intent. Keep tentative ideas and unknowns explicitly labeled.
- Add a decision record for a durable choice with meaningful alternatives; do not use ADRs as a task log.
- Each task should produce one focused branch and PR linked to its task description. Do not push task work directly to `main` or merge without the user's review.
- A PR is ready for review only after required CI checks pass and its description lists behavior changed, tests run, visual evidence when relevant, and remaining questions. Never claim visual verification without inspecting the running app.
- Summarize changed behavior, verification performed, remaining questions, and PR link.
