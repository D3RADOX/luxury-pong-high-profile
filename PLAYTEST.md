# Midnight Arcade playtest

The comparison used local build `86f4fab` and this revision in Chromium. Four scripted controllers played first-to-seven matches using the game's fixed-step simulation and score handling. No live accounts, remote players or player data were involved. The scripts are useful for spotting mechanical failures. They cannot judge fun, teachability or how a phone feels in the hand.

## What changed

| Test | Before | After |
|---|---:|---:|
| Learner missed opening serve, Casual Classic | 84 / 365 | 6 / 350 |
| Learner missed opening serve, first Casual Jackpot table | 31 / 154 | 2 / 122 |
| Curve shots scoring directly, Club Bottle Wars | 0 / 578 | 146 / 557 |

The baseline and revised builds each ran 768 Classic and Jackpot matches plus 60 Bottle Wars matches in this comparison. The same starting seeds were used. Rally lengths and counts can diverge because scoring changes which match ends first. The comparison counts rallies with no paddle returns as missed serves and counts a shot as a direct winner if the player scored without an intervening CPU return.

- **Curve.** The player arc turned back before the goal. Limit its angle while preserving speed. A regression test forces clean misses on both sides, including bank shots. At a second seed, direct winners rose from 0/465 to 107/432 across 48 matches per build.
- **Casual.** A slower horizontal serve still had the same sideways speed as Pro. Reduced that sideways speed and added a clear-path guide. At a second seed, Classic misses dropped from 75/354 to 10/363. Bots do not read the guide, so these numbers measure the speed change alone.
- **Touch.** In Chromium, holding a drag prevented a second finger from clicking the charged meter. Both the top meter and the lower Ready button now accept a second touch. A separate two-finger input test covers arming and cancellation.

## What still needs player feedback

The fast edge-aiming controller won 27/32 Pro Classic matches. Reading sharp shots earlier stretched its average rally from 10.9 to 14.9 seconds for just one fewer win. An alternative corner attack let the keyboard controller win 19/32 instead of 15/32. Neither Pro experiment shipped.

For a first human session, give a new player Casual Classic without coaching. Watch whether they can return a serve and explain the dotted line. Then try Bottle Wars on a phone. Can they arm and fire without lifting their steering hand? For experienced players, check whether a repeated edge shot beats Pro too reliably. These are open questions.

## Reproduction

Run a static server from the project root and install Python Playwright with Chromium at /usr/bin/chromium. Use the same test harness against both builds. Pass `--url` to target a different server.

```sh
python3 -m http.server 3070 --bind 127.0.0.1
# In another terminal
python3 tests/playtest.py --matches 32
python3 tests/playtest.py --matches 20 --games wars-0 --levels 1 --profiles keys drag striker
python3 tests/playtest.py --matches 32 --seed 89123 --games classic jackpot --levels 0 --profiles learner
python3 tests/playtest.py --matches 16 --seed 89123 --games wars-0 --levels 1 --profiles keys drag striker
```

Output is one JSON record per combination. Difficulty 0/1/2 corresponds to Casual/Club/Pro. Bottle Wars variants wars-0/1/2 select Curve/Freeze/Rocket. Each Jackpot match starts on the first table. Use tests/jackpot.py for progression and all five tables.

| Controller | Observation delay | Behavior |
|---|---:|---|
| learner | 300 ms | Follows the ball with noisy aim, no prediction or powers |
| keys | 200 ms | Predicts 120 ms ahead and holds movement keys |
| drag | 200 ms | Same prediction with a speed-limited drag |
| striker | 150 ms | Predicts 160 ms ahead and aims off center |

Profiles use modeled inputs inside the browser. They run faster than wall time with rendering and audio disabled. Real keyboard, touch and rendering behavior require separate browser tests. The three advanced controllers arm available powers as soon as they can.
