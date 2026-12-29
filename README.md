# Rope Swing

A browser-based 2D rope swing platformer built with HTML, CSS, and Canvas
JavaScript. Swing between stationary or moving anchors, cross gaps, avoid
moving blockers, and reach the finish platform.

## Game overview

Rope Swing includes two courses:

- **Level 1 - Training Swing:** A single-screen course with wide platforms,
  safe landing areas, two stationary anchors, and no time pressure.
- **Level 2 - The Longer Swing:** A timed challenge with narrower platforms,
  longer gaps, moving anchors, moving blockers, and tighter swing timing.

The game includes live HUD information, particle effects, contextual tutorial
hints, pause and completion overlays, and keyboard and pointer controls.

## Controls

- **A / D** or **Left / Right arrow:** Move.
- **Space:** Jump while grounded; press again near an anchor to attach or
  release the rope.
- **E:** Attach or release the rope.
- **R:** Restart from Level 1.
- **Escape:** Pause/resume or release an attached rope.
- **Enter:** Start, resume, continue, or replay from an overlay.
- **Mouse/touch:** Click or tap an anchor to attach the rope.

When attached, use movement keys to build tangential momentum. Release at the
right moment to preserve velocity and jump toward the next landing surface.

## Rope swing mechanics

The player can attach to anchors within the configured rope length. Once
attached, the rope acts as a pendulum constraint: gravity pulls the player
downward while the rope keeps the player within range of the anchor. Movement
input supplies swing momentum. Releasing preserves momentum, with a small
jump-off boost.

## Scoring

- Successful rope attachment: **50 points**
- Gap crossing: **100 points**
- Safe landing: **25 points**
- Level completion: **500 points**
- Falling: **-100 points**
- Failed rope attempt: **-25 points**
- Missed objective/release: **-50 points**

The score cannot drop below zero. Falling resets the player to the current
level spawn and consumes one life.

## Run locally

1. Clone or download this repository.
2. Open `index.html` in a modern desktop or mobile browser.
3. Press **Play Game** or **Enter** to begin.

No build step, package installation, or external dependencies are required.

## Project structure

- `index.html` - semantic game interface and overlays
- `style.css` - platformer theme, HUD, responsive layout, and accessibility
- `game.js` - canvas renderer, game states, physics, levels, scoring, and input

## Testing checklist

- Start from the ready overlay.
- Complete both levels and confirm the victory overlay.
- Fall or collide in Level 2 and confirm respawn/life loss.
- Confirm the game-over replay resets score, lives, level, timer, and progress.
- Use the Restart button and R key to reset to Level 1.
- Test keyboard, mouse/touch, pause/resume, and responsive canvas controls.
