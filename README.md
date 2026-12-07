# Sam's Scramble

A low-poly three.js endless runner: Sam the cat runs, jumps and slides through Grassy Fields, the Backyard, the Basement and the Neighbourhood. Missions level you up and unlock stages, power-ups and gear.

Ships as one self-contained `index.html` (three.js r158, fonts and game code inlined): no network, no server, works from any sub-folder.

## Build

```bash
python3 tools/build.py          # -> dist/index.html, dist/game.json, dist/thumbnail.webp
python3 tools/build.py --test   # same, plus the developer test hook (window.__dd)
```

Needs only Python 3 (standard library).

## Layout

| Path | What |
|---|---|
| `src/` | Game source. `game.js` pulls in the other `.js` files via `//#include`; `shell.html` is the page (UI + CSS). |
| `vendor/three.min.js` | three.js r158 (MIT, see `vendor/three-LICENSE`). |
| `fonts/` | Lilita One and Nunito, embedded at build time (SIL OFL 1.1). |
| `tools/build.py` | Inlines everything into `dist/index.html`. |
| `game.json`, `thumbnail.webp` | Wispwoods library metadata, copied into the build. |
| `ww-test.html` | Sandbox harness that mimics Wispwoods' iframe. |
| `.github/workflows/release.yml` | On every push to `main`, publishes `game.zip` as release `v<version>` if that version is new. |

## Wispwoods

- Saves: all progress (cans, level, missions, unlocks, gear, settings, best) is one object saved per profile with `window.Wispwoods.save()`, batched about 1.5 s after a change and at the end of every run; loaded with `load()` before the game starts (4 s timeout).
- High scores: best distance in metres via `submitScore()`; the results screen shows the family top 5 from `getScores(5)`.
- Without Wispwoods (plain browser) it falls back to `localStorage`.

### Release

1. Raise `version` in `game.json` (e.g. `1.0.0` → `1.0.1`).
2. Merge to `main`.
3. The workflow builds `game.zip` and publishes release `v1.0.1` (it skips if that version already exists).
4. Wispwoods → Manage shows the update.

### Test in the sandbox

```bash
python3 tools/build.py
npx http-server -p 8000 --cors      # then open http://localhost:8000/ww-test.html
```
