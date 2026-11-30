# embervale

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Dikac17/embervale/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Dikac17/embervale/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

EMBERVALE is an original 2D survival game that runs offline in a desktop browser from static files — no network, no account, just the vale. You are a cloaked wanderer with a lantern and an axe. Gather wood, stone and berries by day, build a campfire, walls and a shelter before dark, and survive 3 nights while the ashwolves hunt. Hunger drains over time, starvation drains health, and the fire's warmth is the only thing that heals you through the night. Survive until the dawn of Day 4 to win; fall to hunger or wolves and the vale claims you.

How to play: WASD or arrows to move, mouse click or Space to chop trees, mine rocks, pick berries and fight wolves. Keys 1/2/3 (or the build buttons) pick a blueprint — Campfire, Wooden Wall, Shelter — then click the ground to place it. Q eats berries or meat. P pauses, R restarts after the end.

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080 in a desktop browser and click to begin. The hand-in program is `main.ts` (Node 22, standard library only): it copies `game/` and `screenshots/` to the output directory and writes `dossier.json`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=1xzg4p72&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
