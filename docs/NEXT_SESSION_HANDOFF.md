# Astra-app — Next Session Handoff

Use this note to start a fresh conversation cleanly without losing context.

## Working Principles ("Remaking" vs "Polishing")

- **Remake (Medium–High scope):** Rethink layout, structure, presentation, copy, and interactions from the ground up — do not box yourself into the old UI's aesthetic if a cleaner, calmer, more distinctive direction works better. Always explore **2–3 distinct directions** first when asked, commit to one, and pause if you have open design questions before implementing.
- **Polish (Targeted refinement):** Keep the feature's core structure and flow intact, and elevate clarity, responsiveness, spacing, transitions, copy, bugs, edge cases, and micro-interactions.
- **Shared rules for both:**
  - **Mobile performance first:** Avoid heavy animated `backdrop-filter` blurs (especially over live `AtmosphereCanvas` or full-screen scrims). Use GPU-composited `transform`/`opacity` animations, respect `prefers-reduced-motion`, and disable hover/pointer parallax on touch devices.
  - **Exact glass recipe (shared across Profile & Listening Room):** `localStorage` key `astra_profile_panel_glass` (`"clear" | "frosted"`, default `"clear"`), decoupled from `bgIntensity`:
    - *Clear Glass:* `--surface: color-mix(in oklab, var(--color-natural-card) 42%, transparent)` and hero gradient `card 44% → bg 34%`, **zero `backdrop-filter`**.
    - *Frosted Blur:* `--surface: color-mix(in oklab, var(--color-natural-card) 58%, transparent)` and hero gradient `card 66% → bg 52%`, `backdrop-filter: blur(12px) saturate(128%)` on resting panels only.
  - **Intensity-aware FX:** Tie heavier ambient glow, breathing halos, and `2.1s` diagonal foil sheen into `bgIntensity` (`low | medium | high`).
  - **Theme compatibility:** Derive all UI colors from `--color-natural-*` CSS variables so all 6 app themes stay balanced.
  - **Verify before finishing:** Run relevant `npx tsx --test` suites, `npm run lint` (`tsc --noEmit`), and `npm run build`. State clearly if you did not visually inspect the rendered app in a browser.
  - **Windows PowerShell 5.1 shell:** Use `;` instead of `&&`/`||`, and PowerShell cmdlets instead of POSIX utilities.
  - **Repos:** Active edits live in `d:\astra_app_working_copy`. Main repo (`D:\astra_app`) is read-only reference unless the user asks to sync/commit there (last checked commits: `24081e4 Updated Profile`, `2b946db Added Listening Room`).

---

## Completed & Verified (Do Not Revert)

All checks passed (`9/9` unit tests, `tsc --noEmit`, `vite build && esbuild server.ts`), and 5 fresh `1600×900` screenshots were captured and visually verified:

1. **Profile Remake — *Celestial Sanctuary*** (`src/components/ProfileScreen.tsx`, `src/components/profile/*`):
   - Open-stage `max-w-5xl` layout, Astra Mirror moved to the **right** observatory arch, 2 new time-of-day WebP sets in `public/assets/profile/` (`astra-sleepy-*`, `astra-morning-tea-*`), rotating EN/JA greeting & phrase banks, compact portaled Settings drawer (`Clear Glass` / `Frosted Blur`), constellation rank strip, 4 clean tabs, refreshed top-right Profile popover.
