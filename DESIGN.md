# CODE BROWN: Night Shift — Game Design

A first-person hide-and-run comedy horror game set in a hospital. You're an intern
nurse on the night shift. The **Head Nurse** (default name **Gertrude**, which you can
rename in Settings) patrols the floor. Treat your patients, find the keycard,
punch your timesheet and get out before 6 AM.

## Build phases

| Phase | What | Status |
|---|---|---|
| 1 | **3D models of every entity**, reviewed and improved in a model gallery (`gallery.html`) | ✅ first pass |
| 2 | Hospital map and first-person movement (run, crouch, look back) (`index.html`) | ✅ test build |
| 3 | Head Nurse AI: patrol, hearing, sight, chase, hiding checks, getting stuck in doorways | ✅ test build + difficulty |
| 4 | Patient tasks, items (anesthesia, donut, mop, coffee, keycard), win/lose | ✅ test build |
| 5 | Intensity system, sounds, voice-note system, settings, polish, mobile controls | 🚧 test build |

## The map (Phase 2)
One hospital floor, 44 × 27 m, built in code from `src/game/layout.js`:

```
 ┌──────────┬───────┬──┬────────┬──────┐
 │  WARD A  │  ICU  │SU│ STAFF  │ HEAD │   north rooms
 │ 4 beds   │ Frank │PP│ LOUNGE │NURSE │   (orange = narrow "hip trap" doors:
 │          ║(narr.)│LY║(narrow)│OFFICE│    Ward A↔ICU, Supply, Supply↔Lounge, Linen)
 ├────╫─────┴───╫───┴╫─┴───╫────┴──╫───┤
 │            MAIN CORRIDOR             EXIT (keycard)
 ├───  ───┬───┬─  STATION  ─┬───┬─── ───┤
 │RECEPT- │ W │ NURSES'│PHAR│ E │ELEVATOR│
 │  ION   │ E │STATION │MACY│ A │ LOBBY  │
 │        │ S ├────────┴────┤ S ├────────┤
 │        │ T ║ LINEN│STORAGE║ T │EQUIPMNT│
 ├───╫────┴   ┴──────┴──╫───┴   ┴───╫────┤
 │            SOUTH CORRIDOR            │
 └──────────────────────────────────────┘
```
- It's a **loop** (main corridor → west hall → south corridor → east hall), so you can always run circles around her.
- Swing doors push open automatically as you (or she) walk into them; the staff exit stays locked until you have the keycard.
- Lighting is a pool of 6–8 real lights that follow you between fluorescent fixtures; some fixtures are dead or flicker. Wards are in night mode (dim).
- Rooms are batched per room and far rooms are hidden, which keeps it phone-friendly.

## Core loop (one run ≈ 8–12 min)
1. The whiteboard lists 5 patients and what each one needs.
2. Each task is a 5–15 s minigame, and every task makes **noise**.
3. The Head Nurse hunts **by sound**. If she sees you, she **chases** you.
4. Find the **keycard**, punch the **timesheet**, leave by the **staff exit**.
5. Caught = **write-up**. Three write-ups = fired (game over screen is a printed write-up form).

## Player controls
| Action | Desktop | Phone |
|---|---|---|
| Move | WASD | left thumbstick |
| Look | mouse | drag right side |
| Run | Shift | double-tap the stick / run button |
| Crouch | C / Ctrl | crouch button |
| **Look behind** | hold **Q** (or right mouse) | hold the 👀 button |
| Interact / hide / use item | E / click | action button |
| Hold breath (while hiding) | hold Space | hold the 🫁 button |

### Look behind (new)
- While held, the camera swings 180° quickly (~0.18 s ease) but you **keep running forward**.
- Movement stays forward-relative, so you can run and watch her at the same time.
- When she's chasing you'll see her full run animation: hips swinging, arms pumping,
  clipboard waving, mouth shouting. Her **voice notes** play spatially from her position.
- A slight motion blur and FOV punch during the swing. Running into things while looking
  back makes you stumble (ragebait).

### Hiding (expanded)
Hiding spots, each with a different risk:
| Spot | Notes |
|---|---|
| Locker | Classic. She can open it if she **saw** you go in. |
| Under a bed | Crouch to enter. Safe unless she walks around the bed twice. |
| Laundry cart | Can be pushed around while you're inside (slow). |
| Privacy curtain | Weak: she notices if you breathe. |
| **Fake patient** (empty bed + sheet) | Hold perfectly still while she inspects you. Moving the mouse moves the sheet. |

