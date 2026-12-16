# Luxury Pong • Midnight Arcade

Open `index.html` with `game.js` and `arcade.css` alongside it. No build, downloads or accounts required. For local development run `python3 -m http.server 3070 --bind 127.0.0.1` in this folder.

Tap Mode to choose a game or Difficulty to choose Casual, Club or Pro. Opening either menu pauses play. Difficulty changes preserve the score. Switching games during a match asks before resetting it. In fullscreen, reach Difficulty through the Mode menu. Tap Resume to keep playing. First to seven wins.

- **Jackpot** starts on a pinball table. Stars raise the value of the rally for both sides, up to three points. Each hit randomly grants a one-use left rail (Save), briefly stops the CPU (Ice), or fills the pot (Max). After four consecutive pops the stars go dark until a bottle returns the ball.
- **World Tour** takes you through Miami, Vegas, Tokyo, Dubai and Ibiza. Each champion has a signature move shown before serving. Win to unlock the next stop. Your browser remembers the next opponent when local storage is available. Completing Ibiza starts a new circuit.
- **Bottle Wars** opens a bottle picker for VIP (Curve), Ice (Freeze) and 24K (Rocket). Tap the bottle button before serving to change your pick. Freeze stops the CPU for 0.8 seconds. Rocket hits at maximum speed.
- **2 Players** shares one screen. In landscape, the left player uses W/S and the right player uses ↑/↓. In portrait, P1 plays from the bottom with A/D and P2 from the top with ←/→. Each player sees a score facing them. On touchscreens, start a drag on your half and move along your edge. Serves alternate.
- **Funk** features curve shots, a responsive bass line and an equalizer.
- **Classic** keeps the original straight returns and skips powers.

## Controls

All six modes automatically follow the screen orientation. Rotate during play to keep the current score and rally. Start a fresh drag after rotating. Use ⛶ to expand the court and × to exit. Browsers without fullscreen support hide the header and footer instead.

Press Space to serve, pause or resume. You can also tap the action button. In single-player, drag sideways in portrait or vertically in landscape. Use A/D or ←/→ in portrait and W/S or ↑/↓ in landscape. Hit near the center for a flat shot or aim with the tips. Best tracks the longest rally in the current session.

In Funk, Bottle Wars and World Tour, three returns charge your power across points. When the bottle glows gold, press X or tap the gold meter or the Ready button below the court. On touchscreens you can do this with a second finger while steering. Pink means the next return fires your shot. Press again to cancel. For Curve, hit with the top or bottom in landscape, or left or right in portrait, to bend toward that side after midfield.

On Casual, a dotted line shows where a clear opening serve will reach your bottle. The line disappears after contact and stays off on tables with moving bumpers.

Single-player wins unlock Sky Lounge and Gold Palace. Switch venues between points or while paused. Sound toggles music and effects together. Reduced motion preferences disable sweeping lights, spin, bursts and cash rain.

## Jackpot run

Win five first-to-seven matches in order. The heart shows how many continues remain. Your first loss offers one retry at 0–0 on the same table. The next loss ends the run. Reset or selecting another mode abandons the run. Runs last for the current page session.

1. **Jackpot** opens with the four fixed stars.
2. **Sidewinder** moves the stars along sliding rails.
3. **Switchback** switches the active stars after every bottle return. The ball passes through dotted rings.
4. **Overdrive** boosts speed by 25% on golden bumper hits, up to the speed cap.
5. **Last Orbit** spins two pairs of bumpers against the fastest CPU in the run.

The difficulty you choose before starting sets the base pace. Each level increases serve speed and CPU movement. An ice-blue bottle with snowflakes signals that the CPU is frozen.


## Browser tests

Run the local server above. With Python Playwright and Chromium at /usr/bin/chromium, run `python3 tests/powers.py`, `python3 tests/orientation.py` and `python3 tests/jackpot.py`. Set GAME_URL to test a different server.


## Simulated player feedback

Run `python3 tests/playtest.py` against the local server for seeded matches with four playstyles. See [the playtest notes](PLAYTEST.md) for the method, results and reproducible commands.
