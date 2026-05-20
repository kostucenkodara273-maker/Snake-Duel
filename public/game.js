// 1. ПЕРЕМЕННЫЕ ЭЛЕМЕНТОВ
const gameOverModal = document.getElementById("game-over-modal");
const finalScoreElement = document.getElementById("final-score");
const modalTitle = document.getElementById("modal-title");
const canvas = document.getElementById("game");
const ctx = canvas ? canvas.getContext("2d") : null;
const scoreElement = document.getElementById("scoreValue");
const levelValueElement = document.getElementById("levelValue");

const btnSingle = document.getElementById("btn-single");
const btnClassic = document.getElementById("btn-classic");
const btnObstacles = document.getElementById("btn-obstacles");
const btnRestart = document.getElementById("btn-restart");
const btnToMenu = document.getElementById("btn-to-menu");

// 2. ИГРОВЫЕ ПЕРЕМЕННЫЕ
let box = 32;
let score = 0;
let currentLevel = 1;
let obstacles = [];
let snake = [];
let food = { x: 0, y: 0 };
let dir;
let lastProcessedDir;
let isGameOver = false;
let gameInterval;
const levelThresholds = [1, 3, 6, 10, 15];

// 3. СЛУШАТЕЛИ СОБЫТИЙ (КЛИКИ И КЛАВИАТУРА)
if (btnSingle) btnSingle.addEventListener("click", () => showScreen("single-menu"));

if (btnClassic) {
  btnClassic.addEventListener("click", () => {
    isObstaclesMode = false;
    isOnlineMode = false;
    showScreen("game-screen");
    startGame();
  });
}

if (btnObstacles) {
  btnObstacles.addEventListener("click", () => {
    isObstaclesMode = true;
    isOnlineMode = false;
    showScreen("game-screen");
    startGame();
  });
}

if (btnRestart) {
  btnRestart.addEventListener("click", () => {
    if (gameOverModal) gameOverModal.classList.add("hidden");
    startGame();
  });
}

