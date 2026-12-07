const API = "http://localhost:8000";
let users = [];
let games = [];
let selectedUserId = null;
let activeGenre = "all";

const GENRE_STYLES = {
  shooter: "linear-gradient(135deg, #472015 0%, #a34021 55%, #1b2838 100%)",
  rpg: "linear-gradient(135deg, #2d194d 0%, #6832a8 55%, #16202d 100%)",
  strategy: "linear-gradient(135deg, #133e38 0%, #227d69 55%, #16202d 100%)",
  indie: "linear-gradient(135deg, #1b3b66 0%, #2d73ff 55%, #16202d 100%)"
};

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getCoverGradient(genre) {
  return GENRE_STYLES[genre] || "linear-gradient(135deg, #2a475e 0%, #171a21 100%)";
}

function showToast(title, subtitle, isError = false) {
  const container = document.getElementById("toastContainer");
  const toast = document.createElement("div");
  toast.className = `steam-toast ${isError ? "error" : ""}`;
  toast.innerHTML = `<strong>${escapeHtml(title)}</strong><span>${escapeHtml(subtitle)}</span>`;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3200);
}

function getUserLibraryItems(user) {
  if (!user) return [];
  if (Array.isArray(user.library)) {
    return user.library.filter(item => item && item.game);
  }
  if (Array.isArray(user.games)) {
    return user.games.map(g => ({
      id: null,
      status: "backlog",
      rating: null,
      hours_played: 0,
      game: g
    }));
  }
  return [];
}

function switchTab(tab) {
  document.getElementById("tab-library").classList.toggle("active", tab === "library");
  document.getElementById("tab-store").classList.toggle("active", tab === "store");
  document.getElementById("view-library").style.display = tab === "library" ? "flex" : "none";
  document.getElementById("view-store").style.display = tab === "store" ? "flex" : "none";
}

function openModal(id) {
  document.getElementById(id).classList.add("open");
}

function closeModal(id) {
  document.getElementById(id).classList.remove("open");
}

function closeModalOnBg(e, id) {
  if (e.target.id === id) closeModal(id);
}

function selectUser(id) {
  selectedUserId = id;
  renderAll();
}

function setGenreFilter(genre, btn) {
  activeGenre = genre;
  document.querySelectorAll(".filter-chip").forEach(el => el.classList.remove("active"));
  btn.classList.add("active");
  renderStore();
}

function syncAssignControls(fillValues = false) {
  const gameId = Number(document.getElementById("assignGameSelect").value);
  const btn = document.getElementById("assignSubmitBtn");
  const title = document.getElementById("assignStripTitle");
  const statusSel = document.getElementById("assignStatusSelect");
  const hoursInp = document.getElementById("assignHoursInput");

  const current = users.find(u => u.id === selectedUserId);
  const existing = getUserLibraryItems(current).find(item => item.game.id === gameId);

  if (existing && existing.id !== null && existing.id !== undefined) {
    title.textContent = "Игра уже в библиотеке:";
    btn.textContent = "Обновить параметры";
    btn.className = "btn btn-blue";
    if (fillValues) {
      statusSel.value = existing.status || "backlog";
      hoursInp.value = Number(existing.hours_played) || 0;
    }
  } else {
    title.textContent = "Выдать игру из каталога:";
    btn.textContent = "+ В библиотеку";
    btn.className = "btn btn-green";
    if (fillValues) {
      statusSel.value = "backlog";
      hoursInp.value = 0;
    }
  }
}

