const canvas = document.getElementById("game");
const context = canvas.getContext("2d");
const startScreen = document.getElementById("start-screen");
const startButton = document.getElementById("start-button");
const restartButton = document.getElementById("restart-button");
const overlayEyebrow = document.getElementById("overlay-eyebrow");
const overlayTitle = document.getElementById("start-title");
const overlayDescription = document.getElementById("start-description");
const overlayInstructions = startScreen.querySelector(".game-instructions");
const ropeStatus = document.getElementById("rope-status");
const scoreDisplay = document.getElementById("score");
const levelDisplay = document.getElementById("level");
const timerDisplay = document.getElementById("timer");
const livesDisplay = document.getElementById("lives");
const levelTitle = document.getElementById("level-title");
const progressText = document.getElementById("progress-text");
const progressBar = document.getElementById("level-progress");
const progressFill = progressBar ? progressBar.querySelector(".progress-fill") : null;
const objectiveDisplay = document.querySelector(".level-info dd");
const pressedKeys = new Set();
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
let reducedMotion = reducedMotionQuery.matches;

reducedMotionQuery.addEventListener("change", (event) => {
  reducedMotion = event.matches;
});

const WORLD = Object.freeze({
  width: 960,
  height: 540,
});

canvas.width = WORLD.width;
canvas.height = WORLD.height;

const gameState = {
  status: "ready",
  lastTimestamp: null,
  elapsedTime: 0,
  deltaTime: 0,
  score: 0,
  level: 1,
  lives: 3,
  completedGaps: new Set(),
  failedAttempts: 0,
};

const GAME_STATES = Object.freeze({
  READY: "ready",
  PLAYING: "playing",
  PAUSED: "paused",
  LEVEL_COMPLETE: "level_complete",
  WIN: "win",
  GAME_OVER: "game_over",
});

function setOverlay({
  eyebrow,
  title,
  description,
  buttonLabel,
  showInstructions = true,
}) {
  overlayEyebrow.textContent = eyebrow;
  overlayTitle.textContent = title;
  overlayDescription.textContent = description;
  startButton.innerHTML = buttonLabel;
  startButton.setAttribute("aria-label", buttonLabel);
  overlayInstructions.hidden = !showInstructions;
  startScreen.hidden = false;
  startScreen.dataset.state = gameState.status;
  startScreen.setAttribute("aria-hidden", "false");
  canvas.setAttribute("aria-describedby", "start-description");
  startButton.focus();
}

function hideOverlay() {
  startScreen.hidden = true;
  startScreen.setAttribute("aria-hidden", "true");
  startButton.blur();
  canvas.removeAttribute("aria-describedby");
  canvas.focus();
}

function showReadyState() {
  gameState.status = GAME_STATES.READY;
  setOverlay({
    eyebrow: "Welcome to",
    title: "Rope Swing",
    description: "Build momentum and swing across every gap.",
    buttonLabel: "<span aria-hidden=\"true\">&#9654;</span> Play Game",
  });
}

function showPausedState() {
  gameState.status = GAME_STATES.PAUSED;
  setOverlay({
    eyebrow: "Game paused",
    title: "Take a breath",
    description: "Your progress is saved. Resume when you're ready.",
    buttonLabel: "<span aria-hidden=\"true\">&#9654;</span> Resume",
    showInstructions: false,
  });
}

function showLevelCompleteState() {
  gameState.status = GAME_STATES.LEVEL_COMPLETE;
  setOverlay({
    eyebrow: "Level complete",
    title: "Great swing!",
    description: "You cleared the course. Continue to the next challenge.",
    buttonLabel: "Continue",
  });
}

function showWinState() {
  gameState.status = GAME_STATES.WIN;
  setOverlay({
    eyebrow: "Course complete",
    title: "You win!",
    description: `Final score: ${gameState.score}`,
    buttonLabel: "Play Again",
  });
}

function showGameOverState() {
  gameState.status = GAME_STATES.GAME_OVER;
  setOverlay({
    eyebrow: "Out of lives",
    title: "Game over",
    description: `Final score: ${gameState.score}`,
    buttonLabel: "Try Again",
  });
}

const SCORE = Object.freeze({
  ropeAttachment: 50,
  gapCrossing: 100,
  safeLanding: 25,
  levelCompletion: 500,
  fallPenalty: 100,
  failedAttemptPenalty: 25,
  missedObjectivePenalty: 50,
});

