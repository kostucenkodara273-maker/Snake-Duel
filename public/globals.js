// Подключение к серверу
const socket = io();

// Глобальные состояния игры
let isObstaclesMode = false;
let isOnlineMode = false;

// Данные профиля
let userStats = { username: "Guest", rating: 0 };