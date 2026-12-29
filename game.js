const canvas = document.getElementById("game");
const context = canvas.getContext("2d");
const startScreen = document.getElementById("start-screen");
const startButton = document.getElementById("start-button");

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
};

const PHYSICS = Object.freeze({
  gravity: 1350,
  jumpStrength: 520,
  ropeLength: 180,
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
    name: "First Swing",
    spawn: Object.freeze({ x: 90, y: 420 }),
    finish: Object.freeze({ x: 860, y: 410, width: 70, height: 60 }),
    platforms: Object.freeze([
      Object.freeze({ x: 40, y: 470, width: 240, height: 30 }),
      Object.freeze({ x: 360, y: 410, width: 170, height: 30 }),
      Object.freeze({ x: 610, y: 450, width: 120, height: 30 }),
      Object.freeze({ x: 860, y: 470, width: 70, height: 30 }),
    ]),
    anchors: Object.freeze([
      Object.freeze({ x: 300, y: 220 }),
      Object.freeze({ x: 530, y: 210 }),
      Object.freeze({ x: 730, y: 250 }),
    ]),
  }),
  Object.freeze({
    name: "The Longer Swing",
    spawn: Object.freeze({ x: 70, y: 420 }),
    finish: Object.freeze({ x: 875, y: 370, width: 55, height: 100 }),
    platforms: Object.freeze([
      Object.freeze({ x: 30, y: 470, width: 180, height: 30 }),
      Object.freeze({ x: 290, y: 430, width: 110, height: 30 }),
      Object.freeze({ x: 480, y: 390, width: 140, height: 30 }),
      Object.freeze({ x: 700, y: 430, width: 100, height: 30 }),
      Object.freeze({ x: 875, y: 470, width: 55, height: 30 }),
    ]),
    anchors: Object.freeze([
      Object.freeze({ x: 210, y: 190 }),
      Object.freeze({ x: 400, y: 175 }),
      Object.freeze({ x: 620, y: 205 }),
      Object.freeze({ x: 800, y: 180 }),
    ]),
  }),
]);

const player = {
  width: 32,
  height: 42,
  position: { x: 0, y: 0 },
  velocity: { x: 0, y: 0 },
  grounded: false,
};

function loadLevel(levelIndex) {
  const level = LEVELS[levelIndex];
  player.position.x = level.spawn.x;
  player.position.y = level.spawn.y;
  player.velocity.x = 0;
  player.velocity.y = 0;
  player.grounded = false;
  gameState.level = levelIndex + 1;
}

function update(deltaTime) {
  if (gameState.status !== "running") {
    return;
  }

  gameState.elapsedTime += deltaTime;
}

function render() {
  context.clearRect(0, 0, WORLD.width, WORLD.height);
  context.fillStyle = "#87ceeb";
  context.fillRect(0, 0, WORLD.width, WORLD.height);

  context.fillStyle = "#228b22";
  for (const platform of LEVELS[gameState.level - 1].platforms) {
    context.fillRect(
      platform.x,
      platform.y,
      platform.width,
      platform.height
    );
  }

  context.fillStyle = "#ffd447";
  context.beginPath();
  context.arc(
    player.position.x + player.width / 2,
    player.position.y + player.height / 2,
    18,
    0,
    Math.PI * 2
  );
  context.fill();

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
  requestAnimationFrame(gameLoop);
}

function startGame() {
  gameState.status = "running";
  gameState.lastTimestamp = null;
  loadLevel(gameState.level - 1);
  startScreen.hidden = true;
  canvas.focus();
}

loadLevel(0);
startButton.addEventListener("click", startGame);
canvas.tabIndex = 0;
requestAnimationFrame(gameLoop);
