# Product brief

## Purpose

Creator name is Lev/Лев.

Create a memorable birthday gift for Olya, the Lev's wife, by involving her friends in a playful mix of online game content and real-life activities at a birthday gathering in their home.

The virtual apartment is a familiar map of the real home. Guests help Olya solve quests that connect to the apartment, household objects, personal details, and the friends themselves. The quests lead her toward the real gift.

## Intended experience

The game is shown on a computer connected to the TV. Friends join the shared session from their phones through a QR code. They become “agents” who help Olya, the main player, solve quests. The host has a separate admin view on a phone to monitor the live session, adjust quest progress, clear locks, send hints and custom dialogue, and replay opening or ending scenes. Answers remain automatically checked; a human answer-review queue is out of scope.

After the guests join, Olya starts the game. A short, playful introduction frames her husband as the villain who has stolen her present. Present it as a character dialogue: a warm text panel sits at the bottom center, with static illustrated portraits of Olya on the left and the villain on the right. The same dialogue presentation returns after brewing coffee for the villain's ending lines. Dialogue is advanced using a mouse control. Keep the introduction light and brief.

The player-facing interface and all quest text should be in Russian.

Olya explores a 3D recreation of the apartment. Interactive objects have a familiar, Sims-inspired menu with an incidental “Inspect” action and a primary action to start or continue a quest. Inspecting movable household objects plays a short flavor monologue in Olya's voice through the character dialogue presentation; it is not itself a quest.

Room access uses closed doors and fog of war. The main big-room is visible and interactive from the start. Other rooms are initially hidden and their objects cannot be clicked. Opening an interior door reveals that room and enables its objects. The apartment exit door is permanently closed.

## Roles and devices

- **Olya / player:** plays on the large TV display and performs the real-world tasks.
- **Friends / agents:** join on their phones and reveal or provide information that helps Olya.
- **Host / admin:** manages the session from a phone, monitors quest and helper states, adjusts quest progress, clears locks, sends hints or custom dialogue to the TV, and replays opening or ending scenes. Answers are still checked automatically; there is no answer-review queue.

The TV view and phone views serve different roles. Agent instructions should be private to the agent's phone and communicated to Olya verbally; agents should be told not to show Olya their phone screen unless a task explicitly calls for it.

## Quest flow

1. Each guest enters their name and joins the session. The game automatically assigns one of nine emoji helper identities in configured `sort_order` and displays it on the guest phone and host screen. Internal database codes are not shown in the UI.
2. Olya starts the game and sees the introduction.
3. Olya explores the apartment and chooses an interactive object.
4. The quest window shows the emoji identity of the helper assigned to that quest and a four-digit task-opening code, but no task text. Each standard quest is assigned to one helper. Up to three helpers are assigned to the maze quest.
5. The helper phone has a code search. Entering a code for one of that helper's assigned quests opens its instructions; entering another assigned code switches to that task. Only the helpers assigned to the maze can use its shared code. Olya never sees task text. An unknown code is harmless, while entering a valid code assigned to another helper locks that helper's search for 60 seconds. The server enforces the lock across reloads and does not affect other helpers.
6. The agent explains the task to Olya. Olya performs it and enters an answer in the abstract answer field. For a physical code answer, `aks-####` is one possible answer format, not a separate quest-finish step.
7. In v1, answers are checked automatically. Numeric answers use configured accepted ranges; non-numeric answers use exact matching against one or more configured accepted variants. There is no host answer-review flow in v1.
8. A completed quest awards the number of coffee beans configured for that quest.
9. At 100 beans, Olya can brew coffee to reveal the gift location. She can continue with any remaining quests after the reveal.

Quest answer inputs should be abstract: the player should not be able to infer the answer from a field label or validation message. On a wrong answer, show `Упс! Кажется был введен неверный ответ. Попробуй еще раз через N секунд.` Use the same message immediately after the wrong answer and while the field is locked, with a live countdown for `N`. Lock only that quest's field for `min(number of other open quests × 15 seconds, 180 seconds)`. Olya can move to other open quests during the lock. If there are no other open quests, do not lock the field and allow an immediate retry.

Helpers enter a four-digit code to open a task. An answer can use the `aks-####` format. Their four-digit values are randomly selected in advance and then predefined in configuration. Keep answers and opening codes out of browser-delivered bundles when the multiplayer backend is introduced. Guests enter their own names; the game assigns each a free emoji identity from the pool. In an answer field expecting an `aks-####` value, lowercase the input and prepend `aks-` when the player enters exactly four digits. Keep all player-facing copy in `src/config/locale.ts` so the owner can edit text in one place.

Quest themes include personal memory questions, looking for or counting something in the apartment, and tasks that involve a friend. The original 11 task ideas are listed in `docs/quests/quest-inventory.md`. Two more quests are implemented: a cooperative toaster wire puzzle and a physical code hidden in a LEGO chicken.

