# best-racing-game-20261202-2000

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/raz-indri/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/raz-indri/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

## Ember Ridge Grand Prix — 3 laps, 12 corners, 5 AI rivals on the Cinder Loop

An original arcade racing game: race 3 laps around the 12-corner Cinder Loop against 5 AI rivals (VOLT, MIRA, JUNO, KAI, NOVA). Drift through hairpins, hit all 3 checkpoints per lap, watch the live minimap, and beat your best lap. Off-track gravel slows you down; walls slide you along instead of trapping you.

**How to play:** Arrow keys / WASD to drive (Up accelerate, Down brake/reverse, Left/Right steer), Space handbrake drift, P pause, R restart, M mute, C camera. Cross the checkered finish line after lap 3 to see the results table.

## Run it

```sh
python3 -m http.server --directory game 8080
```

Then open http://localhost:8080/ — no install, no network: every script, style and sound is a file under `game/` (sounds are synthesized with WebAudio). Source is split one job per file under `game/src/` (`config`, `track`, `car`, `ai`, `input`, `render`, `hud`, `audio`, `shots`, `main`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