- **Hold breath** when she's within ~4 m: a breath meter drains, and if it runs out you
  gasp loudly. Heartbeat audio and camera tremble get stronger as she gets closer.
- If she's suspicious she pauses outside your spot, mutters a voice note and **pretends to leave**.

## The Head Nurse
- Stout, 60-something, **enormous hips**, grey bun, cat-eye glasses on a chain, nurse cap,
  cardigan over her uniform, clipboard, squeaky orthopedic clogs, **name tag showing the
  name you set**.
- **Wiggle-o-meter:** the faster she moves, the harder her hips swing (jiggle physics).
- **Stuck in narrow gaps:** her hips wedge in narrow doorways/gaps for ~3 s (wiggling, boing
  sound) and then she pops through even angrier. Learning those routes is the skill.
- **Hip check:** she bumps doors open and knocks carts and wheelchairs over.
- **Catch:** she grabs you, spins you round and hip-bumps you across the room
  (ragdoll), then the write-up screen appears.

### AI (Phase 3, `src/game/nurse.js`)
`patrol → idle at a place → (glimpse/noise) investigate → look around → (eye full) alert/shout → chase
→ lost you (3 s out of sight) → go to last known spot → search → check up to 3 hiding spots → pretend to leave → come back once → patrol`
- **Sight:** 124° cone, 15 m (8 m if you crouch, ×0.7 in the dark wards), blocked by walls, tall furniture and curtains;
  crouching hides you behind beds and counters. Suspicion fills in ~1 s at 6 m, ~3 s at long range, almost instantly up close.
  Sneak up right behind her by crouching (for the anesthesia later).
- **Hearing:** running footsteps 10 m, walking 4 m, crouching 0.8 m, stumbling 9 m, running through a door 7 m,
  getting in/out of a hiding spot 1–3.5 m, gasping when your breath runs out 6.5 m. Walls halve the range.
- **Hiding checks:** if she *saw* you hide she walks straight there and pulls you out. Otherwise she checks nearby spots.
  Chance she finds you when she checks yours: curtain 90%, locker 55%, cart 50%, under bed 45%, fake patient 12%
  (100% if you moved). Holding your breath ×0.4; breathing right next to her +30% and she checks that spot first.
- **Caught:** she grabs you, you get a write-up (3 = fired), and you restart in the lounge.
- Still to come: `SLIPPED`, `DISTRACTED (donut)`, `ASLEEP (anesthesia)`, `ENRAGED` (Phase 4).

## 💉 Anesthesia injection (new)
- **One syringe per run**, spawned at a random place (med cabinet, crash cart, her office desk...).
  A second one exists in a locked drug fridge (needs a task to open).
- To use it you must reach her **from behind**, or while she's **stuck in a doorway**
  or **slipped on the mop puddle**. Big satisfying combo.
- Injecting from the front: she slaps it out of your hand (it flies away, you have to find it again).
- Effect: she wobbles, yawns and collapses snoring for **30 s** (Zzz bubbles, snores).
  A countdown ring shows over her head.
- When she wakes she is **ENRAGED** for 20 s: faster, louder, and the lights flicker.
- Optional: while she's asleep you can grab her **master key** from her cardigan pocket (shortcut).

## 🚨 Intensity / urgency system (new)
A single `danger` value (0 to 1) from her distance, line of sight and AI state drives everything:
| Layer | Calm | Suspicious | Hunting | CHASE |
|---|---|---|---|---|
| Music | ambient hum | low pulse | tense loop | full chase loop + percussion |
| Heartbeat | off | slow | fast | pounding |
| Screen | normal | slight vignette | red pulsing edges | red edges + shake on each of her stomps + chromatic aberration |
| Lights | normal | — | flicker near her | strong flicker in her corridor |
| HUD | — | 👂 icon | her face icon growing | her face icon huge + "RUN!" flash |
| Footsteps | — | distant thuds | louder | floor-shaking stomps |
- **Proximity meter**: a small face of her in a corner. It gets bigger and redder and
  shakes as she gets closer, even through walls, so you always feel her coming.
- Wake-up from anesthesia and "she pretends to leave" spike the intensity on purpose.

## 🎙️ Voice-note system (new)
The Head Nurse's voice lines are **your own recordings** (Urdu/Hindi, e.g. *"oye ruk!"*,
*"haye ye wo"*...). The game picks a random line from a category at the right moment.

Drop files into `sounds/voice/<category>/` (mp3/wav/ogg, any number per category):

