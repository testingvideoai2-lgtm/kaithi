# Prisoner's Journey (கைதியின் பயணம் · விடியல்)

An original 3D Tamil action-adventure game set during a 1990s monsoon night in Tamil Nadu. Play as **Vetri**, a quiet lorry driver racing against sunrise to carry life-saving medicine across a flooded hill road—while remembering his promise to attend his daughter Kayal's morning school function.

## Features

- **Six playable chapters** with real-time in-engine opening and closing cutscenes (letterbox bars, camera moves, gestures, subtitles, Skip button)
- **Dual gameplay**: third-person on-foot exploration, dialogue choices, stealth blockade, timed bridge puzzle, and wet-night lorry driving with a ghat-road boss chase
- **Natural spoken Tamil** with English subtitles, bundled locally with **Noto Sans Tamil** (no CDN or network calls at runtime)
- **Original Web Audio API soundtrack** featuring parai-inspired percussion and flute-like melodies (menu, drive, chase, emotion, ending), plus rain, diesel engine, brass lorry horn, thunder, and foley
- **Adaptive performance tiers**: Low, Medium, and High with automatic device detection
- **Controls**: Keyboard, mouse, gamepad, and large touch controls for phones
- **Offline PWA**: Installable on Android, desktop, and iPhone (manual Add to Home Screen guide) with clean service worker updates that preserve saved progress

## Local Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```

Every output file in `dist/` is well under Cloudflare's 25 MB per-asset limit.

## Deploy to Cloudflare Workers Static Assets via GitHub

1. Push this repository to a new GitHub repository (`main` branch).
2. Sign in to the [Cloudflare Dashboard](https://dash.cloudflare.com/) and open **Workers & Pages**.
3. Select **Create** → **Import a repository** and connect your GitHub account.
4. Pick your `vidiyal` repository and configure the build:
   - **Project name**: `vidiyal` (matches `wrangler.jsonc`)
   - **Build command**: `npm run build`
   - **Deploy command**: `npx wrangler deploy`
   - **Assets directory**: `./dist` (already set in `wrangler.jsonc`)
5. Click **Save and Deploy**. Every future push to `main` automatically rebuilds and publishes a new version.
6. Players who already have the game open or installed will see an **Update available** button—tapping it activates the new version without erasing their saved progress or collected cassettes.

### Manual CLI Deploy

```bash
npm install -g wrangler
wrangler login
npm run deploy
```

## Project Structure

- `src/game/strings.ts` — All UI copy, spoken Tamil dialogue, English subtitles, cassette notes, chapters, characters, endings, and credits
- `src/game/audio.ts` — Procedural Web Audio API music (parai + flute themes) and sound effects
- `src/game/save.ts` — Device-local save system, checkpoints, settings, and performance auto-detection
- `src/game/models.ts` — Procedural low-poly 3D assets (lorry, jeep, characters, tea stall, depot, blockade, ghat cliffs, bridge)
- `src/game/engine.ts` — Three.js runtime, chapter loader/disposer, driving & on-foot physics, stealth AI, rain/lightning, cutscene director
- `src/components/` — Menus, HUD, dialogue, cutscene letterbox, touch controls, settings, PWA install & update UI
- `wrangler.jsonc` — Cloudflare Workers Static Assets config
