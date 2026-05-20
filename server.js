const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, "public")));

let waitingPlayers = {
  classic: [],
  obstacles: [],
  any: [],
};

let playerRooms = {};

// Генератор препятствий на сервере
function generateObstaclesOnServer() {
  const obstacles = [];
  const fieldSize = 17; // Должно совпадать с клиентом
  const numHedges = 5;

  for (let n = 0; n < numHedges; n++) {
    let length = Math.floor(Math.random() * 3) + 2;
    let isVertical = Math.random() < 0.5;
    let startX = Math.floor(Math.random() * (fieldSize - 2)) + 1;
    let startY = Math.floor(Math.random() * (fieldSize - 2)) + 1;

    for (let i = 0; i < length; i++) {
      let x = isVertical ? startX : startX + i;
      let y = isVertical ? startY + i : startY;
      // Координаты в пикселях (box = 32)
      obstacles.push({ x: x * 32, y: y * 32 });
    }
  }
  return obstacles;
}

io.on("connection", (socket) => {
  console.log("Подключился игрок:", socket.id);

  socket.on("find_opponent", (data) => {
    // Теперь мы четко принимаем то, что прислал клиент ("classic", "obstacles" или "any")
    const requestedMode = data && data.mode ? data.mode : "classic";
    const username = data && data.username ? data.username : "Guest";

    console.log(`Игрок ${username} (${socket.id}) ищет игру: ${requestedMode}`);

    // Функция, чтобы точно удалить игрока из всех очередей, если он там застрял
    const removeFromQueues = (id) => {
      waitingPlayers.classic = waitingPlayers.classic.filter(
        (p) => p.socket.id !== id,
      );
      waitingPlayers.obstacles = waitingPlayers.obstacles.filter(
        (p) => p.socket.id !== id,
      );
      waitingPlayers.any = waitingPlayers.any.filter((p) => p.socket.id !== id);
    };
    removeFromQueues(socket.id);

    const player = { socket, username };
    let matchedPlayer = null;
    let finalMode = null;

    // ЛОГИКА МАТЧМЕЙКИНГА (Те самые "Два типа людей")
    if (requestedMode === "classic") {
      if (waitingPlayers.classic.length > 0) {
        matchedPlayer = waitingPlayers.classic.shift();
        finalMode = "classic";
      } else if (waitingPlayers.any.length > 0) {
        matchedPlayer = waitingPlayers.any.shift(); // Забираем "пофигиста"
        finalMode = "classic";
      }
    } else if (requestedMode === "obstacles") {
      if (waitingPlayers.obstacles.length > 0) {
        matchedPlayer = waitingPlayers.obstacles.shift();
        finalMode = "obstacles";
      } else if (waitingPlayers.any.length > 0) {
        matchedPlayer = waitingPlayers.any.shift(); // Забираем "пофигиста"
        finalMode = "obstacles";
      }
    } else if (requestedMode === "any") {
      if (waitingPlayers.classic.length > 0) {
        matchedPlayer = waitingPlayers.classic.shift();
        finalMode = "classic";
      } else if (waitingPlayers.obstacles.length > 0) {
        matchedPlayer = waitingPlayers.obstacles.shift();
        finalMode = "obstacles";
      } else if (waitingPlayers.any.length > 0) {
        matchedPlayer = waitingPlayers.any.shift();
        finalMode = "classic"; // Два "пофигиста" встретились — даем им классику
      }
    }

    // Если пара нашлась — создаем комнату
    if (matchedPlayer) {
      const p1 = matchedPlayer;
      const p2 = player;
      const room = `room_${finalMode}_${p1.socket.id}_${p2.socket.id}`;

      p1.socket.join(room);
      p2.socket.join(room);

      playerRooms[p1.socket.id] = room;
      playerRooms[p2.socket.id] = room;

    //   io.to(room).emit("match_found", {
    //     room,
    //     mode: finalMode,
    //   });

      const obstacles =
        finalMode === "obstacles" ? generateObstaclesOnServer() : [];

      io.to(room).emit("match_found", {
        room,
        mode: finalMode,
        obstacles: obstacles, // Отправляем список препятствий клиентам
      });

      console.log(`Создан матч ${room} (режим: ${finalMode})`);
    } else {
      // Если никого нет, просто встаем в свою очередь
      waitingPlayers[requestedMode].push(player);
      console.log(`Игрок ${socket.id} добавлен в очередь: ${requestedMode}`);
    }
  });

  socket.on("game_data", (data) => {
    const room = playerRooms[socket.id];

    // Ваши логи для отладки
    console.log(`Получены координаты от ${socket.id}`);
    console.log(`Пытаюсь отправить в комнату: ${room}`);

    if (room) {
      socket.to(room).emit("opponent_data", data);
    }
  });

  socket.on("player_finished", (data) => {
    const room = playerRooms[socket.id];

    console.log(
      `Игрок ${socket.id} завершил игру. Отправляю статус в комнату: ${room}`,
    );

    if (room) {
      socket.to(room).emit("opponent_finished", data);
    }
  });

  socket.on("cancel_search", () => {
    waitingPlayers.classic = waitingPlayers.classic.filter(
      (p) => p.socket.id !== socket.id,
    );

    waitingPlayers.obstacles = waitingPlayers.obstacles.filter(
      (p) => p.socket.id !== socket.id,
    );

    waitingPlayers.any = waitingPlayers.any.filter(
      (p) => p.socket.id !== socket.id,
    );

    console.log(`Игрок ${socket.id} отменил поиск`);
  });

  socket.on("disconnect", () => {
    waitingPlayers.classic = waitingPlayers.classic.filter(
      (p) => p.socket.id !== socket.id,
    );

    waitingPlayers.obstacles = waitingPlayers.obstacles.filter(
      (p) => p.socket.id !== socket.id,
    );

    waitingPlayers.any = waitingPlayers.any.filter(
      (p) => p.socket.id !== socket.id,
    );

    const room = playerRooms[socket.id];

    if (room) {
      socket.to(room).emit("opponent_disconnected");

      delete playerRooms[socket.id];
    }

    console.log("Игрок отключился:", socket.id);
  });

  // Добавь это в server.js рядом с другими socket.on
  socket.on("leave_game", () => {
    const room = playerRooms[socket.id];
    if (room) {
      // Уведомляем соперника, что этот игрок вышел
      socket.to(room).emit("opponent_disconnected");
      // Удаляем информацию о комнате
      delete playerRooms[socket.id];
      socket.leave(room);
      console.log(`Игрок ${socket.id} покинул комнату ${room}`);
    }
  });
});

// Хостинг передаст свой порт через process.env.PORT
const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});

// node server.js
// cd gameBrain