async function loadAll() {
  const dot = document.getElementById("apiDot");
  const statusText = document.getElementById("apiStatusText");
  try {
    const [usersRes, gamesRes] = await Promise.all([
      fetch(`${API}/users`),
      fetch(`${API}/games`)
    ]);
    if (!usersRes.ok || !gamesRes.ok) throw new Error("API error");

    [users, games] = await Promise.all([usersRes.json(), gamesRes.json()]);

    dot.className = "dot online";
    statusText.textContent = "API Online";

    if (users.length && !users.some(u => u.id === selectedUserId)) {
      selectedUserId = users[0].id;
    } else if (!users.length) {
      selectedUserId = null;
    }
    renderAll();
    return true;
  } catch (err) {
    dot.className = "dot offline";
    statusText.textContent = "Сервер недоступен";
    renderAll();
    return false;
  }
}

function renderAll() {
  renderHeaderAccount();
  renderSidebar();
  renderLibrary();
  renderStore();
}

function renderHeaderAccount() {
  const select = document.getElementById("headerUserSelect");
  const avatar = document.getElementById("topAvatar");

  if (!users.length) {
    select.innerHTML = `<option value="">Нет игроков</option>`;
    avatar.textContent = "?";
    return;
  }

  select.innerHTML = users
    .map(u => `<option value="${u.id}" ${u.id === selectedUserId ? "selected" : ""}>${escapeHtml(u.username)}</option>`)
    .join("");

  const current = users.find(u => u.id === selectedUserId) || users[0];
  avatar.textContent = current.username.slice(0, 2).toUpperCase();
}

function renderSidebar() {
  const query = document.getElementById("sidebarSearch").value.toLowerCase().trim();
  document.getElementById("usersCount").textContent = users.length;

  const filteredUsers = users.filter(u => {
    const items = getUserLibraryItems(u);
    const matchUser = u.username.toLowerCase().includes(query);
    const matchGame = items.some(item => item.game.title.toLowerCase().includes(query));
    return matchUser || matchGame;
  });

  const tree = document.getElementById("playerTree");
  if (!filteredUsers.length) {
    tree.innerHTML = `<div style="font-size:12px; color:var(--text-muted); padding:8px;">Ничего не найдено</div>`;
    return;
  }

  tree.innerHTML = filteredUsers.map(u => {
    const items = getUserLibraryItems(u);
    const isSelected = u.id === selectedUserId;
    return `
      <div>
        <div class="player-row ${isSelected ? "selected" : ""}" onclick="selectUser(${u.id}); switchTab('library');">
          <div class="player-row-left">
            <span class="status-bar"></span>
            <span>${escapeHtml(u.username)}</span>
          </div>
          <div class="player-row-right">
            <span class="count-tag">${items.length}</span>
            <button class="icon-del-btn" title="Удалить игрока" onclick="event.stopPropagation(); deleteUser(${u.id})">✕</button>
          </div>
        </div>
        ${items.length ? `
          <div class="player-subgames">
            ${items.map(item => `
              <div class="subgame-item">
                <span>▸ ${escapeHtml(item.game.title)}</span>
                ${item.hours_played ? `<small style="color:#66c0f4;">${item.hours_played}ч</small>` : ""}
              </div>
            `).join("")}
          </div>
        ` : ""}
      </div>
    `;
  }).join("");
}

