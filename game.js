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
  context.fillRect(40, 470, 880, 30);

  context.fillStyle = "#ffd447";
  context.beginPath();
  context.arc(480, 260, 18, 0, Math.PI * 2);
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
  startScreen.hidden = true;
  canvas.focus();
}

startButton.addEventListener("click", startGame);
canvas.tabIndex = 0;
requestAnimationFrame(gameLoop);
