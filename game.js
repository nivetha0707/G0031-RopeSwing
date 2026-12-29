const canvas = document.getElementById("game");
const context = canvas.getContext("2d");

function render() {
  context.fillStyle = "#0f172a";
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.fillStyle = "#38bdf8";
  context.fillRect(40, 470, 880, 30);

  context.fillStyle = "#facc15";
  context.beginPath();
  context.arc(480, 260, 18, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#e2e8f0";
  context.font = "24px system-ui";
  context.textAlign = "center";
  context.fillText("Rope Swing", canvas.width / 2, 80);
}

render();