function renderLibrary() {
  const profileBox = document.getElementById("profileContainer");
  const grid = document.getElementById("libraryGamesGrid");
  const gameSelect = document.getElementById("assignGameSelect");
  const subtitle = document.getElementById("librarySubtitle");
  const prevSelectedGame = gameSelect.value;

  gameSelect.innerHTML = games.length
    ? games.map(g => `<option value="${g.id}">${escapeHtml(g.title)} (${escapeHtml(g.genre)}, ${g.release_year})</option>`).join("")
    : `<option value="">Каталог игр пуст</option>`;

  if (prevSelectedGame && games.some(g => String(g.id) === prevSelectedGame)) {
    gameSelect.value = prevSelectedGame;
  }
  syncAssignControls(false);

  const current = users.find(u => u.id === selectedUserId);
  if (!current) {
    profileBox.innerHTML = `
      <div class="empty-state">
        <h3 style="color:#fff; margin-bottom:8px;">Нет выбранного игрока</h3>
        <p style="margin-bottom:14px;">Создайте первого игрока, чтобы открыть его библиотеку Steam.</p>
        <button class="btn btn-green" onclick="openModal('userModal')">+ Создать игрока</button>
      </div>
    `;
    grid.innerHTML = "";
    subtitle.textContent = "";
    return;
  }

  const items = getUserLibraryItems(current);
  const totalHours = items.reduce((sum, item) => sum + (Number(item.hours_played) || 0), 0);
  const ratedItems = items.filter(item => item.rating !== null && item.rating !== undefined);
  const avgRating = ratedItems.length
    ? (ratedItems.reduce((sum, item) => sum + Number(item.rating), 0) / ratedItems.length).toFixed(1)
    : "—";

  subtitle.textContent = `Аккаунт: ${current.username} (ID: #${current.id})`;

  profileBox.innerHTML = `
    <div class="profile-banner">
      <div class="profile-info">
        <div class="big-avatar">${escapeHtml(current.username.slice(0, 2).toUpperCase())}</div>
        <div>
          <div class="profile-name">${escapeHtml(current.username)}</div>
          <div class="profile-status">● В сети • GameVault Client</div>
        </div>
      </div>
      <div class="profile-right">
        <div class="profile-stats">
          <div class="stat-box">
            <span>Игр в библиотеке</span>
            <strong>${items.length}</strong>
          </div>
          <div class="stat-box">
            <span>Всего часов</span>
            <strong>${totalHours}</strong>
          </div>
          <div class="stat-box">
            <span>Средняя оценка</span>
            <strong style="color:#f5c518;">${avgRating}</strong>
          </div>
          <div class="stat-box">
            <span>Уровень</span>
            <strong>${10 + items.length * 2 + Math.floor(totalHours / 10)}</strong>
          </div>
        </div>
        <button class="btn btn-danger" onclick="deleteUser(${current.id})">Удалить игрока</button>
      </div>
    </div>
  `;

  if (!items.length) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        У игрока <strong>${escapeHtml(current.username)}</strong> пока нет игр. Выберите игру выше и нажмите «+ В библиотеку».
      </div>
    `;
    return;
  }

  grid.innerHTML = items.map(item => {
    const g = item.game;
    const canEdit = item.id !== null && item.id !== undefined;
    const ratingOptions = [`<option value="" ${item.rating == null ? "selected" : ""}>—</option>`]
      .concat(Array.from({ length: 10 }, (_, i) => {
        const val = i + 1;
        return `<option value="${val}" ${Number(item.rating) === val ? "selected" : ""}>★ ${val}/10</option>`;
      }))
      .join("");

    return `
      <div class="game-cover-card">
        <div class="cover-art" style="background: ${getCoverGradient(g.genre)};">
          <div class="cover-top-bar">
            <span class="cover-genre-pill">${escapeHtml(g.genre)}</span>
            ${canEdit
              ? `<button class="cover-delete-btn" title="Удалить из библиотеки" onclick="removeLibraryItem(${item.id})">✕</button>`
              : ""
            }
          </div>
          <div class="cover-bottom-info">
            <div class="cover-title">${escapeHtml(g.title)}</div>
            <div class="cover-year">Релиз: ${g.release_year}</div>
          </div>
        </div>

        <div class="tracker-panel">
          <div class="tracker-row">
            <span class="tracker-label">Статус</span>
            <select id="status-${item.id}" class="mini-select status-${escapeHtml(item.status)}" ${canEdit ? "" : "disabled"}>
              <option value="backlog" ${item.status === "backlog" ? "selected" : ""}>Backlog</option>
              <option value="playing" ${item.status === "playing" ? "selected" : ""}>Playing</option>
              <option value="completed" ${item.status === "completed" ? "selected" : ""}>Completed</option>
              <option value="dropped" ${item.status === "dropped" ? "selected" : ""}>Dropped</option>
            </select>
          </div>

          <div class="tracker-row">
            <span class="tracker-label">Наиграно</span>
            <div class="hours-wrap">
              <input id="hours-${item.id}" class="mini-input" type="number" min="0" value="${Number(item.hours_played) || 0}"
                ${canEdit ? `onkeydown="if(event.key==='Enter') saveCardItem(${item.id})"` : "disabled"} />
              <span>ч.</span>
            </div>
          </div>

          <div class="tracker-row">
            <span class="tracker-label">Оценка</span>
            <select id="rating-${item.id}" class="mini-select rating-select" ${canEdit ? "" : "disabled"}>
              ${ratingOptions}
            </select>
          </div>

          ${canEdit
            ? `<button class="btn btn-blue card-save-btn" onclick="saveCardItem(${item.id})">Сохранить</button>`
            : ""
          }
        </div>
      </div>
    `;
  }).join("");
}

function renderStore() {
  const list = document.getElementById("storeGamesList");
  document.getElementById("gamesCount").textContent = games.length;

  const filtered = activeGenre === "all"
    ? games
    : games.filter(g => g.genre === activeGenre);

  if (!filtered.length) {
    list.innerHTML = `<div class="empty-state">В этой категории пока нет игр. Добавьте игру в каталог.</div>`;
    return;
  }

  const current = users.find(u => u.id === selectedUserId);
  const ownedIds = new Set(getUserLibraryItems(current).map(item => item.game.id));

  list.innerHTML = filtered.map(g => {
    const isOwned = ownedIds.has(g.id);
    return `
      <div class="store-row">
        <div class="store-row-left">
          <div class="store-capsule" style="background:${getCoverGradient(g.genre)};">
            ${escapeHtml(g.title)}
          </div>
          <div class="store-meta">
            <h3>${escapeHtml(g.title)}</h3>
            <div class="store-tags">
              <span class="tag-pill">${escapeHtml(g.genre)}</span>
              <span style="font-size:12px; color:var(--text-muted);">Дата выхода: ${g.release_year}</span>
            </div>
          </div>
        </div>
        <div class="store-actions">
          ${isOwned
            ? `<span class="tag-pill" style="background:rgba(117,176,34,0.2); color:#8ed629; padding:6px 12px;">✓ В библиотеке</span>`
            : `<button class="btn btn-green" onclick="assignGameDirect(${g.id})">+ В библиотеку</button>`
          }
          <button class="btn btn-danger" title="Удалить игру из каталога" onclick="deleteGame(${g.id})">Удалить</button>
        </div>
      </div>
    `;
  }).join("");
}

async function createUser(e) {
  e.preventDefault();
  const username = document.getElementById("usernameInput").value.trim();
  if (!username) return;

  const res = await fetch(`${API}/users`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username })
  });
  if (res.ok) {
    const created = await res.json();
    selectedUserId = created.id;
    closeModal("userModal");
    e.target.reset();
    showToast("Аккаунт создан", `Добро пожаловать, ${username}`);
    loadAll();
  }
}

async function deleteUser(userId) {
  const target = users.find(u => u.id === userId);
  const res = await fetch(`${API}/users/${userId}`, {
    method: "DELETE"
  });
  if (res.ok) {
    if (selectedUserId === userId) selectedUserId = null;
    showToast("Игрок удалён", target ? target.username : `ID #${userId}`);
    loadAll();
  } else {
    showToast("Ошибка удаления игрока", `Сервер вернул статус ${res.status}`, true);
  }
}