| Category folder | When it plays | Example line ideas |
|---|---|---|
| `spotted` | the moment she sees you | "OYE!", "oye ruk!" |
| `chase` | every 3–6 s while chasing | "oye ruk ja!", "haye ye wo!", "bhaag kahan rahi ho?!" |
| `lost` | she lost you | "kahan gayi...", "mil jao gi tum" |
| `search` | searching or pretending to leave | humming, "hmmm...", "main jaanti hoon tum yahin ho" |
| `stuck` | wedged in a doorway | "haye meri kamar!", "uff!" |
| `slip` | slipped on the mop | "haaaye!" |
| `asleep` | anesthesia hits, then snoring | yawns, snore |
| `wake` | wakes up ENRAGED | "ab dekhna!" |
| `caught` | she catches you | "pakar liya!" |
| `idle` | random muttering on patrol | grumbling, tutting |

- Played as **3D positional audio** from her mouth (louder and clearer when you look back at her).
- Cooldowns so lines never overlap, and the same line isn't repeated twice in a row.
- **Subtitles** optional (the filename becomes the subtitle, e.g. `oye-ruk-ja.mp3` → "Oye ruk ja!").
- If a category is empty, it falls back to a synthesized grunt.

## Phase 5 implementation notes
- `src/game/audio.js`: Web Audio. All SFX are synthesized; her bus is a 3D (HRTF) panner that follows her and is low-pass
  filtered when a wall is between you (you hear her stomping *behind* walls). Music = ambient drone + tension cluster +
  pulse + 150 bpm chase drums/bass, mixed by the intensity value. Heartbeat speeds up with intensity.
- `src/game/voices.js`: bundled clips from `sounds/manifest.json` + your uploads (pause → 🎙️ Voice notes, stored in
  IndexedDB). Random pick, no immediate repeats, per-category cooldowns, subtitles from file names, synth fallbacks.
- Intensity drives: music layers, heartbeat, red vignette, her face meter (grows/reddens/shakes with distance, even
  through walls), lights flickering around her, camera shake on her stomps, "RUN!" flash when she spots you.
- Caught: she grabs you, then **hip-bumps** you across the room (camera tumble), boom, scream, write-up.
- Settings: volumes (master/music/SFX/voice), subtitles, screen shake, reduce flashing.

## Sounds made in code (no files needed)
Her stomps and clog squeaks, your sneaker squeaks, heartbeat, hip-stuck boing, hip-check thud,
cart crash, doors and lockers, keycard beep, heart monitor and flatline, call bell, fluorescent hum,
UI clicks, pickups, task success/fail, alarm, syringe *pssht*, snoring fallback, ambient and chase music loops.

## Sounds you supply (optional, drop-in)
`sounds/meme/` stingers (vine boom, bruh, airhorn, fart, record scratch, error sound...),
`sounds/scream/` (player caught, screaming kid). Any missing file falls back to synth.

## ⚙️ Settings (new)
Saved in the browser:
- **Head Nurse name** (default "Gertrude"). Used on her name tag (3D texture), subtitles, HUD,
  the write-up form ("Written up by: Head Nurse ___") and the intro text.
- Master / music / SFX / voice volume
- Look sensitivity, invert Y
- Difficulty: *Chill shift* / *Rage but winnable* (default) / *Pure rage*
- Subtitles on/off, screen shake on/off, flashing-lights reduction

## ⚖️ Difficulty (balanced with a bot)
Presets live in `src/game/difficulty.js`. `tools/dev/balance.mjs` runs a bot through the real player and AI code
at a fixed timestep: **chase** (she has just spotted you 6–9 m away, survive 90 s) and **explore** (walk between rooms for 150 s).
The *smart* bot flees through narrow doors, breaks line of sight, hides away from where she lost it and holds its breath;
the *panic* bot just runs.

| | Chase: smart escapes | Chase: panic escapes | Explore: survives 150 s |
|---|---|---|---|
| Chill shift | 83% | 80% | ~73% |
| Rage but winnable | ~72% | ~35% | ~73% |
| Pure rage | ~40% | ~15% | ~45% |
(40 runs each, ±10–15 points of noise.) What changes between levels:

| Knob | Chill | Rage | Pure rage |
|---|---|---|---|
| Her chase speed (you sprint 5.3 m/s) | 3.5 | 4.3 | 4.8 |
| Sight range / how fast the eye fills | 10 m / ×0.5 | 15 m / ×1 | 18 m / ×1.5 |
| Hearing | ×0.65 | ×1 | ×1.35 |
| "Spotted you!" shout (your head start) | 1.4 s | 0.85 s | 0.6 s |
| Gives up chasing after | 2.2 s out of sight | 3.2 s | 5 s |
| Hiding spots checked / search radius | 2 / 6 m | 3 / 7 m | 4 / 10 m |
| Find chance multiplier | ×0.65 | ×1 | ×1.25 |
| "How did she KNOW?!" (checks your real spot) | never | 12% | 40% |
| Pretends to leave | 15% | 45% | 75% |
| Stuck in narrow doors | ×1.4 | ×1 | ×0.75 |
| Your stamina / recovery | 9 s / 3.2 s | 6.5 s / 4.5 s | 5.5 s / 5.5 s |