2. **Tour Guide Remake — *Celestial Field Guide × Observatory Postcard*** ([GuideTour.tsx](file:///d:/astra_app_working_copy/src/components/GuideTour.tsx), [guide-tour.css](file:///d:/astra_app_working_copy/src/components/guide-tour.css), [guideSteps.ts](file:///d:/astra_app_working_copy/src/guideSteps.ts), [guideSteps.test.ts](file:///d:/astra_app_working_copy/src/guideSteps.test.ts)):
   - `tips.ts` (`TIP_IDS`, `sanitizeTips`, `mergeTips`, `hasProgress`) left intact for grow-only cloud sync.
   - Step 1 (`room`) opens as a serene centered Welcome Postcard with Astra waving (`astra-excited.webp`).
   - Steps 2–5 use a 4-quad GPU cutout ring (no `100vmax` shadow), 5-star constellation progress, `Back` / `Skip all` / `Next` (`Done`), one-shot smooth scroll on step entry only, CSS-pinned mobile bottom sheet (zero mid-scroll bouncing), shared glass toggle, and `bgIntensity`.
   - *Tiny optional polish note:* In `docs/tour-guide.png`, `.gt-card--postcard` shows a very faint seam at the rounded top corners where `overflow-y: auto` meets the top image (`border-radius: 25px 25px 0 0` on `.gt-postcard-media` would clean it up).
3. **Listening Room Remake — *Starlight Lyric Stage*** ([ListeningRoomScreen.tsx](file:///d:/astra_app_working_copy/src/components/ListeningRoomScreen.tsx), [listening.css](file:///d:/astra_app_working_copy/src/components/listening/listening.css), [listeningUtils.ts](file:///d:/astra_app_working_copy/src/components/listening/listeningUtils.ts), [listeningUtils.test.ts](file:///d:/astra_app_working_copy/src/components/listening/listeningUtils.test.ts)):
   - Exact Profile glass recipe (`Clear Glass` / `Frosted Blur` synced via `astra_profile_panel_glass`), widened to `max-w-5xl`, with drifting aurora, serif kanji watermarks (`聴` / `音` / `完`), and `2.1s` sheen at `high` FX.
   - 3-layer floating player: compact now-playing bar (`Full / Script / Ear` + `A / A+` + `Challenge pause` switch), wide centered kinetic lyric stage (italic `Cormorant Garamond` narration, bold `Noto Serif JP` study lines with gilded `「 … 」` brackets, soft glow, desktop `medium`/`high` far-line blur, 60fps `--cue-p` timing underline), and 3-zone floating transport deck (`Loop line`, Prev/Next, ±10s, `0.75× / 0.9× / 1×`, desktop volume/mute, keyboard shortcuts).
   - **Challenge spoiler protection:** Automatically hides `sub` (English/romaji) during challenge windows (`challengeRanges`, `marks.clip11`, or `cue.spoiler: true`) behind a `Challenge · tap to peek` chip until `answerAt` plays.
   - Completed celebration screen using `public/assets/quiz/atelier/astra-celebrate-420.webp` with per-lesson `completeMessage`. Single quiet ElevenLabs voice credit on the shelf (and in `README.md`).
   - Authoring guide & 3 calm cover-art draft prompts saved in [listening_room_guide.md](file:///C:/Users/User/.gemini/antigravity/brain/8eff9f70-e445-4564-acbb-ef7dfe5288a5/listening_room_guide.md).
4. **Fresh `docs/` Screenshots & [README.md](file:///d:/astra_app_working_copy/README.md) Update:**
   - Updated/added `1600×900` PNGs: `docs/study-room.png`, `docs/tour-guide.png`, `docs/profile.png`, `docs/listening-shelf.png`, `docs/listening-room.png`.
   - Updated `README.md` (At a glance, Study Room, Listening Room, Profile, ElevenLabs credit, Roadmap) — all image links verified.

---

## Upcoming Roadmap (In Order)

### 1. Immediate Target — **Gentle Listening Room Release Nudge**
Build a calm, non-intrusive **in-app announcement / nudge** letting returning users discover the new Listening Room when they arrive at the Sanctuary (Study Room):

- **Core actions & chrome:**
  - Primary CTA: **`Check it out now`** (navigates straight to `currentScreen = "listening-room"` and marks seen/dismissed).
  - Secondary action: **`Remind me later`** (snoozes locally — e.g. 24h or next session — without nagging).
  - Calm, faint **`×`** close button in the top corner (permanently dismisses on this device, or ask user if `×` = snooze vs dismiss).
- **Visual banner options to explore:**
  - Custom compact Astra banner, abstract observatory audio-wave vignette, or a **cleanly cropped, optimized WebP preview** of `docs/listening-room.png` so users immediately recognize the *Starlight Lyric Stage* aesthetic.
- **Strict calmness, gating & mobile UX rules:**
  - **Never stack over other overlays or lag the first paint:** Only show when hydrated, on `currentScreen === "menu"`, `showStudyRoom === true`, `entrancePhase === "idle"`, `dockPanel === null`, `!showProfilePanel`, `!isTransitioning`, and **never while the first-run Guided Tour is active or pending** (wait until the tour is finished/skipped, or check how existing users see it!).
  - Brief calm entrance delay (`~400–700ms` settle) with pure GPU `opacity`/`transform` glide — zero jarring popup flash, zero scroll lock, zero OS browser notification permission prompts.
  - **Dedicated thoughtful phone layout:** Do not cram a desktop toast/card onto small screens — design a proper, roomy, thumb-friendly panel/bottom sheet on phones that clears the corner Sound & Atmosphere dock and safe-area insets.
  - Match the exact **Profile / Listening Room glass recipe** (`astra_profile_panel_glass`, `--color-natural-*`, `bgIntensity`, `prefers-reduced-motion`).
  - Design it cleanly so future feature nudges can swap data/copy easily via a small announcement config (local `localStorage` state keyed by announcement `id` — e.g. `listening-room-v1`).
  - *Note:* Explore **2–3 quick placement/visual directions** (e.g., anchored corner card vs. top-stage ribbon vs. bottom sanctuary slip) and confirm snooze/dismiss timing before implementing if uncertain.

### 2. Big Target — **Grammar Dojo Remake**
A ground-up visual and learning-experience remake of the Grammar Dojo — **calm, distinctive, and cinematic** like *Celestial Sanctuary* and *Starlight Lyric Stage* (UI craft comes first so learners want to spend time here, with focused features that genuinely help them absorb grammar faster, never overwhelming or generic).

- **Exact files to inspect fresh before designing:**
  - `src/components/GrammarDojo.tsx`
  - `src/components/GrammarDojoPractice.tsx`
  - `src/grammar/grammarTypes.ts`
  - `src/grammar/grammarCurriculum.ts`
  - `src/grammar/grammarDataFoundations.ts`
  - `src/grammar/grammarDataActions.ts`
  - `src/grammar/grammarDataConnectors.ts`
  - Mount site in `src/App.tsx` (currently line ~3828)
- **Goals to explore (present 2–3 distinct design directions first and pause for feedback):**
  - Open-stage glass aesthetic matching Profile & Listening Room (`Clear Glass` / `Frosted Blur`, `max-w-5xl`, `--color-natural-*`, aurora/watermark accents, smooth `motion` `layoutId`/crossfade interactions, `bgIntensity`-aware FX).
  - Clear **structured grammar progression** (chapters, prerequisites/visual blueprint of sentence slots, quick contrast notes between confusing particles like は vs が / に vs で).
  - Faster-learning touches without clutter: interactive example breakdown, audio playback, romaji/furigana/translation toggles, compact targeted practice & recall drills, subtle progress tracking per pattern, and seamless mobile ergonomics.

### 3. Later / Ongoing — **Listening Room Expansion**
- Add Lesson 2+ audio/JSON files into `public/lessons/` and register them in `LESSON_CATALOG` ([listeningUtils.ts](file:///d:/astra_app_working_copy/src/components/listening/listeningUtils.ts)).
- Remember the **mandatory no-spoiler challenge subtitle rule** (use `challengeRanges`, `marks.clip11`, or `cue.spoiler: true`).
- Optional `4:5` calm minimalist cover art per lesson (`public/lessons/covers/`). Draft prompts live in [listening_room_guide.md](file:///C:/Users/User/.gemini/antigravity/brain/8eff9f70-e445-4564-acbb-ef7dfe5288a5/listening_room_guide.md).
- Unreferenced originals `src/assets/images/astra-sleepy.png` and `src/assets/images/astra-morning-tea.png` are safe to delete whenever tidying up.

---

## Quick Verification Commands

```powershell
npx tsx --test src/components/profile/profileGreeting.test.ts src/guideSteps.test.ts src/components/listening/listeningUtils.test.ts
npm run lint
npm run build
```
