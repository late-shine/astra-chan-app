# Astra-chan project notes

Longer write-ups moved out of the main [README](../README.md) so it stays short. They describe how two larger changes were planned, built and verified with AI collaborators. The text is the same as in the old README apart from one phrase that referred to its layout.

## Splitting App.tsx — a case study in AI-directed refactoring

This section describes an earlier refactor. The current quiz screens share QuizFlow/Duel views; superseded screens and the development-only prototype are no longer part of the app.

By the time the main feature list was mostly done, `App.tsx` had grown to
**7,625 lines** — one giant component holding ~90 pieces of state and every
screen's JSX in a single function scope. It worked, but it was becoming
impossible to hand to any AI session without burning half the context
window just reading it.

The fix took **9 phases**, each one extracting a single screen
(`menu`, `results`, `vocab-quiz`, `kanji-quiz`, `quiz`, `kanji-scroll`,
`profile`, `review-deck`, `online-multiplayer`) into its own component under
`src/components/`, using plain prop-passing — no Context, no state
libraries, nothing that would risk subtly changing behavior.

The workflow for each phase:
1. One Claude session (the reviewing Claude) reads the current `App.tsx`,
   identifies the next screen's exact line boundaries and every piece of
   state/handler it touches, and writes a detailed, scoped prompt — what to
   read, what *not* to read, what must never move, and the exact output
   format expected.
2. That prompt gets handed to Codex, which does the actual extraction.
3. The result comes back to Claude for verification (line counts, bracket
   balance, cross-screen state checks) before moving to the next phase.

A few things made this harder than "just move the JSX":
- Several screens shared state with each other — `currentKanjiIndex` was
  used both inside the `kanji-scroll` screen and in the mascot companion
  render outside it; the friend-invite system was shared between `profile`
  and `online-multiplayer`. Each had to be identified and kept in `App.tsx`,
  passed down as props to both consumers, rather than moved.
- The `online-multiplayer` screen (the final and biggest phase, ~983 lines)
  had state driven by `useEffect` hooks handling Firebase room
  subscriptions — logic that had to stay in `App.tsx` regardless of where
  the JSX lived, which inverted the usual "move anything self-contained"
  instinct from every earlier phase.
- One early Codex session burned through its usage limit fighting its own
  PowerShell string-escaping and a self-created symlink to an external
  `node_modules` folder, without producing a final result. The fix wasn't a
  cleverer prompt — it was adding an explicit "work efficiently" section to
  every prompt after that: no scripted string replacement, no full
  project-wide lint/build runs chasing unrelated pre-existing errors, do the
  edit once.

End result: `App.tsx` was cut nearly in half, with 9 new screen components and zero behavior changes — verified phase by phase by actually clicking through the app, not just trusting a clean build.

---

## Rebuilding the Review Deck — a case study in phased, verified changes

The first spaced repetition system worked, but it was simple: five levels, a wrong answer dropped a card one level, and tapping the Review Box started a session with **every** due card. After a few weeks away that could mean hundreds of cards in one sitting, which is the fastest way to make someone stop reviewing.

I did not ask for a rewrite in one go. An earlier plan from another AI was checked against the real code and revised, and the work became **five phases**:

| Phase | What it changed |
|---|---|
| **S1** | A pure scheduling engine (`src/srsScheduler.ts`) with a nine-step ladder, and a safer cross-device merge based on last review time instead of due time |
| **S2** | A daily session: limits for reviews and new cards, a 10-minute relearn step, and honest "Today" counts |
| **S3** | Three grades (Forgot / Hard / Got it), per-card ease, interval previews, a level ring and a 7-day forecast |
| **S4** | Tricky cards that are set aside after repeated misses, and an optional backlog recovery tool |
| **S5** | Fixing a key collision so the kanji 山 and the word 山 can both be cards, with a migration for existing decks |

How it was kept safe:
- The scheduler is a plain module with no React, storage, or Firebase inside it, so it can be tested alone. `scripts/srs-sim.ts` replays decks and a 365-day simulation as a long list of checks; it can also read an exported backup and report what would change, without writing anything.
- Existing decks had to load unchanged: every card keeps its level and due time, and new fields are optional.
- One Claude session built each phase and a separate one reviewed it. I ran the real lint, build, and simulation checks, then used the running app. Several decisions came from that last step, not from the code: after a real session, I noticed a forgotten card could come back three times and, near the end of a session, straight away. That became a written open decision instead of a silent change.
- The S5 problem was found by reading the code before building (41 vocabulary words are also single kanji), so it was planned as its own phase with a migration rather than patched in passing.
