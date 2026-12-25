const API = "http://localhost:8000";
let users = [];
let games = [];
let recommendedGames = [];
let lastSearchItems = [];
let selectedUserId = null;
let activeGenre = "all";

const GENRE_STYLES = {
  shooter: "linear-gradient(135deg, #451a1a 0%, #991b1b 55%, #0f172a 100%)",
  rpg: "linear-gradient(135deg, #2e1065 0%, #6d28d9 55%, #0f172a 100%)",
  strategy: "linear-gradient(135deg, #064e3b 0%, #059669 55%, #0f172a 100%)",
  indie: "linear-gradient(135deg, #172554 0%, #2563eb 55%, #0f172a 100%)"
};

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getCoverGradient(genre) {
  return GENRE_STYLES[genre] || "linear-gradient(135deg, #1e293b 0%, #0f172a 100%)";
}

function getCoverBackground(game) {
  if (game.cover_url) {
    const safeUrl = encodeURI(game.cover_url).replace(/'/g, "%27");
    return `url('${safeUrl}') center/cover no-repeat, ${getCoverGradient(game.genre)}`;
  }
  return getCoverGradient(game.genre);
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

function goToRawgSearch() {
  switchTab("store");
  document.getElementById("rawgSearchInput").focus();
}

function clearRawgResults() {
  lastSearchItems = [];
  document.getElementById("rawgResultsWrap").style.display = "none";
  document.getElementById("rawgResultsList").innerHTML = "";
  document.getElementById("rawgSearchInput").value = "";
}

const registrationDialog = document.getElementById("registrationDialog");
const registrationForm = document.getElementById("registrationForm");
const registrationError = document.getElementById("registrationError");
const registerButton = registrationForm.querySelector("[type=submit]");

function openRegistration() {
  registrationDialog.showModal();
}

registrationDialog.addEventListener("cancel", event => {
  if (registerButton.disabled) event.preventDefault();
});
registrationDialog.addEventListener("close", () => {
  registrationForm.reset();
  registrationError.textContent = "";
});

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
    statusText.textContent = "Online";

    if (users.length && !users.some(u => u.id === selectedUserId)) {
      selectedUserId = users[0].id;
    } else if (!users.length) {
      selectedUserId = null;
    }
    renderAll();
    return true;
  } catch (err) {
    dot.className = "dot offline";
    statusText.textContent = "Offline";
    renderAll();
    return false;
  }
}

async function loadRecommendations(notify = false) {
  const btn = document.getElementById("refreshRecsBtn");
  const list = document.getElementById("rawgRecommendationsList");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Загрузка…";
  }
  if (!recommendedGames.length && list) {
    list.innerHTML = `<div class="empty-state">Загружаем подборку популярных игр из RAWG…</div>`;
  }

  try {
    const res = await fetch(`${API}/rawg/recommendations`);
    if (!res.ok) throw new Error(`Статус ${res.status}`);
    recommendedGames = await res.json();
    renderRecommendations();
    if (notify) {
      showToast("Подборка обновлена", "Загружены популярные игры RAWG");
    }
  } catch (err) {
    if (list && !recommendedGames.length) {
      list.innerHTML = `<div class="empty-state">Не удалось загрузить рекомендации RAWG. Проверьте RAWG_API_KEY или подключение к сети.</div>`;
    }
    if (notify) {
      showToast("Ошибка загрузки", err.message, true);
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Обновить подборку";
    }
  }
}

