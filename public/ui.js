// 1. ПЕРЕМЕННЫЕ
const profileTrigger = document.getElementById("profile-trigger");
const btnLogin = document.getElementById("btn-login");

// 2. СЛУШАТЕЛИ СОБЫТИЙ (Кнопки и загрузка)
document.addEventListener("DOMContentLoaded", () => {
  const savedName = localStorage.getItem("snake_username");
  if (savedName) {
    userStats.username = savedName;
    userStats.rating = parseInt(localStorage.getItem(`rating_${savedName}`)) || 0;
    updateUI();
  }
  showScreen("main-menu");
});

if (profileTrigger) {
  profileTrigger.addEventListener("click", () => showScreen("auth-screen"));
}

if (btnLogin) {
  btnLogin.onclick = () => {
    const nameInput = document.getElementById("auth-username");
    const name = nameInput ? nameInput.value.trim() : ""; 

    if (name) {
      localStorage.setItem("snake_username", name);
      userStats.username = name;
      userStats.rating = parseInt(localStorage.getItem(`rating_${name}`)) || 0;
      updateUI();
      showScreen("main-menu");
    } else {
      alert("Please enter a nickname!");
    }
  };
}

document.querySelectorAll(".btn-back").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (
      btn.closest("#single-menu") ||
      btn.closest("#multi-menu") ||
      btn.closest("#auth-screen")
    ) {
      showScreen("main-menu");
    } else if (
      btn.closest("#lobby-settings") ||
      btn.closest("#search-screen")
    ) {
      socket.emit("cancel_search");
      showScreen("multi-menu");
    }
  });
});

// 3. ФУНКЦИИ
function showScreen(screenId) {
  const screens = document.querySelectorAll(".screen");
  const target = document.getElementById(screenId);
  if (!target) return;
  screens.forEach((s) => s.classList.remove("active"));
  target.classList.add("active");
}

function updateUI() {
  const uName = document.getElementById("user-name");
  const uRating = document.getElementById("user-rating");
  const uAvatar = document.getElementById("user-avatar");

  if (uName) uName.innerText = userStats.username;
  if (uRating) uRating.innerText = `Rating: ${userStats.rating}`;
  if (uAvatar)
    uAvatar.src = `https://api.dicebear.com/7.x/avataaars/svg?seed=${userStats.username}`;
}