async function createGame(e) {
  e.preventDefault();
  const title = document.getElementById("titleInput").value.trim();
  const genre = document.getElementById("genreInput").value;
  const release_year = Number(document.getElementById("yearInput").value);

  const res = await fetch(`${API}/games`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, genre, release_year })
  });
  if (res.ok) {
    closeModal("gameModal");
    e.target.reset();
    showToast("Каталог обновлён", `Игра «${title}» добавлена`);
    loadAll();
  }
}

async function deleteGame(gameId) {
  const target = games.find(g => g.id === gameId);
  const res = await fetch(`${API}/games/${gameId}`, {
    method: "DELETE"
  });
  if (res.ok) {
    showToast("Игра удалена", target ? target.title : `ID #${gameId}`);
    loadAll();
  } else {
    showToast("Ошибка удаления игры", `Сервер вернул статус ${res.status}`, true);
  }
}

async function assignSelectedGame() {
  const gameId = Number(document.getElementById("assignGameSelect").value);
  const status = document.getElementById("assignStatusSelect").value;
  const hours_played = Number(document.getElementById("assignHoursInput").value) || 0;
  if (!gameId) return;

  const current = users.find(u => u.id === selectedUserId);
  const existing = getUserLibraryItems(current).find(item => item.game.id === gameId);

  if (existing && existing.id !== null && existing.id !== undefined) {
    await updateLibraryItem(existing.id, { status, hours_played });
    return;
  }
  await assignGameDirect(gameId, status, hours_played);
}