if (btnToMenu) {
  btnToMenu.addEventListener("click", () => {
    if (isOnlineMode) {
      socket.emit("leave_game");
      isOnlineMode = false;
    }
    if (gameOverModal) gameOverModal.classList.add("hidden");
    if (ctx && canvas) {
      ctx.fillStyle = "#aad751";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    showScreen("main-menu");
  });
}

document.addEventListener("keydown", (event) => {
  const code = event.keyCode;
  if ((code === 36 || code === 65 || code === 37) && lastProcessedDir !== "right") {
    dir = "left";
  } else if ((code === 33 || code === 87 || code === 38) && lastProcessedDir !== "down") {
    dir = "up";
  } else if ((code === 35 || code === 68 || code === 39) && lastProcessedDir !== "left") {
    dir = "right";
  } else if ((code === 34 || code === 83 || code === 40) && lastProcessedDir !== "up") {
    dir = "down";
  }
});

// 4. ИГРОВЫЕ ФУНКЦИИ
function saveScore(points) {
  if (userStats.username === "Guest") return;
  userStats.rating = parseInt(userStats.rating) + points;
  localStorage.setItem(`rating_${userStats.username}`, userStats.rating);
  updateUI();
}

function createObstacles() {
  obstacles = [];
  if (!isObstaclesMode) return;

  const numHedges = 5;
  const safetyBuffer = 3;
  // fieldSize здесь берется глобально (т.к. мы задали его в network.js, но для надежности можно использовать 17)
  const fSize = 17; 

  for (let n = 0; n < numHedges; n++) {
    let length = Math.floor(Math.random() * 3) + 2;
    let isVertical = Math.random() < 0.5;
    let startX = Math.floor(Math.random() * (fSize - 2)) + 1;
    let startY = Math.floor(Math.random() * (fSize - 2)) + 1;

    for (let i = 0; i < length; i++) {
      let x = isVertical ? startX : startX + i;
      let y = isVertical ? startY + i : startY;

      let posX = x * box;
      let posY = y * box;

      let isOnSnake = snake.some((part) => part.x === posX && part.y === posY);
      let headDistX = snake[0] ? Math.abs(snake[0].x - posX) / box : 10;
      let headDistY = snake[0] ? Math.abs(snake[0].y - posY) / box : 10;
      let isTooClose = headDistX < safetyBuffer && headDistY < safetyBuffer;

      if (!isOnSnake && !isTooClose) {
        if (!obstacles.some((obs) => obs.x === posX && obs.y === posY)) {
          obstacles.push({ x: posX, y: posY });
        }
      }
    }
  }
}

function generateFood() {
  let newFood;
  let isOnObstacleOrSnake;
  const fSize = 17;
  do {
    isOnObstacleOrSnake = false;
    newFood = {
      x: Math.floor(Math.random() * fSize) * box,
      y: Math.floor(Math.random() * fSize) * box,
    };
    for (let obs of obstacles) {
      if (newFood.x === obs.x && newFood.y === obs.y) isOnObstacleOrSnake = true;
    }
    for (let part of snake) {
      if (newFood.x === part.x && newFood.y === part.y) isOnObstacleOrSnake = true;
    }
  } while (isOnObstacleOrSnake);
  return newFood;
}

function drawBoard() {
  if (!ctx) return;
  const fSize = 17;
  for (let row = 0; row < fSize; row++) {
    for (let col = 0; col < fSize; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? "#aad751" : "#a2d149";
      ctx.fillRect(col * box, row * box, box, box);
    }
  }
}

function drawObjects() {
  if (!ctx) return;
  obstacles.forEach((obs) => {
    ctx.fillStyle = "#145a32";
    ctx.fillRect(obs.x, obs.y, box, box);
    let cx = obs.x + box / 2;
    let cy = obs.y + box / 2;
    ctx.fillStyle = "#1e8449";
    ctx.beginPath();
    ctx.arc(cx - 6, cy - 6, 8, 0, Math.PI * 2);
    ctx.arc(cx + 6, cy - 6, 8, 0, Math.PI * 2);
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();
  });

  const cx = food.x + box / 2;
  const cy = food.y + box / 2;

  ctx.fillStyle = "#e74c3c";
  ctx.beginPath();
  ctx.arc(cx, cy + 2, box * 0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#8b4513";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 6);
  ctx.lineTo(cx, cy - 12);
  ctx.stroke();

  ctx.fillStyle = "#2ecc71";
  ctx.beginPath();
  ctx.ellipse(cx + 6, cy - 10, 4, 8, Math.PI / 4, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < snake.length; i++) {
    ctx.beginPath();
    ctx.strokeStyle = "#3498db";
    ctx.lineWidth = box * 0.8; 
    ctx.lineCap = "round"; 
    ctx.lineJoin = "round"; 

    ctx.moveTo(snake[0].x + box / 2, snake[0].y + box / 2);
    for (let j = 1; j < snake.length; j++) {
      ctx.lineTo(snake[j].x + box / 2, snake[j].y + box / 2);
    }
    ctx.stroke();

    const head = snake[0];
    ctx.fillStyle = "#2980b9";
    ctx.beginPath();
    ctx.roundRect(head.x + 2, head.y + 2, box - 4, box - 4, 8);
    ctx.fill();

    ctx.fillStyle = "white";
    ctx.beginPath();
    ctx.arc(head.x + box * 0.25, head.y + box * 0.25, box * 0.15, 0, Math.PI * 2);
    ctx.arc(head.x + box * 0.75, head.y + box * 0.25, box * 0.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "black";
    ctx.beginPath();
    ctx.arc(head.x + box * 0.25, head.y + box * 0.25, box * 0.08, 0, Math.PI * 2);
    ctx.arc(head.x + box * 0.75, head.y + box * 0.25, box * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }
}

function hitSelf(head, arr) {
  for (let i = 0; i < arr.length - 1; i++) {
    if (head.x == arr[i].x && head.y == arr[i].y) return true;
  }
  return false;
}

function drawGame() {
  if (!canvas) return;
  let snakeX = snake[0] ? snake[0].x : 8 * box;
  let snakeY = snake[0] ? snake[0].y : 8 * box;
  lastProcessedDir = dir;

  if (dir == "left") snakeX -= box;
  if (dir == "right") snakeX += box;
  if (dir == "up") snakeY -= box;
  if (dir == "down") snakeY += box;

  let newHead = { x: snakeX, y: snakeY };

  if (dir) {
    handleSingleLogic(newHead);
  }

  if (isGameOver) return;
  drawBoard();
  drawObjects();

  if (isOnlineMode) {
    socket.emit("game_data", {
      snake: snake,
      food: food,
      score: score,
      level: currentLevel,
    });
  }
}

function handleSingleLogic(newHead) {
  if (!canvas) return;
  const hitObstacle = obstacles.some((obs) => obs.x === newHead.x && obs.y === newHead.y);

  if (
    newHead.x < 0 ||
    newHead.x >= canvas.width ||
    newHead.y < 0 ||
    newHead.y >= canvas.height ||
    hitSelf(newHead, snake) ||
    hitObstacle
  ) {
    finishGame("Game over");
    return;
  }

  if (newHead.x == food.x && newHead.y == food.y) {
    score++;
    if (scoreElement) scoreElement.innerText = score;

    snake.unshift(newHead);

    if (isOnlineMode) {
      if (score >= 15) {
        food = { x: -100, y: -100 };
        drawBoard();
        drawObjects();
        finishGame("VICTORY!", "#aad751");
        return;
      }
      currentLevel = 1;
      for (let i = 0; i < levelThresholds.length; i++) {
        if (score > levelThresholds[i]) currentLevel = i + 2;
      }
      if (currentLevel > 5) currentLevel = 5;
      const lvlVal = document.getElementById("levelValue");
      if (lvlVal) lvlVal.innerText = currentLevel;
    }

    food = generateFood();
  } else {
    snake.pop();
    snake.unshift(newHead);
  }
}

function startGame() {
  const oppHud = document.getElementById("opponent-hud");
  if (oppHud) {
    if (isOnlineMode) {
      oppHud.classList.remove("hidden");
      const oppId = document.getElementById("opp-id");
      if (oppId) oppId.innerText = "ID: " + Math.floor(Math.random() * 9000 + 1000);
    } else {
      oppHud.classList.add("hidden");
    }
  }

  if (modalTitle) {
    modalTitle.innerText = "Game over";
    modalTitle.style.color = "white";
  }

  score = 0;
  currentLevel = 1;
  if (scoreElement) scoreElement.innerText = score;
  if (levelValueElement) {
    levelValueElement.innerText = currentLevel;
    const levelBox = levelValueElement.parentElement;
    if (levelBox) levelBox.style.display = isOnlineMode ? "block" : "none";
  }

  isGameOver = false;
  snake = [{ x: 8 * box, y: 8 * box }];
  dir = undefined;
  lastProcessedDir = undefined;

  if (isOnlineMode) {
    obstacles = serverObstacles; 
  } else {
    createObstacles(); 
  }

  food = generateFood();

  if (gameInterval) clearInterval(gameInterval);
  gameInterval = setInterval(drawGame, 180);
}

function finishGame(text, color = "white", canRestart = true) {
  isGameOver = true;
  clearInterval(gameInterval); 

  if (isOnlineMode) {
    socket.emit("player_finished", { text, score, level: currentLevel });
  }

  const mTitle = document.getElementById("modal-title");
  if (mTitle) {
    mTitle.innerText = text;
    mTitle.style.color = color;
  }

  const fScore = document.getElementById("final-score");
  if (fScore) fScore.innerText = score;

  const levelInfo = document.getElementById("modal-level-info");
  if (levelInfo) {
    levelInfo.style.display = isOnlineMode ? "block" : "none";
    const fLevel = document.getElementById("final-level");
    if (fLevel) fLevel.innerText = currentLevel;
  }

  const btnRest = document.getElementById("btn-restart");
  if (btnRest) {
    btnRest.style.display = isOnlineMode
      ? "none"
      : canRestart
      ? "inline-block"
      : "none";
  }

  const gameOverMod = document.getElementById("game-over-modal");
  if (gameOverMod) {
    gameOverMod.classList.remove("hidden");
  }

  saveScore(score);
}







//------------------------------------------------------------------------------------------------------------------------
// document.addEventListener("DOMContentLoaded", () => {
//     const savedName = localStorage.getItem("snake_username");
//     if (savedName) {
//         userStats.username = savedName;
//         userStats.rating = parseInt(localStorage.getItem(`rating_${savedName}`)) || 0;
//         updateUI();
//     }
//     showScreen("main-menu");
// });

// const socket = io();
// let isObstaclesMode = false;
// let isOnlineMode = false;

// const gameOverModal = document.getElementById("game-over-modal");
// const finalScoreElement = document.getElementById("final-score");
// const modalTitle = document.getElementById("modal-title");
// const canvas = document.getElementById("game");
// const ctx = canvas ? canvas.getContext("2d") : null;
// const scoreElement = document.getElementById("scoreValue");
// const levelValueElement = document.getElementById("levelValue");

// function showScreen(screenId) {
//   const screens = document.querySelectorAll(".screen");
//   const target = document.getElementById(screenId);
//   if (!target) return;
//   screens.forEach((s) => s.classList.remove("active"));
//   target.classList.add("active");
// }

// document.addEventListener("DOMContentLoaded", () => {
//   showScreen("main-menu");
// });

// const profileTrigger = document.getElementById("profile-trigger");
// if (profileTrigger) {
//   profileTrigger.addEventListener("click", () => showScreen("auth-screen"));
// }

// let userStats = { username: "Guest", rating: 0 };

// const btnLogin = document.getElementById("btn-login");
// if (btnLogin) {
//   btnLogin.onclick = () => {
//     const nameInput = document.getElementById("auth-username");
//     const name = nameInput ? nameInput.value.trim() : ""; // trim() уберет лишние пробелы

//     if (name) {
//       localStorage.setItem("snake_username", name);
//       userStats.username = name;
      
//       // Рейтинг берем из локального хранилища
//       userStats.rating = parseInt(localStorage.getItem(`rating_${name}`)) || 0;
      
//       updateUI();
//       showScreen("main-menu");
//     } else {
//       alert("Please enter a nickname!");
//     }
//   };
// }

// function updateUI() {
//   const uName = document.getElementById("user-name");
//   const uRating = document.getElementById("user-rating");
//   const uAvatar = document.getElementById("user-avatar");

//   if (uName) uName.innerText = userStats.username;
//   if (uRating) uRating.innerText = `Rating: ${userStats.rating}`;
//   if (uAvatar)
//     uAvatar.src = `https://api.dicebear.com/7.x/avataaars/svg?seed=${userStats.username}`;
// }

// function saveScore(points) {
//   if (userStats.username === "Guest") return;
//   userStats.rating = parseInt(userStats.rating) + points;
//   localStorage.setItem(`rating_${userStats.username}`, userStats.rating);
//   updateUI();

// //   socket.emit("update_rating", {
// //     username: userStats.username,
// //     rating: userStats.rating,
// //   });
// }

// document.querySelectorAll(".btn-back").forEach((btn) => {
//   btn.addEventListener("click", () => {
//     if (
//       btn.closest("#single-menu") ||
//       btn.closest("#multi-menu") ||
//       btn.closest("#auth-screen")
//     ) {
//       showScreen("main-menu");
//     } else if (
//       btn.closest("#lobby-settings") ||
//       btn.closest("#search-screen")
//     ) {
//       socket.emit("cancel_search");
//       showScreen("multi-menu");
//     }
//   });
// });

// const btnSingle = document.getElementById("btn-single");
// if (btnSingle)
//   btnSingle.addEventListener("click", () => showScreen("single-menu"));

// const btnClassic = document.getElementById("btn-classic");
// if (btnClassic) {
//   btnClassic.addEventListener("click", () => {
//     isObstaclesMode = false;
//     isOnlineMode = false;
//     showScreen("game-screen");
//     startGame();
//   });
// }

// const btnObstacles = document.getElementById("btn-obstacles");
// if (btnObstacles) {
//   btnObstacles.addEventListener("click", () => {
//     isObstaclesMode = true;
//     isOnlineMode = false;
//     showScreen("game-screen");
//     startGame();
//   });
// }

// const btnMulti = document.getElementById("btn-multi");
// if (btnMulti)
//   btnMulti.addEventListener("click", () => showScreen("multi-menu"));

// const btnCreateRoom = document.getElementById("btn-create-room");
// if (btnCreateRoom)
//   btnCreateRoom.addEventListener("click", () => showScreen("lobby-settings"));

// const btnMultiClassic = document.getElementById("btn-multi-classic");
// if (btnMultiClassic) {
//   btnMultiClassic.addEventListener("click", () => {
//     isOnlineMode = true;
//     startMatchmaking("classic"); // Человек 1-го типа (Принципиальный)
//   });
// }

// const btnMultiObstacles = document.getElementById("btn-multi-obstacles");
// if (btnMultiObstacles) {
//   btnMultiObstacles.addEventListener("click", () => {
//     isOnlineMode = true;
//     startMatchmaking("obstacles"); // Человек 1-го типа (Принципиальный)
//   });
// }

// const findOpponentBtn = document.getElementById("btn-find-opponent");
// if (findOpponentBtn) {
//   findOpponentBtn.addEventListener("click", () => {
//     isOnlineMode = true;
//     startMatchmaking("any"); // Человек 2-го типа (Пофигист)
//   });
// }

// function startMatchmaking(searchMode) {
//   showScreen("search-screen");
//   const status = document.getElementById("search-status");
//   const title = document.getElementById("search-title");
//   const uName = document.getElementById("user-name");

//   if (title) title.innerText = "Searching...";
//   if (status) {
//     if (searchMode === "obstacles") {
//       status.innerText = "Looking for a game (Barriers)...";
//     } else if (searchMode === "classic") {
//       status.innerText = "Looking for a game (Classic)...";
//     } else {
//       status.innerText = "Looking for ANY game...";
//     }
//   }

//   // Отправляем на сервер информацию, что именно мы ищем
//   socket.emit("find_opponent", {
//     mode: searchMode,
//     username: uName ? uName.innerText : "Guest",
//   });
// }

// const oppCanvas = document.getElementById("opponent-view");
// const oppCtx = oppCanvas ? oppCanvas.getContext("2d") : null;
// const fieldSize = 17;
// const BASE_BOX = 32;

// function drawOpponentView(data) {
//   if (!oppCtx || !oppCanvas) return;

//   const miniBox = oppCanvas.width / fieldSize;

//   // фон
//   oppCtx.fillStyle = "#aad751";
//   oppCtx.fillRect(0, 0, oppCanvas.width, oppCanvas.height);

//   // клетки поля
//   for (let row = 0; row < fieldSize; row++) {
//     for (let col = 0; col < fieldSize; col++) {
//       oppCtx.fillStyle = (row + col) % 2 === 0 ? "#aad751" : "#a2d149";
//       oppCtx.fillRect(col * miniBox, row * miniBox, miniBox, miniBox);
//     }
//   }

//   if (serverObstacles && serverObstacles.length > 0) {
//     oppCtx.fillStyle = "#145a32"; // Темно-зеленый цвет для препятствий
//     serverObstacles.forEach((obs) => {
//       oppCtx.fillRect(
//         (obs.x / BASE_BOX) * miniBox,
//         (obs.y / BASE_BOX) * miniBox,
//         miniBox,
//         miniBox,
//       );
//     });
//   }

//   // еда
//   if (data.food) {
//     oppCtx.fillStyle = "#e74c3c";
//     oppCtx.fillRect(
//       (data.food.x / BASE_BOX) * miniBox,
//       (data.food.y / BASE_BOX) * miniBox,
//       miniBox,
//       miniBox,
//     );
//   }

//   // змейка
//   if (data.snake) {
//     data.snake.forEach((part, index) => {
//       oppCtx.fillStyle = index === 0 ? "#4582ec" : "#5a91f0";
//       oppCtx.fillRect(
//         (part.x / BASE_BOX) * miniBox,
//         (part.y / BASE_BOX) * miniBox,
//         miniBox,
//         miniBox,
//       );
//     });
//   }
// }

// let box = 32;
// let score = 0;
// let currentLevel = 1;
// let obstacles = [];
// let serverObstacles = [];
// let snake = [];
// let food = { x: 0, y: 0 };
// let dir;
// let lastProcessedDir;
// let isGameOver = false;
// let gameInterval;

// function createObstacles() {
//   obstacles = [];
//   if (!isObstaclesMode) return;

//   const numHedges = 5;
//   const safetyBuffer = 3;

//   for (let n = 0; n < numHedges; n++) {
//     let length = Math.floor(Math.random() * 3) + 2;
//     let isVertical = Math.random() < 0.5;

//     let startX = Math.floor(Math.random() * (fieldSize - 2)) + 1;
//     let startY = Math.floor(Math.random() * (fieldSize - 2)) + 1;

//     for (let i = 0; i < length; i++) {
//       let x = isVertical ? startX : startX + i;
//       let y = isVertical ? startY + i : startY;

//       let posX = x * box;
//       let posY = y * box;

//       let isOnSnake = snake.some((part) => part.x === posX && part.y === posY);

//       let headDistX = snake[0] ? Math.abs(snake[0].x - posX) / box : 10;
//       let headDistY = snake[0] ? Math.abs(snake[0].y - posY) / box : 10;
//       let isTooClose = headDistX < safetyBuffer && headDistY < safetyBuffer;

//       if (!isOnSnake && !isTooClose) {
//         if (!obstacles.some((obs) => obs.x === posX && obs.y === posY)) {
//           obstacles.push({ x: posX, y: posY });
//         }
//       }
//     }
//   }
// }

// function generateFood() {
//   let newFood;
//   let isOnObstacleOrSnake;
//   do {
//     isOnObstacleOrSnake = false;
//     newFood = {
//       x: Math.floor(Math.random() * fieldSize) * box,
//       y: Math.floor(Math.random() * fieldSize) * box,
//     };
//     for (let obs of obstacles) {
//       if (newFood.x === obs.x && newFood.y === obs.y)
//         isOnObstacleOrSnake = true;
//     }
//     for (let part of snake) {
//       if (newFood.x === part.x && newFood.y === part.y)
//         isOnObstacleOrSnake = true;
//     }
//   } while (isOnObstacleOrSnake);
//   return newFood;
// }

// document.addEventListener("keydown", (event) => {
//   const code = event.keyCode;

//   // ВЛЕВО: Home(36), A(65), ArrowLeft(37)
//   if (
//     (code === 36 || code === 65 || code === 37) &&
//     lastProcessedDir !== "right"
//   ) {
//     dir = "left";
//   }
//   // ВВЕРХ: PageUp(33), W(87), ArrowUp(38)
//   else if (
//     (code === 33 || code === 87 || code === 38) &&
//     lastProcessedDir !== "down"
//   ) {
//     dir = "up";
//   }
//   // ВПРАВО: End(35), D(68), ArrowRight(39)
//   else if (
//     (code === 35 || code === 68 || code === 39) &&
//     lastProcessedDir !== "left"
//   ) {
//     dir = "right";
//   }
//   // ВНИЗ: PageDown(34), S(83), ArrowDown(40)
//   else if (
//     (code === 34 || code === 83 || code === 40) &&
//     lastProcessedDir !== "up"
//   ) {
//     dir = "down";
//   }
// });

// function drawBoard() {
//   if (!ctx) return;
//   for (let row = 0; row < fieldSize; row++) {
//     for (let col = 0; col < fieldSize; col++) {
//       ctx.fillStyle = (row + col) % 2 === 0 ? "#aad751" : "#a2d149";
//       ctx.fillRect(col * box, row * box, box, box);
//     }
//   }
// }

// function drawObjects() {
//   if (!ctx) return;
//   obstacles.forEach((obs) => {
//     ctx.fillStyle = "#145a32";
//     ctx.fillRect(obs.x, obs.y, box, box);
//     let cx = obs.x + box / 2;
//     let cy = obs.y + box / 2;
//     ctx.fillStyle = "#1e8449";
//     ctx.beginPath();
//     ctx.arc(cx - 6, cy - 6, 8, 0, Math.PI * 2);
//     ctx.arc(cx + 6, cy - 6, 8, 0, Math.PI * 2);
//     ctx.arc(cx, cy, 10, 0, Math.PI * 2);
//     ctx.fill();
//   });

//   // Координаты центра яблока
//   const cx = food.x + box / 2;
//   const cy = food.y + box / 2;

//   // 1. Рисуем тело яблока
//   ctx.fillStyle = "#e74c3c";
//   ctx.beginPath();
//   ctx.arc(cx, cy + 2, box * 0.35, 0, Math.PI * 2);
//   ctx.fill();

//   // 2. Рисуем плодоножку
//   ctx.strokeStyle = "#8b4513";
//   ctx.lineWidth = 2;
//   ctx.beginPath();
//   ctx.moveTo(cx, cy - 6);
//   ctx.lineTo(cx, cy - 12);
//   ctx.stroke();

//   // 3. Рисуем листик
//   ctx.fillStyle = "#2ecc71";
//   ctx.beginPath();
//   ctx.ellipse(cx + 6, cy - 10, 4, 8, Math.PI / 4, 0, Math.PI * 2);
//   ctx.fill();

//   for (let i = 0; i < snake.length; i++) {
//     // 1. РИСУЕМ ТЕЛО КАК СПЛОШНУЮ ЛИНИЮ
//     ctx.beginPath();
//     ctx.strokeStyle = "#3498db";
//     ctx.lineWidth = box * 0.8; // Делаем линию достаточно толстой, чтобы заполнить пространство
//     ctx.lineCap = "round"; // Скругленные концы
//     ctx.lineJoin = "round"; // Скругленные углы на поворотах

//     // Начинаем с головы
//     ctx.moveTo(snake[0].x + box / 2, snake[0].y + box / 2);
//     // Ведем линию через все сегменты тела
//     for (let i = 1; i < snake.length; i++) {
//       ctx.lineTo(snake[i].x + box / 2, snake[i].y + box / 2);
//     }
//     ctx.stroke();

//     // 2. РИСУЕМ ГОЛОВУ (отдельно поверх линии)
//     const head = snake[0];
//     ctx.fillStyle = "#2980b9";
//     ctx.beginPath();
//     // Рисуем голову как скругленный квадрат, чтобы она была чуть крупнее тела
//     ctx.roundRect(head.x + 2, head.y + 2, box - 4, box - 4, 8);
//     ctx.fill();

//     // 3. ГЛАЗА НА ГОЛОВЕ
//     ctx.fillStyle = "white";
//     ctx.beginPath();
//     ctx.arc(
//       head.x + box * 0.25,
//       head.y + box * 0.25,
//       box * 0.15,
//       0,
//       Math.PI * 2,
//     );
//     ctx.arc(
//       head.x + box * 0.75,
//       head.y + box * 0.25,
//       box * 0.15,
//       0,
//       Math.PI * 2,
//     );
//     ctx.fill();

//     ctx.fillStyle = "black";
//     ctx.beginPath();
//     ctx.arc(
//       head.x + box * 0.25,
//       head.y + box * 0.25,
//       box * 0.08,
//       0,
//       Math.PI * 2,
//     );
//     ctx.arc(
//       head.x + box * 0.75,
//       head.y + box * 0.25,
//       box * 0.08,
//       0,
//       Math.PI * 2,
//     );
//     ctx.fill();
//   }
// }

// function drawGame() {
//   if (!canvas) return;
//   let snakeX = snake[0] ? snake[0].x : 8 * box;
//   let snakeY = snake[0] ? snake[0].y : 8 * box;
//   lastProcessedDir = dir;

//   if (dir == "left") snakeX -= box;
//   if (dir == "right") snakeX += box;
//   if (dir == "up") snakeY -= box;
//   if (dir == "down") snakeY += box;

//   let newHead = { x: snakeX, y: snakeY };

//   if (dir) {
//     // Используем одну и ту же логику движения для обоих режимов
//     handleSingleLogic(newHead);
//   }

//   if (isGameOver) return;
//   drawBoard();
//   drawObjects();

//   if (isOnlineMode) {
//     socket.emit("game_data", {
//       snake: snake,
//       food: food,
//       score: score,
//       level: currentLevel,
//     });
//   }
//   if (isOnlineMode) {
//     // ДОБАВЬ ЭТОТ ЛОГ:
//     console.log("Отправляю game_data на сервер:", snake[0]);

//     socket.emit("game_data", {
//       snake: snake,
//       food: food,
//       score: score,
//       level: currentLevel,
//     });
//   }
// }

// function hitSelf(head, arr) {
//   for (let i = 0; i < arr.length - 1; i++) {
//     if (head.x == arr[i].x && head.y == arr[i].y) return true;
//   }
//   return false;
// }

// function startGame() {
//   const oppHud = document.getElementById("opponent-hud");
//   if (oppHud) {
//     if (isOnlineMode) {
//       oppHud.classList.remove("hidden");
//       const oppId = document.getElementById("opp-id");
//       if (oppId)
//         oppId.innerText = "ID: " + Math.floor(Math.random() * 9000 + 1000);
//     } else {
//       oppHud.classList.add("hidden");
//     }
//   }

//   if (modalTitle) {
//     modalTitle.innerText = "Game over";
//     modalTitle.style.color = "white";
//   }

//   score = 0;
//   currentLevel = 1;
//   if (scoreElement) scoreElement.innerText = score;
//   if (levelValueElement) {
//     levelValueElement.innerText = currentLevel;
//     const levelBox = levelValueElement.parentElement;
//     if (levelBox) levelBox.style.display = isOnlineMode ? "block" : "none";
//   }

//   isGameOver = false;
//   snake = [{ x: 8 * box, y: 8 * box }];
//   dir = undefined;
//   lastProcessedDir = undefined;

//   if (isOnlineMode) {
//     obstacles = serverObstacles; // Берем те, что прислал сервер
//   } else {
//     createObstacles(); // Генерируем сами, если мы одни
//   }

//   food = generateFood();

//   if (gameInterval) clearInterval(gameInterval);
//   gameInterval = setInterval(drawGame, 180);
// }

// const btnRestart = document.getElementById("btn-restart");
// if (btnRestart) {
//   btnRestart.addEventListener("click", () => {
//     if (gameOverModal) gameOverModal.classList.add("hidden");
//     startGame();
//   });
// }

// const btnToMenu = document.getElementById("btn-to-menu");
// if (btnToMenu) {
//   btnToMenu.addEventListener("click", () => {
//     // 1. Если мы в онлайне, сообщаем серверу, что мы ушли
//     if (isOnlineMode) {
//       socket.emit("leave_game");
//       isOnlineMode = false; // Сбрасываем флаг
//     }

//     if (gameOverModal) gameOverModal.classList.add("hidden");
//     if (ctx && canvas) {
//       ctx.fillStyle = "#aad751";
//       ctx.fillRect(0, 0, canvas.width, canvas.height);
//     }
//     showScreen("main-menu");
//   });
// }

// const levelThresholds = [1, 3, 6, 10, 15];

// function handleSingleLogic(newHead) {
//   if (!canvas) return;

//   const hitObstacle = obstacles.some(
//     (obs) => obs.x === newHead.x && obs.y === newHead.y,
//   );

//   if (
//     newHead.x < 0 ||
//     newHead.x >= canvas.width ||
//     newHead.y < 0 ||
//     newHead.y >= canvas.height ||
//     hitSelf(newHead, snake) ||
//     hitObstacle
//   ) {
//     finishGame("Game over");
//     return;
//   }

//   if (newHead.x == food.x && newHead.y == food.y) {
//     score++;

//     if (scoreElement) {
//       scoreElement.innerText = score;
//     }

//     // 1. ИСПРАВЛЕНИЕ: Сначала всегда передвигаем змейку на клетку с яблоком
//     snake.unshift(newHead);

//     // --- РАЗДЕЛЕНИЕ ЛОГИКИ: ОНЛАЙН И ОДИНОЧНАЯ ---
//     if (isOnlineMode) {
//       // Если играем ПО СЕТИ — проверяем лимит в 15 очков и считаем уровни
//       if (score >= 15) {
//         // Убираем яблоко за пределы экрана, чтобы оно визуально исчезло
//         food = { x: -100, y: -100 };

//         // Принудительно рисуем последний кадр, где змейка уже проглотила яблоко
//         drawBoard();
//         drawObjects();

//         finishGame("VICTORY!", "#aad751");
//         return;
//       }

//       currentLevel = 1;
//       for (let i = 0; i < levelThresholds.length; i++) {
//         if (score > levelThresholds[i]) {
//           currentLevel = i + 2;
//         }
//       }

//       if (currentLevel > 5) currentLevel = 5;

//       const levelValueElement = document.getElementById("levelValue");
//       if (levelValueElement) {
//         levelValueElement.innerText = currentLevel;
//       }
//     }
//     // ----------------------------------------------

//     // 2. ИСПРАВЛЕНИЕ: Генерируем новое яблоко только если игра не закончилась
//     food = generateFood();
//   } else {
//     snake.pop();
//     snake.unshift(newHead);
//   }
// }

// function finishGame(text, color = "white", canRestart = true) {
//   isGameOver = true;
//   clearInterval(gameInterval); // Останавливаем цикл игры

//   // 1. Сначала логика онлайна
//   if (isOnlineMode) {
//     socket.emit("player_finished", { text, score, level: currentLevel });
//   }

//   // 2. Безопасное обновление текста
//   const modalTitle = document.getElementById("modal-title");
//   if (modalTitle) {
//     modalTitle.innerText = text;
//     modalTitle.style.color = color;
//   }

//   const finalScoreElement = document.getElementById("final-score");
//   if (finalScoreElement) finalScoreElement.innerText = score;

//   // 3. Безопасное отображение уровня
//   const levelInfo = document.getElementById("modal-level-info");
//   if (levelInfo) {
//     levelInfo.style.display = isOnlineMode ? "block" : "none";
//     const fLevel = document.getElementById("final-level");
//     if (fLevel) fLevel.innerText = currentLevel;
//   }

//   // 4. Безопасное управление кнопкой
//   const btnRestart = document.getElementById("btn-restart");
//   if (btnRestart) {
//     btnRestart.style.display = isOnlineMode
//       ? "none"
//       : canRestart
//         ? "inline-block"
//         : "none";
//   }

//   // 5. Безопасное открытие модалки
//   const gameOverModal = document.getElementById("game-over-modal");
//   if (gameOverModal) {
//     gameOverModal.classList.remove("hidden");
//   }

//   saveScore(score);
//   console.log("Game finished. Status:", text); // Чтобы видеть в консоли, что сработало
// }

// socket.on("opponent_disconnected", () => {
//   // Вызываем finishGame и передаем false, чтобы кнопка "Play again" НЕ появилась
//   finishGame("Opponent left", "#e74c3c", false);
// });

// socket.on("match_found", (data) => {
//   isObstaclesMode = data.mode === "obstacles";
//   isOnlineMode = true;

//   // Сохраняем препятствия от сервера
//   serverObstacles = data.obstacles || [];

//   console.log("Режим игры:", data.mode, "Препятствия:", serverObstacles);

//   showScreen("game-screen");
//   startGame();
// });

// socket.on("opponent_finished", (data) => {
//   if (isGameOver) return;

//   let text = "YOU WIN!";

//   if (data.text === "VICTORY!") {
//     text = "YOU LOSE!";
//   }

//   finishGame(text, "#aad751");
// });

// socket.on("opponent_data", (data) => {
//   drawOpponentView(data);

//   // Обновляем именно счет и уровень, не трогая ID
//   const oppStats = document.getElementById("opp-stats");
//   if (oppStats) {
//     oppStats.innerText = `Score: ${data.score || 0} | Lvl: ${data.level || 1}`;
//   }
// });