function renderAll() {
  renderHeaderAccount();
  renderSidebar();
  renderLibrary();
  renderStore();
  renderRecommendations();
  if (lastSearchItems.length) {
    renderRawgCards(lastSearchItems, document.getElementById("rawgResultsList"));
  }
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
                <span>${escapeHtml(item.game.title)}</span>
                ${item.hours_played ? `<small style="color:var(--deck-cyan);">${item.hours_played}ч</small>` : ""}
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
    : `<option value="">Каталог пуст — выберите игры в Магазине</option>`;

  if (prevSelectedGame && games.some(g => String(g.id) === prevSelectedGame)) {
    gameSelect.value = prevSelectedGame;
  }
  syncAssignControls(false);

  const current = users.find(u => u.id === selectedUserId);
  if (!current) {
    profileBox.innerHTML = `
      <div class="empty-state">
        <h3 style="color:#fff; margin-bottom:8px;">Нет выбранного игрока</h3>
        <p style="margin-bottom:14px;">Создайте первого игрока, чтобы открыть его библиотеку.</p>
        <button class="btn btn-green" onclick="openRegistration()">Зарегистрироваться</button>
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

  const topWithCover = [...items]
    .sort((a, b) => (Number(b.hours_played) || 0) - (Number(a.hours_played) || 0))
    .find(item => item.game && item.game.cover_url);
  const heroBgStyle = topWithCover
    ? `background-image: url('${encodeURI(topWithCover.game.cover_url).replace(/'/g, "%27")}');`
    : "";

  subtitle.textContent = `Аккаунт: ${current.username} • ID #${current.id}`;

  profileBox.innerHTML = `
    <div class="profile-banner">
      ${heroBgStyle ? `<div class="hero-backdrop" style="${heroBgStyle}"></div>` : ""}
      <div class="profile-info">
        <div class="big-avatar">${escapeHtml(current.username.slice(0, 2).toUpperCase())}</div>
        <div>
          <div class="profile-name">${escapeHtml(current.username)}</div>
        </div>
      </div>
      <div class="profile-right">
        <div class="profile-stats">
          <div class="stat-box">
            <span>Игры</span>
            <strong>${items.length}</strong>
          </div>
          <div class="stat-box">
            <span>Часы</span>
            <strong>${totalHours}</strong>
          </div>
          <div class="stat-box">
            <span>Ср. оценка</span>
            <strong style="color:var(--deck-gold);">${avgRating}</strong>
          </div>
          <div class="stat-box">
            <span>Уровень</span>
            <strong>${10 + items.length * 2 + Math.floor(totalHours / 10)}</strong>
          </div>
        </div>
        <button class="btn btn-danger" onclick="deleteUser(${current.id})">Удалить</button>
      </div>
    </div>
  `;

  if (!items.length) {
    grid.innerHTML = `
      <div class="empty-state">
        У игрока <strong>${escapeHtml(current.username)}</strong> пока нет игр. Выберите игру выше или откройте рекомендации в Магазине.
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
        <div class="cover-art">
          <div class="cover-bg-layer" style="background: ${getCoverBackground(g)};"></div>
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
          <div class="field-stack">
            <span class="tracker-label">Статус</span>
            <select id="status-${item.id}" class="mini-select status-${escapeHtml(item.status)}" ${canEdit ? "" : "disabled"}>
              <option value="backlog" ${item.status === "backlog" ? "selected" : ""}>Backlog</option>
              <option value="playing" ${item.status === "playing" ? "selected" : ""}>Playing</option>
              <option value="completed" ${item.status === "completed" ? "selected" : ""}>Completed</option>
              <option value="dropped" ${item.status === "dropped" ? "selected" : ""}>Dropped</option>
            </select>
          </div>

          <div class="tracker-grid-2">
            <div class="field-stack">
              <span class="tracker-label">Часы</span>
              <input id="hours-${item.id}" class="mini-input" type="number" min="0" value="${Number(item.hours_played) || 0}"
                ${canEdit ? `onkeydown="if(event.key==='Enter') saveCardItem(${item.id})"` : "disabled"} />
            </div>

            <div class="field-stack">
              <span class="tracker-label">Оценка</span>
              <select id="rating-${item.id}" class="mini-select rating-select" ${canEdit ? "" : "disabled"}>
                ${ratingOptions}
              </select>
            </div>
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

function renderRawgCards(items, container) {
  if (!container) return;
  container.innerHTML = items.map(item => {
    const inCatalog = games.some(g => g.rawg_id === item.rawg_id);
    const year = item.released ? item.released.slice(0, 4) : "—";
    const mainGenre = Array.isArray(item.genres) && item.genres.length ? item.genres[0] : "Indie";

    return `
      <div class="store-card rawg-highlight">
        <div class="store-card-media">
          <div class="cover-bg-layer" style="background: ${getCoverBackground(item)};"></div>
          <div class="store-card-badges">
            <span class="cover-genre-pill">${escapeHtml(mainGenre)}</span>
            ${item.rating ? `<span class="rating-badge">★ ${item.rating}</span>` : ""}
          </div>
          ${item.cover_url ? "" : `<div class="store-card-fallback-title">${escapeHtml(item.title)}</div>`}
        </div>
        <div class="store-card-body">
          <div>
            <div class="store-card-title">${escapeHtml(item.title)}</div>
            <div class="store-card-sub">Релиз: ${escapeHtml(year)}</div>
          </div>
          <div class="store-card-actions">
            ${inCatalog
              ? `<span class="owned-pill">✓ Уже в каталоге</span>`
              : `<button class="btn btn-green btn-primary-full" onclick="importRawgGame(${item.rawg_id}, this)">+ В каталог</button>`
            }
          </div>
        </div>
      </div>
    `;
  }).join("");
}

function renderRecommendations() {
  const list = document.getElementById("rawgRecommendationsList");
  if (!list || !recommendedGames.length) return;
  renderRawgCards(recommendedGames, list);
}

function renderStore() {
  const list = document.getElementById("storeGamesList");
  document.getElementById("gamesCount").textContent = games.length;

  const filtered = activeGenre === "all"
    ? games
    : games.filter(g => g.genre === activeGenre);

  if (!filtered.length) {
    list.innerHTML = `<div class="empty-state">В каталоге пока нет добавленных игр. Нажмите «+ В каталог» на любой карточке выше.</div>`;
    return;
  }

  const current = users.find(u => u.id === selectedUserId);
  const ownedIds = new Set(getUserLibraryItems(current).map(item => item.game.id));

  list.innerHTML = filtered.map(g => {
    const isOwned = ownedIds.has(g.id);
    return `
      <div class="store-card">
        <div class="store-card-media">
          <div class="cover-bg-layer" style="background: ${getCoverBackground(g)};"></div>
          <div class="store-card-badges">
            <span class="cover-genre-pill">${escapeHtml(g.genre)}</span>
          </div>
          ${g.cover_url ? "" : `<div class="store-card-fallback-title">${escapeHtml(g.title)}</div>`}
        </div>
        <div class="store-card-body">
          <div>
            <div class="store-card-title">${escapeHtml(g.title)}</div>
            <div class="store-card-sub">Год выхода: ${g.release_year}</div>
          </div>
          <div class="store-card-actions">
            ${isOwned
              ? `<span class="owned-pill">✓ В библиотеке</span>`
              : `<button class="btn btn-green btn-primary-full" onclick="assignGameDirect(${g.id})">+ В библиотеку</button>`
            }
            <button class="btn btn-danger btn-icon" title="Удалить игру из каталога" onclick="deleteGame(${g.id})">✕</button>
          </div>
        </div>
      </div>
    `;
  }).join("");
}

registrationForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (registerButton.disabled) return;

  const payload = Object.fromEntries(new FormData(registrationForm));
  const cancelButton = registrationForm.querySelector("[type=button]");
  registerButton.disabled = cancelButton.disabled = true;
  registerButton.textContent = "Создаём аккаунт…";
  registrationError.textContent = "";
  try {
    const res = await fetch(`${API}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20000)
    });
    if (res.status === 409) {
      registrationError.textContent = "Аккаунт с таким никнеймом или почтой уже существует.";
      return;
    }
    if (res.status === 422) {
      const data = await res.json();
      const field = data.detail?.[0]?.loc?.at(-1);
      const messages = {
        username: "Введите никнейм длиной от 2 до 20 символов без пробелов.",
        email: "Проверьте адрес электронной почты.",
        password: "Введите пароль длиной от 8 до 128 символов."
      };
      registrationError.textContent = messages[field] || "Проверьте введённые данные.";
      registrationForm.elements.namedItem(field)?.focus();
      return;
    }
    if (!res.ok) {
      registrationError.textContent = "Ошибка сервера. Попробуйте зарегистрироваться позже.";
      return;
    }
    const { id, username } = await res.json();
    selectedUserId = id;
    registrationDialog.close();
    showToast("Аккаунт создан", `Игрок ${username} зарегистрирован.`);
    loadAll();
  } catch {
    registrationError.textContent = "Не удалось получить ответ сервера. Проверьте подключение.";
  } finally {
    registerButton.disabled = cancelButton.disabled = false;
    registerButton.textContent = "Создать аккаунт";
  }
});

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