function updateScoreDisplay() {
  if (scoreDisplay) {
    scoreDisplay.textContent = String(Math.max(0, gameState.score)).padStart(4, "0");
  }
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

function updateHud() {
  const level = LEVELS[gameState.level - 1];
  const centerX = player.position.x + player.width / 2;
  const levelStart = level.spawn.x;
  const levelEnd = level.finish.x + level.finish.width;
  const progress = Math.max(
    0,
    Math.min(100, ((centerX - levelStart) / (levelEnd - levelStart)) * 100)
  );
  const completedCount = gameState.completedGaps.size;
  const objective = gameState.status === "complete"
    ? "Level complete!"
    : player.ropeAttached
      ? "Swing toward the next landing platform"
      : `${completedCount}/${level.gaps.length} gaps crossed`;

  if (levelDisplay) {
    levelDisplay.textContent = `${gameState.level} / ${LEVELS.length}`;
  }
  if (timerDisplay) {
    timerDisplay.textContent = formatTime(gameState.elapsedTime);
  }
  if (livesDisplay) {
    livesDisplay.textContent = String(gameState.lives);
  }
  if (levelTitle) {
    levelTitle.textContent = `Level ${gameState.level} - ${level.name}`;
  }
  if (progressText) {
    progressText.textContent = `${Math.round(progress)}%`;
  }
  if (progressBar) {
    progressBar.setAttribute("aria-valuenow", String(Math.round(progress)));
  }
  if (progressFill) {
    progressFill.style.width = `${progress}%`;
  }
  if (objectiveDisplay) {
    objectiveDisplay.textContent = objective;
  }
}

function awardPoints(points) {
  gameState.score = Math.max(0, gameState.score + points);
  updateScoreDisplay();
}

const PHYSICS = Object.freeze({
  gravity: 1350,
  jumpStrength: 520,
  ropeLength: 180,
  ropeDamping: 0.999,
  ropeSwingAcceleration: 220,
  groundAcceleration: 1600,
  airAcceleration: 780,
  groundDrag: 1100,
  airDrag: 180,
  maxFallSpeed: 760,
  horizontalAcceleration: 1500,
  horizontalDrag: 900,
  maxHorizontalSpeed: 280,
  collisionBounds: Object.freeze({
    left: 0,
    right: WORLD.width,
    top: 0,
    bottom: WORLD.height,
  }),
});

const LEVELS = Object.freeze([
  Object.freeze({
    name: "Training Swing",
    training: true,
    timeLimit: null,
    spawn: Object.freeze({ x: 80, y: 420 }),
    finish: Object.freeze({ x: 820, y: 410, width: 100, height: 60 }),
    gaps: Object.freeze([
      Object.freeze({ start: 300, end: 390, floor: 470 }),
      Object.freeze({ start: 590, end: 680, floor: 470 }),
    ]),
    platforms: Object.freeze([
      Object.freeze({ x: 30, y: 470, width: 270, height: 30 }),
      Object.freeze({ x: 390, y: 470, width: 200, height: 30 }),
      Object.freeze({ x: 680, y: 470, width: 240, height: 30 }),
    ]),
    anchors: Object.freeze([
      Object.freeze({ x: 345, y: 245 }),
      Object.freeze({ x: 635, y: 245 }),
    ]),
    instructions: "Practice swinging across one gap at a time.",
  }),
  Object.freeze({
    name: "The Longer Swing",
    training: false,
    timeLimit: 120,
    spawn: Object.freeze({ x: 70, y: 420 }),
    finish: Object.freeze({ x: 875, y: 370, width: 55, height: 100 }),
    gaps: Object.freeze([
      Object.freeze({ start: 190, end: 300, floor: 470 }),
      Object.freeze({ start: 395, end: 500, floor: 470 }),
      Object.freeze({ start: 620, end: 740, floor: 470 }),
      Object.freeze({ start: 835, end: 875, floor: 470 }),
    ]),
    platforms: Object.freeze([
      Object.freeze({ x: 30, y: 470, width: 160, height: 30 }),
      Object.freeze({ x: 300, y: 430, width: 95, height: 30 }),
      Object.freeze({ x: 500, y: 390, width: 120, height: 30 }),
      Object.freeze({ x: 740, y: 430, width: 95, height: 30 }),
      Object.freeze({ x: 875, y: 470, width: 55, height: 30 }),
    ]),
    anchors: Object.freeze([
      Object.freeze({ baseX: 245, baseY: 185, amplitudeX: 28, speed: 1.1 }),
      Object.freeze({ baseX: 445, baseY: 170, amplitudeX: 22, speed: 1.35 }),
      Object.freeze({ baseX: 680, baseY: 205, amplitudeX: 32, speed: 1.2 }),
      Object.freeze({ baseX: 805, baseY: 175, amplitudeX: 18, speed: 1.55 }),
    ]),
    blockers: Object.freeze([
      Object.freeze({ baseX: 340, y: 340, width: 34, height: 34, amplitudeX: 55, speed: 1.8, pattern: "horizontal" }),
      Object.freeze({ baseX: 570, y: 285, width: 28, height: 28, amplitudeX: 42, amplitudeY: 38, speed: 2.1, pattern: "vertical" }),
      Object.freeze({ baseX: 790, y: 350, width: 36, height: 36, amplitudeX: 48, amplitudeY: 24, speed: 1.65, pattern: "figure-eight" }),
    ]),
  }),
]);

const player = {
  width: 32,
  height: 42,
  position: { x: 0, y: 0 },
  velocity: { x: 0, y: 0 },
  grounded: false,
  facing: 1,
  ropeAttached: false,
  anchor: null,
  animationTime: 0,
  ropeFeedback: 0,
  landingSquash: 0,
  invulnerableTime: 0,
};

const effects = [];
const swingTrail = [];

function spawnParticles(x, y, colors, count, speed = 120) {
  for (let index = 0; index < count; index += 1) {
    const angle = (Math.PI * 2 * index) / count + Math.random() * 0.35;
    const velocity = speed * (0.55 + Math.random() * 0.45);
    effects.push({
      x,
      y,
      velocityX: Math.cos(angle) * velocity,
      velocityY: Math.sin(angle) * velocity,
      size: 2 + Math.random() * 4,
      life: 0.45 + Math.random() * 0.35,
      maxLife: 0.8,
      color: colors[index % colors.length],
    });
  }
}

function updateEffects(deltaTime) {
  if (reducedMotion) {
    effects.length = 0;
    return;
  }

  for (let index = effects.length - 1; index >= 0; index -= 1) {
    const effect = effects[index];
    effect.life -= deltaTime;
    effect.x += effect.velocityX * deltaTime;
    effect.y += effect.velocityY * deltaTime;
    effect.velocityY += 260 * deltaTime;
    effect.velocityX *= 0.98;

    if (effect.life <= 0) {
      effects.splice(index, 1);
    }
  }
}

function drawEffects() {
  for (const effect of effects) {
    context.save();
    context.globalAlpha = Math.max(0, effect.life / effect.maxLife);
    context.fillStyle = effect.color;
    context.beginPath();
    context.arc(effect.x, effect.y, effect.size, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }
}

function updateSwingTrail(deltaTime) {
  if (reducedMotion) {
    swingTrail.length = 0;
    return;
  }

  if (player.ropeAttached) {
    swingTrail.push({
      x: player.position.x + player.width / 2,
      y: player.position.y + player.height / 2,
      life: 0.28,
    });
  }

  for (let index = swingTrail.length - 1; index >= 0; index -= 1) {
    swingTrail[index].life -= deltaTime;
    if (swingTrail[index].life <= 0) {
      swingTrail.splice(index, 1);
    }
  }
}

function drawSwingTrail() {
  context.save();
  for (let index = 0; index < swingTrail.length; index += 1) {
    const trail = swingTrail[index];
    context.globalAlpha = trail.life / 0.28 * 0.32;
    context.fillStyle = "#fff2b2";
    context.beginPath();
    context.arc(trail.x, trail.y, 5 + index * 0.05, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

function loadLevel(levelIndex) {
  const level = LEVELS[levelIndex];
  player.position.x = level.spawn.x;
  player.position.y = level.spawn.y;
  player.velocity.x = 0;
  player.velocity.y = 0;
  player.grounded = false;
  player.ropeAttached = false;
  player.anchor = null;
  player.ropeFeedback = 0;
  player.landingSquash = 0;
  player.invulnerableTime = 0;
  effects.length = 0;
  swingTrail.length = 0;
  gameState.level = levelIndex + 1;
  gameState.completedGaps.clear();
}

function startOrResumeGame() {
  if (gameState.status === GAME_STATES.PAUSED) {
    gameState.status = GAME_STATES.PLAYING;
    gameState.lastTimestamp = null;
    hideOverlay();
    return;
  }

  if (gameState.status === GAME_STATES.LEVEL_COMPLETE) {
    loadLevel(Math.min(gameState.level, LEVELS.length - 1));
  } else if (
    gameState.status === GAME_STATES.WIN ||
    gameState.status === GAME_STATES.GAME_OVER
  ) {
    gameState.score = 0;
    gameState.lives = 3;
    gameState.elapsedTime = 0;
    loadLevel(0);
  }

  gameState.status = GAME_STATES.PLAYING;
  gameState.lastTimestamp = null;
  updateScoreDisplay();
  updateRopeStatus("Ready");
  updateHud();
  hideOverlay();
  canvas.focus();
}

function restartGame() {
  gameState.status = GAME_STATES.PLAYING;
  gameState.score = 0;
  gameState.lives = 3;
  gameState.elapsedTime = 0;
  gameState.failedAttempts = 0;
  gameState.lastTimestamp = null;
  gameState.completedGaps.clear();
  loadLevel(0);
  updateScoreDisplay();
  updateRopeStatus("Ready");
  updateHud();
  hideOverlay();
  canvas.focus();
}

function getLevelAnchors() {
  const level = LEVELS[gameState.level - 1];

  if (level.training) {
    return level.anchors;
  }

  return level.anchors.map((anchor, index) => ({
    x: anchor.baseX + Math.sin(gameState.elapsedTime * anchor.speed + index) *
      anchor.amplitudeX,
    y: anchor.baseY,
  }));
}

function getLevelBlockers() {
  const level = LEVELS[gameState.level - 1];

  if (!level.blockers) {
    return [];
  }

  return level.blockers.map((blocker, index) => {
    const phase = gameState.elapsedTime * blocker.speed + index;
    const pattern = blocker.pattern || "horizontal";
    const horizontalOffset = Math.sin(phase) * blocker.amplitudeX;
    const verticalOffset =
      pattern === "vertical"
        ? Math.sin(phase) * (blocker.amplitudeY || 45)
        : pattern === "figure-eight"
          ? Math.sin(phase * 2) * (blocker.amplitudeY || 28)
          : 0;

    return {
      ...blocker,
      x: blocker.baseX + horizontalOffset,
      y: blocker.y + verticalOffset,
    };
  });
}

function findNearestAnchor() {
  const level = LEVELS[gameState.level - 1];
  const playerCenter = {
    x: player.position.x + player.width / 2,
    y: player.position.y + player.height / 2,
  };

  let nearest = null;
  let nearestDistance = Infinity;

  for (const anchor of getLevelAnchors()) {
    const distance = Math.hypot(
      anchor.x - playerCenter.x,
      anchor.y - playerCenter.y
    );

    if (distance <= PHYSICS.ropeLength && distance < nearestDistance) {
      nearest = anchor;
      nearestDistance = distance;
    }
  }

  return nearest;
}

function toggleRope() {
  if (player.ropeAttached) {
    const releaseVelocity = {
      x: player.velocity.x,
      y: player.velocity.y,
    };
    player.ropeAttached = false;
    player.anchor = null;
    player.velocity.x = releaseVelocity.x * 1.08;
    player.velocity.y = Math.min(releaseVelocity.y - 45, -30);
    player.ropeFeedback = 0.35;
    updateRopeStatus("Released");
    awardPoints(SCORE.missedObjectivePenalty);
    return;
  }

  const anchor = findNearestAnchor();
  if (anchor) {
    const blockedByObstacle = getLevelBlockers().some((blocker) => {
      const playerCenter = {
        x: player.position.x + player.width / 2,
        y: player.position.y + player.height / 2,
      };

      return lineIntersectsRect(
        playerCenter,
        anchor,
        blocker
      );
    });

    if (blockedByObstacle) {
      updateRopeStatus("Blocked");
      awardPoints(-SCORE.failedAttemptPenalty);
      return;
    }

    player.anchor = anchor;
    player.ropeAttached = true;
    player.velocity.y *= 0.92;
    player.ropeFeedback = 0.5;
    updateRopeStatus("Attached");
    awardPoints(SCORE.ropeAttachment);
    spawnParticles(anchor.x, anchor.y, ["#ffd447", "#fff2b2", "#c68642"], 12, 90);
  }
}

function lineIntersectsRect(start, end, rect) {
  const steps = 12;
  for (let step = 1; step < steps; step += 1) {
    const t = step / steps;
    const x = start.x + (end.x - start.x) * t;
    const y = start.y + (end.y - start.y) * t;

    if (
      x >= rect.x &&
      x <= rect.x + rect.width &&
      y >= rect.y &&
      y <= rect.y + rect.height
    ) {
      return true;
    }
  }

  return false;
}

function updateRopeStatus(label) {
  if (ropeStatus) {
    ropeStatus.innerHTML = `<span class="status-dot"></span>${label}`;
  }
}

function canvasPoint(event) {
  const bounds = canvas.getBoundingClientRect();
  const scaleX = WORLD.width / bounds.width;
  const scaleY = WORLD.height / bounds.height;
  return {
    x: (event.clientX - bounds.left) * scaleX,
    y: (event.clientY - bounds.top) * scaleY,
  };
}

function attachRopeFromPointer(point) {
  const level = LEVELS[gameState.level - 1];
  const anchor = getLevelAnchors().find(
    (candidate) =>
      Math.hypot(candidate.x - point.x, candidate.y - point.y) <= 24
  );

  if (!anchor) {
    toggleRope();
    return;
  }

  const playerCenter = {
    x: player.position.x + player.width / 2,
    y: player.position.y + player.height / 2,
  };
  const distance = Math.hypot(
    anchor.x - playerCenter.x,
    anchor.y - playerCenter.y
  );

  if (distance > PHYSICS.ropeLength) {
    updateRopeStatus("Out of range");
    player.ropeFeedback = 0.25;
    awardPoints(-SCORE.failedAttemptPenalty);
    return;
  }

  player.anchor = anchor;
  player.ropeAttached = true;
  player.ropeFeedback = 0.5;
  updateRopeStatus("Attached");
  awardPoints(SCORE.ropeAttachment);
}

function applyRopeConstraint() {
  if (!player.ropeAttached || !player.anchor) {
    return;
  }

  const centerX = player.position.x + player.width / 2;
  const centerY = player.position.y + player.height / 2;
  let offsetX = centerX - player.anchor.x;
  let offsetY = centerY - player.anchor.y;
  let distance = Math.hypot(offsetX, offsetY);

  if (distance === 0) {
    offsetX = 1;
    offsetY = 0;
    distance = 1;
  }

  const constraint = PHYSICS.ropeLength;
  const directionX = offsetX / distance;
  const directionY = offsetY / distance;
  const radialVelocity =
    player.velocity.x * directionX + player.velocity.y * directionY;

  if (radialVelocity > 0) {
    player.velocity.x -= radialVelocity * directionX;
    player.velocity.y -= radialVelocity * directionY;
  }

  if (distance > constraint) {
    const excess = distance - constraint;
    player.position.x -= directionX * excess;
    player.position.y -= directionY * excess;
  }

  player.grounded = false;
}

function applySwingMovement(deltaTime) {
  if (!player.ropeAttached) {
    return;
  }

  const movingLeft = pressedKeys.has("ArrowLeft") || pressedKeys.has("KeyA");
  const movingRight = pressedKeys.has("ArrowRight") || pressedKeys.has("KeyD");
  const input = Number(movingRight) - Number(movingLeft);

  if (input !== 0) {
    player.velocity.x += input * PHYSICS.ropeSwingAcceleration * deltaTime;
  }
}

function applyHorizontalMovement(deltaTime) {
  const movingLeft = pressedKeys.has("ArrowLeft") || pressedKeys.has("KeyA");
  const movingRight = pressedKeys.has("ArrowRight") || pressedKeys.has("KeyD");
  const direction = Number(movingRight) - Number(movingLeft);
  const acceleration = player.grounded
    ? PHYSICS.groundAcceleration
    : PHYSICS.airAcceleration;
  const drag = player.grounded ? PHYSICS.groundDrag : PHYSICS.airDrag;

  if (direction !== 0) {
    player.facing = direction;
    player.velocity.x += direction * acceleration * deltaTime;
  } else if (Math.abs(player.velocity.x) > 1) {
    const dragAmount = drag * deltaTime;
    player.velocity.x -= Math.sign(player.velocity.x) * Math.min(
      Math.abs(player.velocity.x),
      dragAmount
    );
  } else {
    player.velocity.x = 0;
  }

  player.velocity.x = Math.max(
    -PHYSICS.maxHorizontalSpeed,
    Math.min(PHYSICS.maxHorizontalSpeed, player.velocity.x)
  );
}

function resolvePlatformCollisions(previousBottom) {
  const level = LEVELS[gameState.level - 1];
  const playerBottom = player.position.y + player.height;
  const playerRight = player.position.x + player.width;
  const wasGrounded = player.grounded;

  player.grounded = false;

  const playerBottomBefore = previousBottom;
  const descending = player.velocity.y >= 0;

  for (const platform of level.platforms) {
    const overlapsHorizontally =
      playerRight > platform.x &&
      player.position.x < platform.x + platform.width;
    const crossedTop =
      playerBottomBefore <= platform.y &&
      playerBottom >= platform.y;

    const withinPlatformDepth =
      playerBottom >= platform.y &&
      playerBottomBefore <= platform.y + platform.height;

    if (
      overlapsHorizontally &&
      descending &&
      (crossedTop || withinPlatformDepth)
    ) {
      player.position.y = platform.y - player.height;
      player.velocity.y = 0;
      player.grounded = true;
      if (!wasGrounded) {
        player.landingSquash = 0.18;
        awardPoints(SCORE.safeLanding);
        spawnParticles(
          player.position.x + player.width / 2,
          platform.y,
          ["#f8fafc", "#c68642", "#5cb85c"],
          10,
          70
        );
      }
      break;
    }
  }

  player.position.x = Math.max(
    PHYSICS.collisionBounds.left,
    Math.min(
      player.position.x,
      PHYSICS.collisionBounds.right - player.width
    )
  );

  if (player.position.y < PHYSICS.collisionBounds.top) {
    player.position.y = PHYSICS.collisionBounds.top;
    player.velocity.y = 0;
  }

  if (playerBottom > PHYSICS.collisionBounds.bottom) {
    handleFall();
  }
}

function resolveBlockerCollisions() {
  if (player.invulnerableTime > 0) {
    return;
  }

  const playerRight = player.position.x + player.width;
  const playerBottom = player.position.y + player.height;

  for (const blocker of getLevelBlockers()) {
    const overlaps =
      playerRight > blocker.x &&
      player.position.x < blocker.x + blocker.width &&
      playerBottom > blocker.y &&
      player.position.y < blocker.y + blocker.height;

    if (overlaps) {
      handleFall();
      break;
    }
  }
}

function handleFall() {
  spawnParticles(
    player.position.x + player.width / 2,
    player.position.y + player.height / 2,
    ["#fecaca", "#b91c1c", "#ffd447"],
    18,
    150
  );
  awardPoints(-SCORE.fallPenalty);
  gameState.failedAttempts += 1;
  gameState.lives -= 1;

  if (gameState.lives <= 0) {
    gameState.lives = 3;
    showGameOverState();
    return;
  }

  loadLevel(gameState.level - 1);
  player.invulnerableTime = 0.75;
  updateRopeStatus("Ready");
}

function checkGapCrossings(previousCenterX) {
  const level = LEVELS[gameState.level - 1];
  const centerX = player.position.x + player.width / 2;

  level.gaps.forEach((gap, index) => {
    const crossedGap =
      previousCenterX <= gap.start &&
      centerX >= gap.end &&
      !gameState.completedGaps.has(index);

    if (crossedGap) {
      gameState.completedGaps.add(index);
      awardPoints(SCORE.gapCrossing);
    }
  });
}

function checkLevelCompletion() {
  const level = LEVELS[gameState.level - 1];
  const centerX = player.position.x + player.width / 2;
  const bottom = player.position.y + player.height;

  if (
    centerX >= level.finish.x &&
    centerX <= level.finish.x + level.finish.width &&
    bottom >= level.finish.y &&
    bottom <= level.finish.y + level.finish.height
  ) {
    awardPoints(SCORE.levelCompletion);
    updateRopeStatus("Complete");
    if (gameState.level >= LEVELS.length) {
      showWinState();
    } else {
      showLevelCompleteState();
    }
  }
}

function update(deltaTime) {
  if (gameState.status !== GAME_STATES.PLAYING) {
    return;
  }

  const fixedStep = 1 / 120;
  const steps = Math.max(1, Math.ceil(deltaTime / fixedStep));
  const stepDelta = deltaTime / steps;

  gameState.elapsedTime += deltaTime;
  player.animationTime += deltaTime;
  player.ropeFeedback = Math.max(0, player.ropeFeedback - deltaTime);
  player.landingSquash = Math.max(0, player.landingSquash - deltaTime);
  player.invulnerableTime = Math.max(0, player.invulnerableTime - deltaTime);
  updateEffects(deltaTime);
  updateSwingTrail(deltaTime);

  const previousBottom = player.position.y + player.height;
  const previousCenterX = player.position.x + player.width / 2;

  for (let step = 0; step < steps; step += 1) {
    if (!player.ropeAttached) {
      applyHorizontalMovement(stepDelta);
    }

    player.position.x += player.velocity.x * stepDelta;
    player.velocity.y += PHYSICS.gravity * stepDelta;
    player.velocity.y = Math.min(player.velocity.y, PHYSICS.maxFallSpeed);
    player.position.y += player.velocity.y * stepDelta;

    applySwingMovement(stepDelta);
    applyRopeConstraint();
    resolvePlatformCollisions(previousBottom);
    resolveBlockerCollisions();
  }

  checkGapCrossings(previousCenterX);
  checkLevelCompletion();
}

function getPlayerPose() {
  if (player.ropeAttached) {
    return "swinging";
  }

  if (!player.grounded) {
    return "jumping";
  }

  return Math.abs(player.velocity.x) > 20 ? "running" : "idle";
}

function drawPlayerBody(pose) {
  const time = player.animationTime;
  const runCycle = Math.sin(time * 12);
  const idleBob = Math.sin(time * 3) * 1.5;
  const isSwinging = pose === "swinging";
  const isJumping = pose === "jumping";
  const isRunning = pose === "running";
  const legSwing = isRunning ? runCycle * 8 : isSwinging ? 7 : 0;
  const armSwing = isRunning ? -runCycle * 5 : isSwinging ? 12 : 0;

  context.save();
  context.translate(
    player.position.x + player.width / 2,
    player.position.y + player.height / 2 + (pose === "idle" ? idleBob : 0)
  );
  if (player.landingSquash > 0) {
    const squash = 1 - player.landingSquash * 0.45;
    context.scale(1 / squash, squash);
  }
  context.scale(player.facing, 1);
  context.lineCap = "round";
  context.lineJoin = "round";

  context.strokeStyle = "#145a32";
  context.lineWidth = 5;
  context.beginPath();
  context.moveTo(-7, 8);
  context.lineTo(-7 - legSwing, 19);
  context.moveTo(7, 8);
  context.lineTo(7 + legSwing, 19);
  context.stroke();

  context.strokeStyle = "#8b5a2b";
  context.lineWidth = 7;
  context.beginPath();
  context.moveTo(-8, -5);
  context.lineTo(-15 - armSwing, 6);
  context.moveTo(8, -5);
  context.lineTo(15 + armSwing, 6);
  context.stroke();

  context.fillStyle = "#ffd447";
  context.beginPath();
  context.roundRect(-12, -10, 24, 22, 6);
  context.fill();

  context.fillStyle = "#f2c078";
  context.beginPath();
  context.arc(0, -19, 11, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#145a32";
  context.beginPath();
  context.arc(-4, -20, 1.5, 0, Math.PI * 2);
  context.arc(4, -20, 1.5, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#228b22";
  context.beginPath();
  context.arc(0, -23, 11, Math.PI, Math.PI * 2);
  context.fill();
  context.fillRect(-11, -24, 22, 5);

  if (isJumping) {
    context.strokeStyle = "#fff2b2";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-18, 12);
    context.lineTo(-26, 18);
    context.moveTo(18, 12);
    context.lineTo(26, 18);
    context.stroke();
  }

  context.restore();
}

function drawRopeIndicator() {
  if (!player.ropeAttached || !player.anchor) {
    return;
  }

  const playerCenterX = player.position.x + player.width / 2;
  const playerCenterY = player.position.y + player.height / 2;
  const distance = Math.hypot(
    player.anchor.x - playerCenterX,
    player.anchor.y - playerCenterY
  );
  const tension = Math.min(1, distance / PHYSICS.ropeLength);

  context.strokeStyle = "#8b5a2b";
  context.lineWidth = 2 + tension * 3;
  context.shadowColor = tension > 0.85 ? "#ffd447" : "#8b5a2b";
  context.shadowBlur = 6 + tension * 10;
  context.beginPath();
  context.moveTo(
    playerCenterX,
    playerCenterY
  );
  context.lineTo(player.anchor.x, player.anchor.y);
  context.stroke();
  context.shadowBlur = 0;

  if (player.ropeFeedback > 0) {
    context.strokeStyle = `rgba(255, 212, 71, ${player.ropeFeedback * 2})`;
    context.lineWidth = 6;
    context.beginPath();
    context.moveTo(playerCenterX, playerCenterY);
    context.lineTo(player.anchor.x, player.anchor.y);
    context.stroke();
  }
}

function drawAnchor(anchor, index) {
  const isActive = player.anchor === anchor;
  const playerCenterX = player.position.x + player.width / 2;
  const playerCenterY = player.position.y + player.height / 2;
  const inRange =
    Math.hypot(anchor.x - playerCenterX, anchor.y - playerCenterY) <=
    PHYSICS.ropeLength;
  const pulse = 1 + Math.sin(gameState.elapsedTime * 4 + index) * 0.08;

  context.save();
  context.translate(anchor.x, anchor.y);
  context.scale(pulse, pulse);

  if (isActive || inRange) {
    context.fillStyle = isActive
      ? "rgba(255, 212, 71, 0.38)"
      : "rgba(255, 242, 178, 0.22)";
    context.beginPath();
    context.arc(0, 0, isActive ? 24 : 18, 0, Math.PI * 2);
    context.fill();
  }

  context.fillStyle = isActive ? "#ffd447" : "#8b5a2b";
  context.strokeStyle = isActive ? "#145a32" : "#f8fafc";
  context.lineWidth = isActive ? 4 : 2;
  context.shadowColor = isActive ? "#ffd447" : "#fff2b2";
  context.shadowBlur = isActive ? 18 : inRange ? 10 : 0;
  context.beginPath();
  context.arc(0, 0, isActive ? 11 : 8, 0, Math.PI * 2);
  context.fill();
  context.stroke();

  context.fillStyle = "#145a32";
  context.beginPath();
  context.arc(0, 0, 3.5, 0, Math.PI * 2);
  context.fill();

  context.strokeStyle = "rgba(248, 250, 252, 0.8)";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(-14, 0);
  context.lineTo(-22, 0);
  context.moveTo(14, 0);
  context.lineTo(22, 0);
  context.stroke();
  context.restore();
}

function drawAnchors(level) {
  getLevelAnchors().forEach(drawAnchor);
}

function drawBlockers() {
  for (const blocker of getLevelBlockers()) {
    context.save();
    context.globalAlpha = player.invulnerableTime > 0 ? 0.55 : 1;
    context.fillStyle = "#b91c1c";
    context.shadowColor = "#fecaca";
    context.shadowBlur = 12;
    context.fillRect(blocker.x, blocker.y, blocker.width, blocker.height);
    context.fillStyle = "#fecaca";
    context.fillRect(blocker.x + 6, blocker.y + 6, blocker.width - 12, 6);
    context.restore();
  }
}

function drawPlayer() {
  const pose = getPlayerPose();
  drawRopeIndicator();
  drawPlayerBody(pose);
}

function drawGap(gap) {
  context.fillStyle = "#3a2f25";
  context.fillRect(gap.start, gap.floor, gap.end - gap.start, WORLD.height - gap.floor);

  context.strokeStyle = "rgba(139, 90, 43, 0.75)";
  context.lineWidth = 3;
  context.setLineDash([8, 8]);
  context.beginPath();
  context.moveTo(gap.start, gap.floor);
  context.lineTo(gap.end, gap.floor);
  context.stroke();
  context.setLineDash([]);
}

function drawPlatform(platform) {
  context.fillStyle = "#145a32";
  context.fillRect(platform.x, platform.y, platform.width, platform.height);

  context.fillStyle = "#228b22";
  context.fillRect(platform.x, platform.y, platform.width, 8);

  context.fillStyle = "#5cb85c";
  context.fillRect(platform.x + 4, platform.y + 4, platform.width - 8, 4);

  context.strokeStyle = "#8b5a2b";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(platform.x + 12, platform.y + platform.height);
  context.lineTo(platform.x + 12, WORLD.height);
  context.moveTo(platform.x + platform.width - 12, platform.y + platform.height);
  context.lineTo(platform.x + platform.width - 12, WORLD.height);
  context.stroke();
}

function drawPlatforms(level) {
  for (const gap of level.gaps) {
    drawGap(gap);
  }
  for (const platform of level.platforms) {
    drawPlatform(platform);
  }

  context.fillStyle = "#ffd447";
  context.fillRect(
    level.finish.x,
    level.finish.y,
    level.finish.width,
    level.finish.height
  );

  if (level.training) {
    context.fillStyle = "rgba(248, 250, 252, 0.9)";
    context.font = "700 18px system-ui";
    context.textAlign = "center";
    context.fillText(
      level.instructions,
      WORLD.width / 2,
      115
    );
  }
}

function drawSky() {
  const sky = context.createLinearGradient(0, 0, 0, WORLD.height);
  sky.addColorStop(0, "#4fc3f7");
  sky.addColorStop(0.55, "#87ceeb");
  sky.addColorStop(1, "#d8f3dc");
  context.fillStyle = sky;
  context.fillRect(0, 0, WORLD.width, WORLD.height);

  const glow = context.createRadialGradient(760, 90, 10, 760, 90, 150);
  glow.addColorStop(0, "rgba(255, 247, 178, 0.95)");
  glow.addColorStop(0.35, "rgba(255, 231, 122, 0.35)");
  glow.addColorStop(1, "rgba(255, 231, 122, 0)");
  context.fillStyle = glow;
  context.fillRect(600, 0, 320, 250);
}

function drawTutorialHint() {
  if (gameState.status !== GAME_STATES.PLAYING || !LEVELS[gameState.level - 1].training) {
    return;
  }

  const nearest = findNearestAnchor();
  let hint = "Move with A/D or arrow keys.";

  if (nearest) {
    hint = "Press E or Space near a glowing anchor to attach.";
  }
  if (player.ropeAttached) {
    hint = "Build momentum, then press E or Space to release.";
  }

  context.save();
  context.fillStyle = "rgba(16, 42, 67, 0.78)";
  context.fillRect(210, 135, 540, 42);
  context.fillStyle = "#fff2b2";
  context.font = "700 16px system-ui";
  context.textAlign = "center";
  context.fillText(hint, WORLD.width / 2, 162);
  context.restore();
}

function drawCloud(x, y, scale, alpha = 1) {
  context.save();
  context.translate(x, y);
  context.scale(scale, scale);
  context.globalAlpha = alpha;
  context.fillStyle = "#ffffff";
  context.beginPath();
  context.arc(0, 18, 26, 0, Math.PI * 2);
  context.arc(34, 8, 36, 0, Math.PI * 2);
  context.arc(78, 20, 28, 0, Math.PI * 2);
  context.rect(0, 18, 78, 28);
  context.fill();
  context.restore();
}

function drawMountainLayer(offset, color, baseY, peakHeight) {
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(0, baseY);
  for (let x = -240; x <= WORLD.width + 240; x += 240) {
    const shiftedX = x - (offset % 240);
    context.lineTo(shiftedX + 120, baseY - peakHeight);
    context.lineTo(shiftedX + 240, baseY);
  }
  context.lineTo(WORLD.width, WORLD.height);
  context.lineTo(0, WORLD.height);
  context.closePath();
  context.fill();
}

function drawTree(x, groundY, scale) {
  context.save();
  context.translate(x, groundY);
  context.scale(scale, scale);
  context.fillStyle = "#6f4427";
  context.fillRect(-8, -85, 16, 85);

  context.fillStyle = "#2f855a";
  context.beginPath();
  context.arc(0, -104, 34, 0, Math.PI * 2);
  context.arc(-24, -82, 28, 0, Math.PI * 2);
  context.arc(24, -82, 28, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function drawAtmosphere(time) {
  context.save();
  context.fillStyle = `rgba(255, 255, 255, ${0.06 + Math.sin(time * 0.7) * 0.02})`;
  context.fillRect(0, 0, WORLD.width, WORLD.height);

  const haze = context.createLinearGradient(0, 310, 0, WORLD.height);
  haze.addColorStop(0, "rgba(255, 255, 255, 0)");
  haze.addColorStop(1, "rgba(214, 255, 231, 0.28)");
  context.fillStyle = haze;
  context.fillRect(0, 310, WORLD.width, 230);
  context.restore();
}

function drawBackground(time) {
  drawSky();

  const cloudOffset = (time * 12) % (WORLD.width + 160);
  drawCloud(WORLD.width - cloudOffset + 80, 70, 1.15, 0.72);
  drawCloud(WORLD.width - cloudOffset * 0.55 + 220, 145, 0.72, 0.58);
  drawCloud(WORLD.width - cloudOffset * 0.35 - 60, 45, 0.48, 0.46);

  drawMountainLayer(time * 5, "#78a88b", 390, 135);
  drawMountainLayer(time * 10, "#4f8062", 440, 95);

  drawTree(90 - (time * 2) % 80, 470, 0.8);
  drawTree(250 - (time * 2) % 80, 470, 1.15);
  drawTree(690 - (time * 2) % 80, 470, 0.9);
  drawTree(885 - (time * 2) % 80, 470, 1.25);
  drawAtmosphere(time);
}

function render() {
  context.clearRect(0, 0, WORLD.width, WORLD.height);
  drawBackground(gameState.elapsedTime);
  drawPlatforms(LEVELS[gameState.level - 1]);
  drawAnchors(LEVELS[gameState.level - 1]);
  drawBlockers();
  drawPlayer();
  drawSwingTrail();
  drawEffects();
  drawTutorialHint();

  context.fillStyle = "#145a32";
  context.font = "700 24px system-ui";
  context.textAlign = "center";
  context.fillText("Rope Swing", WORLD.width / 2, 80);
}

function gameLoop(timestamp) {
  if (gameState.lastTimestamp === null) {
    gameState.lastTimestamp = timestamp;
  }

  gameState.deltaTime = Math.min(
    (timestamp - gameState.lastTimestamp) / 1000,
    0.05
  );
  gameState.lastTimestamp = timestamp;

  update(gameState.deltaTime);
  render();
  updateHud();
  requestAnimationFrame(gameLoop);
}

function startGame() {
  startOrResumeGame();
}

loadLevel(0);
startButton.addEventListener("click", startGame);
restartButton.addEventListener("click", restartGame);
canvas.tabIndex = 0;
showReadyState();

window.addEventListener("keydown", (event) => {
  if (
    (event.code === "Enter" || event.code === "Space") &&
    !startScreen.hidden &&
    event.target !== startButton &&
    !event.repeat
  ) {
    event.preventDefault();
    startOrResumeGame();
    return;
  }

  if (event.code === "Escape" && gameState.status === GAME_STATES.PLAYING) {
    event.preventDefault();
    showPausedState();
    return;
  }

  if (
    ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyA", "KeyD", "KeyW", "Space"].includes(
      event.code
    )
  ) {
    event.preventDefault();
  }

  pressedKeys.add(event.code);

  if (event.code === "KeyR" && !event.repeat) {
    restartGame();
    return;
  }

  if (event.code === "Escape" && player.ropeAttached) {
    toggleRope();
  }

  if (
    event.code === "Space" &&
    player.grounded &&
    !event.repeat
  ) {
    player.velocity.y = -PHYSICS.jumpStrength;
    player.grounded = false;
  }

  if (
    event.code === "Space" &&
    player.ropeAttached &&
    !event.repeat
  ) {
    toggleRope();
  }

  if (
    event.code === "KeyE" &&
    !event.repeat
  ) {
    toggleRope();
  }

  if (
    (event.code === "Space" || event.code === "KeyW" || event.code === "ArrowUp") &&
    player.grounded &&
    !event.repeat
  ) {
    player.velocity.y = -PHYSICS.jumpStrength;
    player.grounded = false;
    spawnParticles(
      player.position.x + player.width / 2,
      player.position.y + player.height,
      ["#f8fafc", "#c68642"],
      8,
      65
    );
  }
});

window.addEventListener("keyup", (event) => {
  pressedKeys.delete(event.code);
});

canvas.addEventListener("pointerdown", (event) => {
  if (gameState.status !== GAME_STATES.PLAYING) {
    return;
  }

  attachRopeFromPointer(canvasPoint(event));
});

requestAnimationFrame(gameLoop);
