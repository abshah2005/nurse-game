# Sounds

Everything you hear works without files (it's synthesized in `src/game/audio.js`).
Recorded clips make it better. Two ways to add them:

1. **In the game** (no code): pause → 🎙️ Voice notes → "+ Add audio" on a category. Saved in that browser only.
2. **Bundled for everyone:** put files in `sounds/<group>/<category>/` and list the file names in `manifest.json`, e.g.
   `sounds/voice/chase/oye-ruk-ja.mp3` → `"voice": { "chase": ["oye-ruk-ja.mp3"] }`.

The file name becomes the subtitle: `oye-ruk-ja.mp3` → "Oye ruk ja!". A trailing number is ignored (`oye-ruk-2.mp3` → "Oye ruk!").

| Group | Categories |
|---|---|
| `voice` (her lines, played from her position) | spotted, chase, lost, search, stuck, slip, asleep, wake, caught, idle |
| `scream` | player (you, when caught), kid (Bed 1) |
| `meme` (stingers on top of key moments) | caught, spotted, slip, win |