async function assignGameDirect(gameId, status = "backlog", hours_played = 0) {
  if (!selectedUserId) {
    showToast("Выберите игрока", "Сначала создайте или выберите аккаунт", true);
    return;
  }
  const res = await fetch(`${API}/user-games`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      user_id: selectedUserId,
      game_id: gameId,
      status,
      hours_played
    })
  });
  if (res.ok) {
    const game = games.find(g => g.id === gameId);
    showToast("Добавлено в библиотеку", game ? game.title : "Игра выдана игроку");
    loadAll();
  } else {
    const errData = await res.json().catch(() => ({}));
    showToast("Не удалось добавить", errData.detail || `Ошибка ${res.status}`, true);
  }
}

async function saveCardItem(userGameId) {
  const statusEl = document.getElementById(`status-${userGameId}`);
  const hoursEl = document.getElementById(`hours-${userGameId}`);
  const ratingEl = document.getElementById(`rating-${userGameId}`);
  if (!statusEl || !hoursEl || !ratingEl) return;

  const patchData = {
    status: statusEl.value,
    hours_played: Number(hoursEl.value) || 0,
    rating: ratingEl.value ? Number(ratingEl.value) : null
  };
  await updateLibraryItem(userGameId, patchData);
}

async function updateLibraryItem(userGameId, patchData) {
  try {
    const res = await fetch(`${API}/user-games/${userGameId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patchData)
    });
    if (res.ok) {
      showToast("Прогресс сохранён", "Карточка игры обновлена");
      loadAll();
    } else {
      const errData = await res.json().catch(() => ({}));
      showToast("Ошибка сохранения", errData.detail || `Сервер вернул статус ${res.status}`, true);
    }
  } catch (err) {
    showToast("Ошибка сети / CORS", err.message, true);
  }
}

async function removeLibraryItem(userGameId) {
  const res = await fetch(`${API}/user-games/${userGameId}`, {
    method: "DELETE"
  });
  if (res.ok) {
    showToast("Удалено из библиотеки", `Запись #${userGameId}`);
    loadAll();
  } else {
    showToast("Ошибка удаления", `Сервер вернул статус ${res.status}`, true);
  }
}

const refreshButton = document.getElementById("refreshGames");
refreshButton.addEventListener("click", async () => {
  refreshButton.disabled = true;
  refreshButton.textContent = "Обновление…";
  try {
    if (await loadAll()) {
      showToast("Список игр обновлён", "Каталог и библиотека загружены.");
    } else {
      showToast("Не удалось обновить игры", "Проверьте подключение к серверу.", true);
    }
  } finally {
    refreshButton.textContent = "Обновить игры";
    refreshButton.disabled = false;
  }
});

loadAll();