## Patients and tasks
| Patient | Task | Noise |
|---|---|---|
| Grandpa (Bed 2) | Pill sorting; he spits out the wrong ones | low |
| Screaming Kid | Calm them before the screaming brings her | very high |
| Bedpan Bob | Bedpan swap | medium + smell cloud |
| IV Lady | Hang the IV bag without tangling the line | low |
| Flatline Frank | Defibrillator timing QTE, CLEAR! | huge |

## How a shift works (Phase 4)
1. **Rounds:** 5 patient tasks. Four need an item you find first (spawn spots are random every shift):
   | Patient | Needs | Minigame | Noise |
   |---|---|---|---|
   | Kid (Bed 1) | nothing | time your **SHH!** 4×; every miss = a scream (16 m). Until calmed, the kid screams every ~40–60 s anyway | very high |
   | Grandpa (Bed 2) | 💊 pills | pick pills in prescription order; wrong pill = *PTOO!* (4.5 m) | low |
   | Bob (Bed 3) | 🥣 bedpan | keep it balanced ◀ ▶ for 4 s; spill = *SPLASH* (7 m) | medium |
   | IV Lady (Bed 4) | 💧 IV bag | connect the line 1 → 4 before the timer; mistakes make her yelp | low |
   | Frank (ICU) | ⚡ defibrillator | **CLEAR!** timing 3×; every shock is 15 m loud | huge |
   The world keeps running while you do a task. She can walk in on you.
2. **Clock out** at the timesheet (east end of the main corridor) once all 5 are done.
3. **Leave** through the staff exit with the 🪪 keycard (or her 🗝️ master key).
4. All before **6 AM** (shift = 16 / 12 / 10 real minutes by difficulty), or you're fired.

**Ragebait in this phase:** patients ring the call bell right after you hide (30%), wet-floor signs make you slip if you run
past them, she slaps the syringe out of your hand if you try it from the front, and she wakes up enraged.

## Items
| Item | Key | What it does |
|---|---|---|
| 💉 Anesthesia syringe | 1 | From **behind**, or while she's stuck, slipped or eating: she sleeps 30 s, then wakes **ENRAGED** for 20 s (faster, sharper eyes). From the front: *SLAP*, it lands 2–4 m away and she's on to you. 1 per shift + 1 in the locked drug fridge |
| 🍩 Donut ×2 | 2 | Throw ~6 m. The landing makes a 9 m sound; she goes to it and eats for 6 s (even mid-chase, 70%) |
| ☕ Coffee ×2 | 3 | 6 s of turbo: sprint ×1.3 and no stamina drain |
| 🧹 Mop ×2 | 4 | 3 puddles each (60 s). She slips and sits on the floor for 2.8 s: injection window |
| 🪪 Keycard | – | Opens the staff exit |
| 🗝️ Master key | – | Steal it from her while she's asleep: opens the exit and the drug fridge (spare syringe) |

## Ragebait list
Call bells ringing while you hide; keycard sometimes in her office; wet-floor slips; fake leave;
fake-safe staff lounge (she comes for a vending machine snack); one-step-from-exit catches with
the write-up reason *"Almost made it 🤡"*; stumbling while looking back.

## Art direction
Stylized-realistic, "claymation/animated film" look: smooth sculpted forms, physically based
materials (fabric sheen, skin, steel, tile), soft shadows, ambient occlusion, cold blue-green
night lighting with flickering fluorescents.

### Model pipeline (Phase 1)
- **Characters** are sculpted as signed distance fields (smoothly blended ellipsoids/capsules), meshed,
  simplified with meshoptimizer, given baked ambient occlusion and auto skin weights, rigged and
  exported to `.glb` (`tools/bake-characters.mjs` → `assets/models/*.glb`).
  Clothes are separate shells, so hems and collars have real edges.
- **Animations** are procedural (in code) so speed and wiggle intensity can be driven by gameplay;
  the hips, belly and bust have spring-driven jiggle bones.
- **Props and items** are built in code from smooth primitives (`src/models/props.js`).