## Cooperative puzzle example: hidden-wall maze

Olya sees a square maze without its walls and navigates by choosing up, down, left, or right. Agents use the same task code to open a view that reveals part of the maze walls. They guide Olya verbally without showing her their screens. If Olya moves into a wall, show the wall briefly and leave her in the same cell. A separate Restart button returns her to the start.

The maze is a shared quest for up to three helpers. Each assigned helper sees their region of the map and Olya’s current position as she moves on the TV.

The maze has nine zones. With three assigned helpers, they each see a different consecutive group of three zones, forming a horizontal strip. The wall layout is editable in `src/server/maze/map.ts`; the approved route crosses 8 of 9 regions.

## Progression and ending

Coffee beans are the visible collectible. The 13 quests award different numbers of beans, with 146 available in total. Quests can be completed in any order. At 100 beans, the coffee machine becomes available. Brewing starts the gift reveal and Olya can return to the apartment to finish more quests. Reaching 100 and collecting every available bean each have their own dialogue.

## Scale and attendance

The current set is 13 quests, a target of 7 guests, and a maximum of 9. The roster is known at game start because guests register before Olya starts. Each of the 12 standard quests is assigned to one helper, with the assignments balanced across the roster. Up to three helpers are assigned to the maze quest. With 7 guests, five helpers receive two standard quests and the other two receive one; with 9 guests, three helpers receive two and the other six receive one.

The quest inventory may grow later through configuration. The initial agent-code pool may contain reserve codes, but the session admits no more than 9 guests.

## Product and technical direction

- The experience is a shared, live session rather than the current single-browser save game.
- The computer/TV is the main player display; friends and the host use phones.
- The game uses Supabase Hosted Free for Postgres, Auth, and Realtime, with the Next.js app deployed on Vercel Hobby. The production domain is `olya-gift-2026.llev.me`; the owner will configure its DNS in Vercel. Supabase Free may pause projects after a week of low activity, so availability must be checked before the birthday event.
- The app is being developed with Next.js, TypeScript, React, Three.js, React Three Fiber, and Drei.
- The apartment remains a Blender-exported GLB and should be replaceable without rewriting quest logic.
- The event happens at home, so game actions can intentionally cross into the physical apartment and social setting.
- The player-facing interface and quest content are in Russian.

## Confirmed direction

- Make the birthday gift collaborative and connect online play to real-world activities.
- Olya is the main player; friends are agents; the host has an admin role.
- Use a TV-sized apartment game and phone-based guest/admin views.
- Use quests and coffee beans to unlock the gift reveal through coffee brewing.
- Use one reusable, mouse-driven character dialogue presentation for the opening and coffee-machine ending; static illustrated portraits flank a bottom-centered dialogue panel.
- Keep quest instructions on the assigned agent's device and never show the task text to Olya.
- Keep task text private to the assigned agent; automatically validate submitted answers without a host answer-review queue.
- Use four digits without a prefix to open a task and `aks-` as a possible answer format. Keep agent identity codes internal.
- Let quests run in any order. Unlock the gift reveal at 100 beans and keep the remaining quests available after it.
- Assign each standard quest to one helper and the shared maze quest to up to three helpers.
- Use Vercel Hobby + Supabase Free as the initial hosting choice; keep `ferry` out of the deployment path unless the owner later decides to self-host.
- Give the host phone-based live controls for quest progress and locks, hints and custom dialogue, and replaying opening or ending scenes; keep answers automatically validated.
- Let Olya create a room from `/` using an anonymous Supabase session; no login is shown to Olya or helpers. The screen that created a room is its host and starts the game. Helpers join by QR/link at `/join/<id>` and can leave before play starts.
- Allow multiple unfinished rooms. `/admin/` authenticates through the existing Supabase account restricted by `HOST_EMAIL`, lists every room with its creation time, and links to `/admin/<id>`. Admins can finish any room and permanently delete finished rooms.
- Give `/admin` controls to complete a quest for its configured bean reward, reopen it and withdraw that reward, clear helper-search and answer locks, send quest hints and dialogue, and replay the opening or post-coffee ending.
- Keep host hints server-only until selected. Provide named editable draft dialogue presets and a one-line custom villain message.
- Use the character dialogue presentation for Olya's inspect monologues on movable objects.
- Include a toaster wire puzzle and LEGO chicken code quest after the original 11-quest set. The photos and chicken code are supplied; the letter-to-year mapping remains editable in server configuration.

## Provisional details

- The villain introduction and exact joke/dialogue.
- Owner may revise the toaster photo/year list and shuffled letter-to-year mapping in server configuration.

## Open questions

- Owner-only details still needed for final quest content are listed in `docs/owner-inputs.md`.

Backend selection, identity/reconnect behavior, generated code values, and implemented maze behavior are assigned to the agent tasks in `docs/plans/first-multiplayer-stage.md`, not left as questions for the owner.
