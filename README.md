# Luxury Pong • Bottle Service

Play a first-to-seven match against the computer. Open `index.html` with `game.js` and `arcade.css` alongside it, or run `python3 -m http.server 8000 --bind 127.0.0.1` from this directory. No build, external fonts, or packages are required.

- Pick Casual, Club, or Pro before serving. Reset clears the score and unlocks difficulty selection.
- Press Space to serve, pause, resume, or start a rematch. On touchscreens use the button or tap the court to serve.
- Move the cyan champagne bottle with W/S, the arrow keys, or by dragging anywhere on the court.
- Hit near the center for a flat return. Use the upper and lower tips to angle shots as the rally speeds up.
- Best tracks the longest rally in the current page session.

The layout and styles live in `index.html` and `arcade.css`. The simulation, input handling and Canvas drawing live in `game.js`.

Difficulty sets the serve speed and CPU response. Each return adds 10% speed up to 950 court units per second. The simulation runs at 120 fixed steps per second. The CPU varies its aim on each incoming shot.

Canvas draws the nightclub, champagne bottles and spinning cash ball. Sweeping lights, spin, impact bursts and confetti respect reduced-motion preferences. The bass loop speeds up with each return. Sound toggles music and effects together.

Win a match to unlock Sky Lounge and a platinum bottle. A second victory unlocks Gold Palace and the 24K bottle. Use the venue button between points or while paused to change sets. Unlocks are saved in the current browser when local storage is available.

## Funk mode

Every three returns you make fill the meter, even across points. Press X or tap Curve to arm your next return. Press again to cancel. Hit with the top of the bottle to bend upward after midfield, or the bottom to bend downward. The groove gains percussion and chord accents as you charge.

Before serving the first point, tap Funk to switch to Classic. Reset clears your score and meter and unlocks the mode switch.