async function searchRawg() {
  const input = document.getElementById("rawgSearchInput");
  const btn = document.getElementById("rawgSearchBtn");
  const wrap = document.getElementById("rawgResultsWrap");
  const resultsBox = document.getElementById("rawgResultsList");
  const q = input.value.trim();

  if (q.length < 2) {
    showToast("Слишком короткий запрос", "Введите минимум 2 символа для поиска", true);
    return;
  }

  btn.disabled = true;
  btn.textContent = "Поиск…";
  try {
    const res = await fetch(`${API}/rawg/search?q=${encodeURIComponent(q)}`);
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      showToast("Ошибка поиска RAWG", errData.detail || `Статус ${res.status}`, true);
      return;
    }

    lastSearchItems = await res.json();
    wrap.style.display = "flex";

    if (!lastSearchItems.length) {
      resultsBox.innerHTML = `<div class="empty-state">По запросу «${escapeHtml(q)}» в RAWG ничего не найдено.</div>`;
      return;
    }

    renderRawgCards(lastSearchItems, resultsBox);
  } catch (err) {
    showToast("Ошибка сети", "Не удалось связаться с сервером", true);
  } finally {
    btn.disabled = false;
    btn.textContent = "Найти в RAWG";
  }
}

async function importRawgGame(rawgId, btn) {
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Импорт…";
  }
  try {
    const res = await fetch(`${API}/rawg/import/${rawgId}`, { method: "POST" });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      showToast("Ошибка импорта", errData.detail || `Статус ${res.status}`, true);
      if (btn) {
        btn.disabled = false;
        btn.textContent = "+ В каталог";
      }
      return;
    }

    const created = await res.json();
    showToast("Игра импортирована", `«${created.title}» добавлена в каталог`);
    await loadAll();
  } catch (err) {
    showToast("Ошибка сети", err.message, true);
    if (btn) {
      btn.disabled = false;
      btn.textContent = "+ В каталог";
    }
  }
}

const refreshButton = document.getElementById("refreshGames");
refreshButton.addEventListener("click", async () => {
  refreshButton.disabled = true;
  refreshButton.textContent = "Обновление…";
  try {
    if (await loadAll()) {
      showToast("Данные обновлены", "Каталог и библиотека синхронизированы.");
    } else {
      showToast("Ошибка обновления", "Проверьте подключение к серверу.", true);
    }
  } finally {
    refreshButton.textContent = "Обновить";
    refreshButton.disabled = false;
  }
});

loadAll();
loadRecommendations();
