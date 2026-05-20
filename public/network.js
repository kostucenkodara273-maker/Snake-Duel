// 1. ПЕРЕМЕННЫЕ
const oppCanvas = document.getElementById("opponent-view");
const oppCtx = oppCanvas ? oppCanvas.getContext("2d") : null;
const fieldSize = 17;
const BASE_BOX = 32;

const btnMulti = document.getElementById("btn-multi");
const btnCreateRoom = document.getElementById("btn-create-room");
const btnMultiClassic = document.getElementById("btn-multi-classic");
const btnMultiObstacles = document.getElementById("btn-multi-obstacles");
const findOpponentBtn = document.getElementById("btn-find-opponent");

// 2. СЛУШАТЕЛИ СОБЫТИЙ МЕНЮ МУЛЬТИПЛЕЕРА
if (btnMulti) btnMulti.addEventListener("click", () => showScreen("multi-menu"));
if (btnCreateRoom) btnCreateRoom.addEventListener("click", () => showScreen("lobby-settings"));

if (btnMultiClassic) {
  btnMultiClassic.addEventListener("click", () => {
    isOnlineMode = true;
    startMatchmaking("classic");
  });
}

if (btnMultiObstacles) {
  btnMultiObstacles.addEventListener("click", () => {
    isOnlineMode = true;
    startMatchmaking("obstacles");
  });
}

if (findOpponentBtn) {
  findOpponentBtn.addEventListener("click", () => {
    isOnlineMode = true;
    startMatchmaking("any"); 
  });
}

// 3. СЛУШАТЕЛИ СОБЫТИЙ СЕРВЕРА (SOCKET)
socket.on("opponent_disconnected", () => {
  finishGame("Opponent left", "#e74c3c", false);
});

socket.on("match_found", (data) => {
  isObstaclesMode = data.mode === "obstacles";
  isOnlineMode = true;
  serverObstacles = data.obstacles || [];
  
  showScreen("game-screen");
  startGame();
});

socket.on("opponent_finished", (data) => {
  if (typeof isGameOver !== 'undefined' && isGameOver) return;

  let text = "YOU WIN!";
  if (data.text === "VICTORY!") {
    text = "YOU LOSE!";
  }
  finishGame(text, "#aad751");
});

socket.on("opponent_data", (data) => {
  drawOpponentView(data);
  const oppStats = document.getElementById("opp-stats");
  if (oppStats) {
    oppStats.innerText = `Score: ${data.score || 0} | Lvl: ${data.level || 1}`;
  }
});

// 4. ФУНКЦИИ
function startMatchmaking(searchMode) {
  showScreen("search-screen");
  const status = document.getElementById("search-status");
  const title = document.getElementById("search-title");
  const uName = document.getElementById("user-name");

  if (title) title.innerText = "Searching...";
  if (status) {
    if (searchMode === "obstacles") {
      status.innerText = "Looking for a game (Barriers)...";
    } else if (searchMode === "classic") {
      status.innerText = "Looking for a game (Classic)...";
    } else {
      status.innerText = "Looking for ANY game...";
    }
  }

  socket.emit("find_opponent", {
    mode: searchMode,
    username: uName ? uName.innerText : "Guest",
  });
}

function drawOpponentView(data) {
  if (!oppCtx || !oppCanvas) return;

  const miniBox = oppCanvas.width / fieldSize;

  // фон
  oppCtx.fillStyle = "#aad751";
  oppCtx.fillRect(0, 0, oppCanvas.width, oppCanvas.height);

  // клетки поля
  for (let row = 0; row < fieldSize; row++) {
    for (let col = 0; col < fieldSize; col++) {
      oppCtx.fillStyle = (row + col) % 2 === 0 ? "#aad751" : "#a2d149";
      oppCtx.fillRect(col * miniBox, row * miniBox, miniBox, miniBox);
    }
  }

  if (serverObstacles && serverObstacles.length > 0) {
    oppCtx.fillStyle = "#145a32";
    serverObstacles.forEach((obs) => {
      oppCtx.fillRect(
        (obs.x / BASE_BOX) * miniBox,
        (obs.y / BASE_BOX) * miniBox,
        miniBox,
        miniBox
      );
    });
  }

  // еда
  if (data.food) {
    oppCtx.fillStyle = "#e74c3c";
    oppCtx.fillRect(
      (data.food.x / BASE_BOX) * miniBox,
      (data.food.y / BASE_BOX) * miniBox,
      miniBox,
      miniBox
    );
  }

  // змейка
  if (data.snake) {
    data.snake.forEach((part, index) => {
      oppCtx.fillStyle = index === 0 ? "#4582ec" : "#5a91f0";
      oppCtx.fillRect(
        (part.x / BASE_BOX) * miniBox,
        (part.y / BASE_BOX) * miniBox,
        miniBox,
        miniBox
      );
    });
  }
}

