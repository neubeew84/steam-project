const API = "http://localhost:8000";
let users = [];
let games = [];
let recommendedGames = [];
let recommendationsLoading = true;
let lastSearchItems = [];
let rawgSearchRevision = 0;
let selectedUserId = null;
let activeGenre = "all";
const tokenKey = "gamevault.accessToken";
const playerAccessKey = "gamevault.playerAccess";
let signedInUser = null;
let sessionRevision = 0;

let activeStatus = "all";
let initialGameStatus = "backlog";
let libraryGenre = "all";
const librarySearch = document.getElementById("librarySearch");
const librarySort = document.getElementById("librarySort");
const libraryGrid = document.getElementById("libraryGamesGrid");
const viewButtons = document.querySelectorAll(".view-switch button");
const statuses = { playing: "Играю", backlog: "В планах", completed: "Пройдено", dropped: "Брошено" };
const genres = { shooter: "Шутер", rpg: "RPG", strategy: "Стратегия", indie: "Инди" };
const paths = {
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  list: "M3 5h2M9 5h12M3 12h2M9 12h12M3 19h2M9 19h12",
  sort: "M4 6h15M4 12h10M4 18h5",
  playing: "M6 4v16l14-8Z",
  backlog: "M5 3h14v18l-7-5-7 5Z",
  completed: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM8 12l3 3 5-6",
  dropped: "M8 5v14M16 5v14",
  star: "M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.2L5.8 21 7 14.2 2 9.3l6.9-1Z",
  chevron: "M6 9l6 6 6-6",
  library: "M4 4v16M9 4v16M14 5l4-1 3 15-4 1z",
  compass: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM16.5 7.5l-3 6-6 3 3-6Z",
  players: "M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12.5 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 4a4 4 0 0 1 0 7M18 14a5 5 0 0 1 4 5v2",
  refresh: "M20 4v6h-6M4 20v-6h6M20 10a8 8 0 0 0-15-2M4 14a8 8 0 0 0 15 2",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6",
  close: "M6 6l12 12M18 6 6 18",
  clock: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 6v6l4 2",
  add: "M5 12h14M12 5v14",
  edit: "M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1ZM14 6l4 4",
  trash: "M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7",
  shield: "M12 3 4 6v6c0 4 3 7 8 10 5-3 8-6 8-10V6L12 3ZM9 12l2 2 4-5",
  arrow: "M4 12h16M13 5l7 7-7 7"
};

function icon(name) {
  return `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="${paths[name]}"/></svg>`;
}

document.querySelectorAll("[data-icon]").forEach(el => {
  el.innerHTML = icon(el.dataset.icon);
});

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showToast(title, subtitle, isError = false) {
  const container = document.getElementById("toastContainer");
  const toast = document.createElement("div");
  toast.className = `toast ${isError ? "error" : ""}`;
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
  for (const page of ["library", "store"]) {
    const active = page === tab;
    const button = document.getElementById("tab-" + page);
    button.classList.toggle("active", active);
    button.setAttribute("aria-current", active ? "page" : "false");
    document.getElementById("view-" + page).hidden = !active;
  }
  updateRecommendationVisibility();
  window.scrollTo(0, 0);
}

function updateRecommendationVisibility() {
  const inLibrary = !document.getElementById("view-library").hidden;
  const unavailable = !recommendedGames.length && document.getElementById("apiDot").classList.contains("offline");
  document.getElementById("rawgRecommendationsWrap").hidden = inLibrary && (Boolean(currentPlayer()) || unavailable);
}

function isAdmin() {
  return signedInUser?.is_admin === true;
}

function goToRawgSearch() {
  if (!isAdmin()) return;
  switchTab("store");
  document.getElementById("rawgSearchInput").focus();
}

function clearRawgResults() {
  rawgSearchRevision++;
  lastSearchItems = [];
  document.getElementById("rawgResultsWrap").hidden = true;
  document.getElementById("rawgResultsList").innerHTML = "";
  document.getElementById("rawgSearchInput").value = "";
  document.getElementById("rawgSearchBtn").disabled = false;
  document.getElementById("rawgSearchBtn").textContent = "Найти";
}

const registrationDialog = document.getElementById("registrationDialog");
const registrationForm = document.getElementById("registrationForm");
const registrationError = document.getElementById("registrationError");
const registerButton = registrationForm.querySelector("[type=submit]");
const loginDialog = document.getElementById("loginDialog");
const loginForm = document.getElementById("loginForm");
const loginError = document.getElementById("loginError");
const loginSubmit = loginForm.querySelector("[type=submit]");
const sessionButton = document.getElementById("sessionButton");

document.querySelectorAll(".password-toggle").forEach(button => {
  const input = document.getElementById(button.getAttribute("aria-controls"));
  function setVisible(visible) {
    input.type = visible ? "text" : "password";
    button.textContent = visible ? "Скрыть" : "Показать";
    button.setAttribute("aria-label", visible ? "Скрыть пароль" : "Показать пароль");
  }
  button.addEventListener("click", () => setVisible(input.type === "password"));
  input.form.addEventListener("reset", () => setVisible(false));
});

function openLogin(email = "") {
  loginForm.elements.password.value = "";
  loginForm.elements.email.value = email;
  loginDialog.showModal();
  (email ? loginForm.elements.password : loginForm.elements.email).focus();
}

function signOut() {
  sessionRevision++;
  sessionStorage.removeItem(tokenKey);
  sessionStorage.removeItem(playerAccessKey);
  signedInUser = null;
  selectedUserId = null;
  users = [];
  playerSearch.value = "";
  playerNotice.textContent = "";
  playerTree.replaceChildren();
  usersCount.textContent = "";
  resetLibraryFilters();
  for (const dialog of document.querySelectorAll("dialog[open]")) dialog.close();
  profileForm.reset();
  libraryGrid.replaceChildren();
  renderAll();
}

sessionButton.addEventListener("click", () => {
  if (signedInUser) {
    signOut();
    showToast("Вы вышли из аккаунта", "Сеанс в этой вкладке завершён.");
  } else {
    openLogin();
  }
});

async function privateRequest(path, { adminOnly = false, ...options } = {}, token = sessionStorage.getItem(tokenKey)) {
  if (adminOnly && !isAdmin()) return null;
  if (!token) throw new Error("Войди в аккаунт.");
  const response = await fetch(API + path, {
    ...options,
    headers: { ...options.headers, Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(20000)
  });
  if (response.status === 403) {
    const { detail } = await response.clone().json().catch(() => ({}));
    if (detail !== "Пользователь заблокирован") {
      if (!adminOnly || detail !== "Требуются права администратора") return response;
      if (sessionStorage.getItem(tokenKey) === token && isAdmin()) {
        signedInUser.is_admin = false;
        sessionRevision++;
        playersDialog.close();
        renderAll();
        showToast("Доступ ограничен", "Требуются права администратора.", true);
      }
      return null;
    }
  }
  if (response.status === 401 || response.status === 403) {
    if (sessionStorage.getItem(tokenKey) === token) {
      signOut();
      showToast("Сеанс завершён", response.status === 403 ? "Аккаунт заблокирован." : "Войди снова.", true);
    }
    if (adminOnly) return null;
    throw new Error("Сеанс завершён.");
  }
  if (adminOnly && (sessionStorage.getItem(tokenKey) !== token || !isAdmin())) return null;
  return response;
}

async function fetchAccount(token) {
  const [profile, library] = await Promise.all([
    privateRequest("/users/me", {}, token),
    privateRequest("/user-games", {}, token)
  ]);
  if (!profile.ok || !library.ok) throw new Error("Не удалось загрузить профиль и библиотеку.");
  return { ...await profile.json(), library: await library.json() };
}

async function restoreSession() {
  const token = sessionStorage.getItem(tokenKey);
  if (!token) return true;
  const revision = ++sessionRevision;
  try {
    const profile = await fetchAccount(token);
    if (revision !== sessionRevision || sessionStorage.getItem(tokenKey) !== token) return false;
    if (!signedInUser) {
      selectedUserId = profile.id;
      resetLibraryFilters();
    }
    signedInUser = profile;
    renderAll();
    return true;
  } catch {
    if (revision === sessionRevision) {
      showToast("Не удалось проверить сеанс", "Попробуйте обновить данные.", true);
    }
    return false;
  }
}

loginDialog.addEventListener("cancel", event => {
  if (loginSubmit.disabled) event.preventDefault();
});
loginDialog.addEventListener("close", () => {
  loginForm.reset();
  loginError.textContent = "";
});

loginForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (loginSubmit.disabled) return;
  const cancel = loginForm.querySelector(".modal-actions [type=button]");
  loginSubmit.disabled = cancel.disabled = true;
  loginSubmit.textContent = "Входим…";
  loginError.textContent = "";
  try {
    const res = await fetch(`${API}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(loginForm))),
      signal: AbortSignal.timeout(20000)
    });
    if (!res.ok) {
      const messages = {
        401: "Неверная почта или пароль.",
        403: "Аккаунт заблокирован.",
        422: "Проверьте почту и пароль."
      };
      loginError.textContent = messages[res.status] || "Не удалось войти. Попробуйте позже.";
      return;
    }
    const { access_token: token } = await res.json();
    const profile = await fetchAccount(token);
    sessionRevision++;
    sessionStorage.setItem(tokenKey, token);
    signedInUser = profile;
    selectUser(profile.id);
    loginDialog.close();
    showToast("Вы вошли в аккаунт", profile.username);
  } catch {
    loginError.textContent = "Не удалось войти. Проверьте подключение и попробуйте снова.";
  } finally {
    loginSubmit.disabled = cancel.disabled = false;
    loginSubmit.textContent = "Войти";
  }
});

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

function viewingOwnLibrary() {
  return signedInUser !== null && selectedUserId === signedInUser.id;
}

function currentPlayer() {
  return viewingOwnLibrary() ? signedInUser : users.find(user => user.id === selectedUserId);
}

function showMyLibrary() {
  selectUser(signedInUser?.id ?? null);
}

const playersDialog = document.getElementById("playersDialog");
const playerSearch = document.getElementById("playerSearch");
const playerTree = document.getElementById("playerTree");
const usersCount = document.getElementById("usersCount");
const playerNotice = document.getElementById("playerNotice");
const manageDialog = document.getElementById("managePlayerDialog");
const playerActions = document.getElementById("playerActions");
const playerConfirmation = document.getElementById("playerConfirmation");
const actionNotice = document.getElementById("actionNotice");
const confirmAction = document.getElementById("confirmAction");
const cancelAction = document.getElementById("cancelAction");
const closeManagement = document.getElementById("closeManagement");
const playerOperations = {
  block: {
    field: "is_active", value: false, confirm: "Заблокировать",
    warning: "Игрок потеряет доступ к аккаунту. Библиотека, прогресс и роль сохранятся.",
    success: "Игрок заблокирован."
  },
  unblock: {
    field: "is_active", value: true, confirm: "Разблокировать",
    warning: "Игрок снова сможет войти в аккаунт с прежними правами.",
    success: "Доступ к аккаунту восстановлен."
  },
  promote: {
    field: "is_admin", value: true, confirm: "Назначить",
    warning: "Игрок сможет управлять общим каталогом, блокировать пользователей и менять права других администраторов.",
    success: "Игрок назначен администратором."
  },
  demote: {
    field: "is_admin", value: false, confirm: "Снять права",
    warning: "Игрок потеряет права управления каталогом и пользователями. Его библиотека сохранится.",
    success: "Права администратора сняты."
  }
};
let managedPlayer = null;
let pendingAction = null;
let playersRequestId = 0;

function selectUser(id) {
  if (selectedUserId !== id) resetLibraryFilters();
  selectedUserId = id;
  playersDialog.close();
  renderAll();
  switchTab("library");
}

async function openPlayers() {
  if (!signedInUser) return openLogin();
  const requestId = ++playersRequestId;
  playerSearch.value = "";
  playerNotice.textContent = "";
  playerSearch.disabled = true;
  playerTree.textContent = "Загружаем игроков…";
  usersCount.textContent = "";
  playersDialog.classList.toggle("moderating", isAdmin());
  playersDialog.showModal();
  try {
    const response = await privateRequest("/users");
    if (!response.ok) throw new Error();
    const players = await response.json();
    if (!playersDialog.open || requestId !== playersRequestId) return;
    // UserRead omits the flags. Prefer server values when they are available.
    users = players;
    if (isAdmin()) {
      const saved = JSON.parse(sessionStorage.getItem(playerAccessKey) || "{}");
      for (const player of users) {
        player.is_active ??= saved[player.id]?.is_active;
        player.is_admin ??= saved[player.id]?.is_admin;
      }
    }
    playerSearch.disabled = false;
    playerSearch.focus();
    renderPlayers();
  } catch {
    if (playersDialog.open && requestId === playersRequestId) {
      playerTree.textContent = "Не удалось загрузить игроков.";
    }
  }
}

closeManagement.onclick = () => manageDialog.close();
manageDialog.addEventListener("cancel", event => {
  if (confirmAction.disabled || pendingAction) {
    event.preventDefault();
    if (!confirmAction.disabled) cancelAction.click();
  }
});
manageDialog.addEventListener("close", () => {
  managedPlayer = null;
  pendingAction = null;
});

function managePlayer(id) {
  if (!isAdmin() || id === signedInUser.id || !playersDialog.open || manageDialog.open) return;
  managedPlayer = users.find(player => player.id === id);
  if (!managedPlayer) return;
  document.getElementById("managedName").textContent = managedPlayer.username;
  document.getElementById("managedAvatar").textContent = managedPlayer.username.slice(0, 2).toUpperCase();
  showPlayerActions();
  manageDialog.showModal();
}

function canApplyAction(player, action) {
  const operation = playerOperations[action];
  return isAdmin() && player && player.id !== signedInUser.id && operation &&
    player[operation.field] !== operation.value && !(action === "promote" && player.is_active === false);
}

function showPlayerActions(message = "", error = false) {
  pendingAction = null;
  playerConfirmation.hidden = true;
  playerActions.hidden = false;
  actionNotice.textContent = message;
  actionNotice.classList.toggle("form-error", error);
  const { is_active, is_admin } = managedPlayer;
  document.getElementById("accessStatus").textContent = is_active == null ? "" : is_active ? "Активен" : "Заблокирован";
  document.getElementById("roleStatus").textContent = is_admin == null ? "" : is_admin ? "Администратор" : "Игрок";
  document.getElementById("promotionHint").hidden = is_active !== false || is_admin === true;
  for (const button of playerActions.querySelectorAll("[data-action]")) {
    button.hidden = !canApplyAction(managedPlayer, button.dataset.action);
  }
}

playerActions.addEventListener("click", event => {
  const button = event.target.closest("[data-action]");
  if (!button || !canApplyAction(managedPlayer, button.dataset.action)) return;
  pendingAction = button.dataset.action;
  const operation = playerOperations[pendingAction];
  playerActions.hidden = true;
  playerConfirmation.hidden = false;
  actionNotice.textContent = "";
  document.getElementById("actionTitle").textContent = button.textContent + "?";
  document.getElementById("actionWarning").textContent = operation.warning;
  confirmAction.textContent = operation.confirm;
  confirmAction.className = operation.value ? "btn btn-primary" : "btn btn-danger";
  cancelAction.focus();
});

cancelAction.onclick = () => {
  const button = playerActions.querySelector(`[data-action="${pendingAction}"]`);
  showPlayerActions();
  button.focus();
};

confirmAction.onclick = async () => {
  const player = managedPlayer;
  const action = pendingAction;
  if (!manageDialog.open || confirmAction.disabled || !canApplyAction(player, action)) return;
  const operation = playerOperations[action];
  confirmAction.disabled = cancelAction.disabled = closeManagement.disabled = true;
  confirmAction.textContent = "Сохраняем…";
  try {
    const response = await privateRequest(`/admin/users/${player.id}/${action}`, { method: "PATCH", adminOnly: true });
    if (!response) return;
    const result = await response.json().catch(() => ({}));
    if (!manageDialog.open || managedPlayer !== player || !isAdmin()) return;
    if (response.status === 404) {
      manageDialog.close();
      users = users.filter(item => item.id !== player.id);
      playerNotice.textContent = "Игрок не найден. Возможно, аккаунт удалён.";
      if (selectedUserId === player.id) {
        selectedUserId = signedInUser.id;
        resetLibraryFilters();
        renderLibrary();
      }
    } else if (response.ok && result.id === player.id && result[operation.field] === operation.value) {
      player.is_active = result.is_active;
      player.is_admin = result.is_admin;
      showPlayerActions(operation.success);
    } else if (response.status === 403 && action === "promote" && result.detail === "Нельзя назначить заблокированного пользователя администратором") {
      player.is_active = false;
      showPlayerActions(result.detail, true);
    } else {
      showPlayerActions(typeof result.detail === "string" ? result.detail : "Не удалось подтвердить изменение.", true);
      return;
    }
    const access = {};
    for (const { id, is_active, is_admin } of users) {
      if (is_active != null || is_admin != null) access[id] = { is_active, is_admin };
    }
    sessionStorage.setItem(playerAccessKey, JSON.stringify(access));
    renderPlayers();
  } catch {
    if (manageDialog.open && managedPlayer === player) {
      showPlayerActions("Не удалось получить ответ сервера. Проверь подключение и попробуй снова.", true);
    }
  } finally {
    confirmAction.disabled = cancelAction.disabled = closeManagement.disabled = false;
    if (manageDialog.open) closeManagement.focus();
    else if (playersDialog.open) playerSearch.focus();
  }
};

function renderFilters(id, filters, selected, onSelect, mobileId, counts) {
  const container = document.getElementById(id);
  const mobile = mobileId && document.getElementById(mobileId);
  if (mobile) {
    mobile.replaceChildren();
    mobile.onchange = () => onSelect(mobile.value);
  }
  container.replaceChildren();
  const choosingStatus = id === "libraryFilters" && !counts;
  const options = choosingStatus ? filters : { all: "Все", ...filters };
  for (const [value, label] of Object.entries(options)) {
    const button = document.createElement("button");
    if (mobile) {
      const title = value === "all" ? (counts ? "Все игры" : "Все жанры") : label;
      mobile.add(new Option(counts ? `${title} · ${counts[value] || 0}` : title, value, false, value === selected));
    }
    if (counts) {
      button.innerHTML = `${icon(value === "all" ? "library" : value)}
        ${value === "all" ? "Все игры" : label}<span>${counts[value] || 0}</span>`;
    } else if (choosingStatus) {
      button.innerHTML = icon(value) + label;
    } else {
      button.textContent = label;
    }
    button.setAttribute("aria-pressed", String(value === selected));
    button.onclick = () => {
      onSelect(value);
      container.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
    };
    container.append(button);
  }
}

function resetLibraryFilters() {
  activeStatus = "all";
  initialGameStatus = "backlog";
  libraryGenre = "all";
  librarySearch.value = "";
}

librarySearch.addEventListener("input", renderCollection);
librarySort.addEventListener("change", renderCollection);
viewButtons.forEach(button => {
  button.addEventListener("click", () => {
    libraryGrid.classList.toggle("list-view", button.dataset.icon === "list");
    viewButtons.forEach(view => view.setAttribute("aria-pressed", String(view === button)));
  });
});

async function loadCatalog() {
  const dot = document.getElementById("apiDot");
  const refresh = document.getElementById("refreshGames");
  try {
    const gamesRes = await fetch(`${API}/games`, { signal: AbortSignal.timeout(20000) });
    if (!gamesRes.ok) throw new Error();
    games = await gamesRes.json();
    dot.className = "dot online";
    refresh.title = "В сети · Обновить данные";

    renderAll();
    return true;
  } catch (err) {
    dot.className = "dot offline";
    refresh.title = "Нет подключения · Попробовать снова";
    renderAll();
    return false;
  }
}

async function loadRecommendations(notify = false) {
  recommendationsLoading = true;
  document.getElementById("reloadSuggestions").disabled = true;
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
    renderRawgCards(recommendedGames, list);
    updateRecommendationVisibility();
    if (notify) {
      showToast("Подборка обновлена", "Загружены популярные игры RAWG");
    }
  } catch (err) {
    if (list && !recommendedGames.length) {
      list.innerHTML = `<div class="empty-state">Подборка временно недоступна. Попробуйте обновить её позже.</div>`;
    }
    if (notify) {
      showToast("Ошибка загрузки", err.message, true);
    }
  } finally {
    recommendationsLoading = false;
    document.getElementById("reloadSuggestions").disabled = false;
    if (currentPlayer() && !getUserLibraryItems(currentPlayer()).length) renderLibrary();
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Обновить подборку";
    }
  }
}

function renderAll() {
  if (!isAdmin()) {
    if (signedInUser) sessionStorage.removeItem(playerAccessKey);
    manageDialog.close();
    clearRawgResults();
    deleteGameDialog.close();
    if (pendingRawgId !== null) {
      gameDialog.close();
      pendingRawgId = null;
    }
  }
  updateRecommendationVisibility();
  renderHeaderAccount();
  if (playersDialog.open && !playerSearch.disabled) renderPlayers();
  renderLibrary();
  renderStore();
  renderRecommendations();
  if (lastSearchItems.length) {
    renderRawgCards(lastSearchItems, document.getElementById("rawgResultsList"));
  }
}

function renderHeaderAccount() {
  document.getElementById("playersButton").hidden = !signedInUser;
  document.getElementById("headerAccount").hidden = !signedInUser;
  document.getElementById("signupButton").hidden = Boolean(signedInUser);
  const name = document.getElementById("sessionUsername");
  name.hidden = !signedInUser;
  name.textContent = signedInUser?.username || "";
  document.getElementById("topAvatar").textContent = name.textContent.slice(0, 2).toUpperCase();
  sessionButton.textContent = signedInUser ? "Выйти" : "Войти";
}

function renderPlayers() {
  const query = playerSearch.value.toLowerCase().trim();
  usersCount.textContent = users.length;
  playerTree.innerHTML = users.map(player => {
    const user = player.id === signedInUser?.id ? signedInUser : player;
    const items = getUserLibraryItems(user);
    const matching = items.filter(item => item.game.title.toLowerCase().includes(query));
    if (!user.username.toLowerCase().includes(query) && !matching.length) return "";
    const canModerate = isAdmin() && user.id !== signedInUser.id;
    const blocked = canModerate && user.is_active === false;
    return `<div class="player-row">
      <button class="player" aria-pressed="${user.id === selectedUserId}" onclick="selectUser(${user.id})">
        <span class="avatar">${escapeHtml(user.username.slice(0, 2).toUpperCase())}</span>
        <span>${escapeHtml(user.username)}
          <small>${query && matching.length ? matching.map(item => escapeHtml(item.game.title)).join(", ") : "Игр в коллекции · " + items.length}</small>
          ${isAdmin() && user.is_admin ? '<small class="admin-status">Администратор</small>' : ""}
          ${blocked ? '<small class="blocked-status">Заблокирован</small>' : ""}
        </span>
      </button>
      ${canModerate ? `<button type="button" class="btn manage-player" aria-haspopup="dialog"
        title="Управление игроком" aria-label="Управление игроком ${escapeHtml(user.username)}"
        onclick="managePlayer(${user.id})">${icon("shield")}<span>Управление</span></button>` : ""}
    </div>`;
  }).join("") || `<p class="empty-state">${query ? "Совпадений нет" : "Игроков пока нет"}</p>`;
}

function cover(game) {
  const genre = game.genre || game.genres?.map(g => g.toLowerCase()).find(g => Object.hasOwn(genres, g));
  const genreNames = Object.keys(genres);
  const fallback = genre || genreNames[game.rawg_id % genreNames.length];
  return `<div class="cover-art" data-genre="${escapeHtml(fallback)}">${game.cover_url
    ? `<img loading="lazy" src="${escapeHtml(game.cover_url)}" alt="" onerror="this.remove()">` : ""}
  </div>`;
}

function renderLibrary() {
  const profile = document.getElementById("profileContainer");
  const player = currentPlayer();
  const items = getUserLibraryItems(player);
  const collection = document.getElementById("libraryCollection");
  const ownLibrary = viewingOwnLibrary();
  collection.hidden = !player || (!ownLibrary && !items.length);
  const starting = !items.length;
  collection.classList.toggle("starting", starting);
  document.getElementById("starterHeading").hidden = !starting;
  if (!player) {
    const offline = document.getElementById("apiDot").classList.contains("offline");
    profile.innerHTML = `<div class="hero welcome">
      <div class="hero-body">
        <h1>Все твои игры<br>в одном месте</h1>
        <p>Собирай коллекцию, ставь оценки и следи за временем в игре.</p>
        <div class="actions">
          <button class="btn btn-primary" onclick="openRegistration()">Создать аккаунт ${icon("arrow")}</button>
          <button class="btn btn-ghost" onclick="switchTab('store')">Открыть каталог</button>
        </div>
      </div>
    </div>
    ${offline ? `<div class="offline">Нет связи с сервером <button class="text-btn" onclick="document.getElementById('refreshGames').click()">Повторить</button></div>` : ""}`;
    return;
  }
  const hours = items.reduce((sum, item) => sum + (Number(item.hours_played) || 0), 0);
  const rated = items.filter(item => item.rating != null);
  const average = rated.length
    ? (rated.reduce((sum, item) => sum + item.rating, 0) / rated.length).toLocaleString("ru", { maximumFractionDigits: 1 })
    : "—";
  const rawgSuggestions = starting && isAdmin() && recommendedGames.length > 0;
  document.getElementById("reloadSuggestions").hidden = !isAdmin();
  const emptyMessage = ownLibrary
    ? (rawgSuggestions ? "Выбери первую игру из подборки или найди её в каталоге." : "Добавь первую игру из каталога.")
    : "У этого игрока пока нет игр.";
  profile.innerHTML = `<div class="profile">
    <button class="player-link" onclick="openPlayers()" title="Выбрать игрока">
      <span class="avatar">${escapeHtml(player.username.slice(0, 2).toUpperCase())}</span>
      ${escapeHtml(player.username)} ${icon("chevron")}
    </button>
    <h1>${ownLibrary ? "Моя библиотека" : "Библиотека игрока"}</h1>
    ${starting ? `<p class="first-game">${emptyMessage}</p>` : `<dl class="stats">
      <div><dt>Игр</dt><dd>${items.length}</dd></div>
      <div><dt>Часов</dt><dd>${hours.toLocaleString("ru")}</dd></div>
      <div><dt>Ср. оценка</dt><dd>${average}</dd></div>
      <div><dt>Уровень</dt><dd>${10 + items.length * 2 + Math.floor(hours / 10)}</dd></div>
    </dl>`}
    <div class="actions">
      ${ownLibrary ? `
        ${games.length ? `<button class="btn btn-primary" onclick="openGame()">${icon("add")} Добавить игру</button>` : ""}
        ${isAdmin() ? `<button class="btn btn-ghost" onclick="goToRawgSearch()">${icon("search")} Найти в RAWG</button>`
          : `<button class="btn btn-ghost" onclick="switchTab('store')">${icon("compass")} Открыть каталог</button>`}
      ` : `
        <span>Только просмотр</span>
        <button class="btn btn-ghost" onclick="showMyLibrary()">Моя библиотека</button>
      `}
    </div>
  </div>`;
  if (collection.hidden) {
    libraryGrid.replaceChildren();
    return;
  }
  document.getElementById("collectionTitle").textContent = starting ? "Статус при добавлении" : "Коллекция";
  document.getElementById("mobileStatus").setAttribute("aria-label", starting ? "Статус при добавлении" : "Статус прохождения");
  librarySearch.placeholder = starting ? (rawgSuggestions ? "Поиск в подборке" : "Поиск по каталогу") : "Поиск по библиотеке";
  librarySearch.setAttribute("aria-label", librarySearch.placeholder);
  librarySort.querySelector('[value="hours"]').hidden = starting;
  librarySort.querySelector('[value="popular"]').hidden = !rawgSuggestions;
  const sortMode = rawgSuggestions ? "suggestions" : "library";
  if (librarySort.dataset.mode !== sortMode || librarySort.selectedOptions[0].hidden) {
    librarySort.value = sortMode === "suggestions" ? "popular" : "title";
    librarySort.dataset.mode = sortMode;
  }
  const counts = { all: items.length };
  for (const item of items) {
    counts[item.status] = (counts[item.status] || 0) + 1;
  }
  renderFilters("libraryFilters", statuses, starting ? initialGameStatus : activeStatus, value => {
    if (starting) initialGameStatus = value;
    else activeStatus = value;
    renderLibrary();
  }, "mobileStatus", starting ? null : counts);
  const availableGenres = rawgSuggestions
    ? Object.fromEntries(recommendedGames.flatMap(game => game.genres || []).map(name => [name, genreLabel(name)]))
    : genres;
  if (!Object.hasOwn(availableGenres, libraryGenre)) libraryGenre = "all";
  renderFilters("libraryGenres", availableGenres, libraryGenre, value => {
    libraryGenre = value;
    renderLibrary();
  }, "mobileGenre");
  renderCollection();
}

function genreLabel(name) {
  const labels = { Action: "Экшен", Adventure: "Приключения", Puzzle: "Головоломки", Casual: "Казуальные", Racing: "Гонки", Simulation: "Симуляторы", Sports: "Спорт", Platformer: "Платформеры" };
  return genres[name.toLowerCase()] || labels[name] || name;
}

function renderSuggestions(query) {
  const rawg = isAdmin() && recommendedGames.length > 0;
  const source = rawg ? recommendedGames : games;
  document.getElementById("starterTitle").textContent = rawg ? "Популярное в RAWG" : "Игры из каталога";
  const matches = source.filter(game =>
    game.title.toLowerCase().includes(query) &&
    (libraryGenre === "all" || (rawg ? game.genres?.includes(libraryGenre) : game.genre === libraryGenre))
  );
  const year = game => game.release_year || Number(game.released?.slice(0, 4)) || 0;
  if (librarySort.value === "title") matches.sort((a, b) => a.title.localeCompare(b.title, "ru", { numeric: true }));
  if (librarySort.value === "year") matches.sort((a, b) => year(b) - year(a));
  if (librarySort.value === "rating") matches.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));
  if (!source.length) {
    libraryGrid.innerHTML = `<div class="empty-state">${recommendationsLoading ? "Загружаем игры…" : "В каталоге пока нет игр."}</div>`;
    return;
  }
  const searchAction = isAdmin()
    ? `<button class="text-btn" onclick="goToRawgSearch(); document.getElementById('rawgSearchInput').value = librarySearch.value">Искать в RAWG</button>` : "";
  libraryGrid.innerHTML = matches.map(game => storeCard(game, rawg, true)).join("") ||
    `<div class="empty-state">Совпадений нет. ${searchAction}</div>`;
}

function renderCollection() {
  const query = librarySearch.value.trim().toLowerCase();
  const items = getUserLibraryItems(currentPlayer());
  if (!items.length) {
    if (viewingOwnLibrary()) renderSuggestions(query);
    return;
  }
  const filtered = items.filter(item =>
    (activeStatus === "all" || item.status === activeStatus) &&
    (libraryGenre === "all" || item.game.genre === libraryGenre) &&
    item.game.title.toLowerCase().includes(query)
  );
  const order = {
    title: (a, b) => a.game.title.localeCompare(b.game.title, "ru", { numeric: true }),
    hours: (a, b) => b.hours_played - a.hours_played,
    rating: (a, b) => (b.rating ?? -1) - (a.rating ?? -1),
    year: (a, b) => b.game.release_year - a.game.release_year
  };
  filtered.sort(order[librarySort.value]);
  libraryGrid.innerHTML = filtered.map(item => {
    const game = item.game;
    return `<article class="card">
      ${cover(game)}
      <div class="card-body">
        <span class="status ${escapeHtml(item.status)}">${statuses[item.status]}</span>
        <h3>${escapeHtml(game.title)}</h3>
        <div class="meta">
          <small>${genres[game.genre] || escapeHtml(game.genre)} · ${game.release_year || "—"}</small>
          <span>${icon("clock")} ${item.hours_played || 0} ч</span>
          ${item.rating != null ? `<span class="rating">${icon("star")} ${item.rating}</span>` : ""}
        </div>
        ${viewingOwnLibrary() && item.id != null ? `<button class="edit" aria-label="Изменить прогресс в ${escapeHtml(game.title)}" onclick="openGame(${game.id})">${icon("edit")}</button>` : ""}
      </div>
    </article>`;
  }).join("") || `<div class="empty-state">Игр по этим параметрам нет.
    <button class="text-btn" onclick="resetLibraryFilters(); renderLibrary()">Сбросить фильтры</button></div>`;
}

function storeCard(game, fromRawg, starter = false) {
  const inCatalog = fromRawg && games.find(g => g.rawg_id === game.rawg_id);
  const gameId = fromRawg ? inCatalog?.id : game.id;
  const owned = getUserLibraryItems(signedInUser).some(item => item.game.id === gameId);
  const genre = fromRawg ? genreLabel(game.genres?.[0] || "") : genres[game.genre];
  const year = game.release_year || game.released?.slice(0, 4);
  let action;
  if (fromRawg && !inCatalog && !isAdmin()) {
    action = '<span class="unavailable">Пока нет в каталоге</span>';
  } else if (!signedInUser) {
    action = '<button class="btn btn-ghost" onclick="openLogin()">Войти в аккаунт</button>';
  } else if (starter) {
    const click = gameId ? `openGame(${gameId})` : `openSuggestion(${game.rawg_id})`;
    action = `<button class="quick-add" onclick="${click}" title="Добавить в библиотеку" aria-label="Добавить ${escapeHtml(game.title)} в библиотеку">${icon("add")}</button>`;
  } else if (owned) {
    action = '<span class="owned">В библиотеке</span>';
  } else if (fromRawg && !inCatalog) {
    action = `<button class="btn btn-ghost" onclick="importRawgGame(${game.rawg_id}, this)">+ В каталог</button>`;
  } else {
    action = `<button class="btn btn-ghost" onclick="openGame(${gameId})">${icon("add")} В мою библиотеку</button>`;
  }
  return `<article class="card">
    ${cover(game)}
    <div class="card-body">
      <h3>${escapeHtml(game.title)}</h3>
      <div class="meta">
        <small>${[genre, year].filter(Boolean).map(escapeHtml).join(" · ")}</small>
        ${game.rating ? `<span class="rating">★ ${escapeHtml(game.rating)}</span>` : ""}
      </div>
      <div class="card-actions">
        ${action}
        ${isAdmin() && !fromRawg && !starter ? `<button class="icon-btn delete-game" title="Удалить из общего каталога" aria-label="Удалить ${escapeHtml(game.title)} из общего каталога" onclick="confirmCatalogDelete(${game.id})">${icon("trash")}</button>` : ""}
      </div>
    </div>
  </article>`;
}

function renderRawgCards(items, container) {
  container.innerHTML = items.map(game => storeCard(game, true)).join("") ||
    '<div class="empty-state">Подборка пока пуста.</div>';
}

function renderRecommendations() {
  if (recommendedGames.length) {
    renderRawgCards(recommendedGames, document.getElementById("rawgRecommendationsList"));
  }
}

function renderStore() {
  const list = document.getElementById("storeGamesList");
  const admin = isAdmin();
  document.getElementById("adminBadge").hidden = !admin;
  document.getElementById("rawgSearchForm").hidden = !admin;
  document.getElementById("catalogSearch").hidden = admin;
  const query = admin ? "" : document.getElementById("catalogQuery").value.trim().toLowerCase();
  document.getElementById("gamesCount").textContent = games.length;
  renderFilters("genreFilters", genres, activeGenre, value => {
    activeGenre = value;
    renderStore();
  });
  const filtered = games.filter(game =>
    (activeGenre === "all" || game.genre === activeGenre) && game.title.toLowerCase().includes(query)
  );
  const emptyText = games.length
    ? (query ? "По этому запросу игр не найдено." : "В этом жанре пока нет игр.")
    : (admin ? "Найди игру в RAWG или добавь её из подборки ниже." : "В каталоге пока нет игр.");
  list.innerHTML = filtered.map(game => storeCard(game, false)).join("") ||
    `<div class="empty-state">${emptyText}</div>`;
}

registrationForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (registerButton.disabled) return;

  const payload = Object.fromEntries(new FormData(registrationForm));
  const cancelButton = registrationForm.querySelector(".modal-actions [type=button]");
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
    const { username } = await res.json();
    registrationDialog.close();
    showToast("Аккаунт создан", `Игрок ${username} зарегистрирован.`);
    openLogin(payload.email);
  } catch {
    registrationError.textContent = "Не удалось получить ответ сервера. Проверьте подключение.";
  } finally {
    registerButton.disabled = cancelButton.disabled = false;
    registerButton.textContent = "Создать аккаунт";
  }
});

const profileDialog = document.getElementById("profileDialog");
const profileForm = document.getElementById("profileForm");
const profileError = document.getElementById("profileError");

function openProfile() {
  if (!signedInUser) return;
  profileForm.elements.username.value = signedInUser.username;
  profileForm.elements.email.value = signedInUser.email;
  profileError.textContent = "";
  profileDialog.showModal();
}

profileDialog.addEventListener("cancel", event => {
  if (profileForm.elements.username.disabled) event.preventDefault();
});

async function changeProfile(remove) {
  if (!signedInUser || profileForm.elements.username.disabled) return;
  const changes = {};
  if (remove) {
    if (!confirm("Удалить свой аккаунт и все записи в библиотеке? Это действие необратимо.")) return;
  } else {
    for (const [field, value] of new FormData(profileForm)) {
      if (value !== signedInUser[field]) changes[field] = value;
    }
    if (!Object.keys(changes).length) {
      profileDialog.close();
      return;
    }
  }
  profileError.textContent = "";
  for (const control of profileForm.elements) control.disabled = true;
  try {
    const res = await privateRequest("/users/me", remove ? { method: "DELETE" } : {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(changes)
    });
    if (!res.ok) {
      const errors = {
        409: "Никнейм или почта уже заняты.",
        422: "Проверь никнейм и адрес электронной почты."
      };
      profileError.textContent = errors[res.status] || "Не удалось изменить профиль.";
      return;
    }
    if (remove) {
      signOut();
      switchTab("library");
      showToast("Аккаунт удалён", "Сеанс завершён.");
      return;
    }
    const profile = await res.json();
    sessionRevision++;
    Object.assign(signedInUser, profile);
    profileDialog.close();
    renderAll();
    showToast("Профиль обновлён", profile.username);
  } catch {
    profileError.textContent = "Не удалось сохранить изменения. Проверь подключение.";
  } finally {
    for (const control of profileForm.elements) control.disabled = false;
  }
}

profileForm.addEventListener("submit", event => {
  event.preventDefault();
  changeProfile(false);
});
document.getElementById("deleteAccount").onclick = () => changeProfile(true);

const gameDialog = document.getElementById("gameDialog");
const gameForm = document.getElementById("gameForm");
const picker = document.getElementById("assignGameSelect");
const statusInput = document.getElementById("assignStatusSelect");
const hoursInput = document.getElementById("assignHoursInput");
const ratingInput = document.getElementById("gameRating");
const gameError = document.getElementById("gameError");
const removeButton = document.getElementById("removeGame");
const gameSubmit = document.getElementById("assignSubmitBtn");
let pendingRawgId = null;

for (const [value, label] of Object.entries(statuses)) {
  statusInput.add(new Option(label, value));
}
ratingInput.add(new Option("Без оценки", ""));
for (let rating = 0; rating <= 10; rating++) {
  ratingInput.add(new Option(rating + " / 10", rating));
}

function selectedEntry() {
  return getUserLibraryItems(currentPlayer()).find(item => item.game.id === Number(picker.value));
}

function syncGameForm() {
  const item = selectedEntry();
  gameError.textContent = "";
  statusInput.value = item?.status || initialGameStatus;
  hoursInput.value = item?.hours_played || 0;
  ratingInput.value = item?.rating ?? "";
  removeButton.hidden = item?.id == null;
  gameSubmit.textContent = item ? "Сохранить" : "Добавить";
  gameSubmit.disabled = Boolean(item && item.id == null);
}

function openSuggestion(rawgId) {
  if (!isAdmin() || !viewingOwnLibrary()) return;
  const game = recommendedGames.find(item => item.rawg_id === rawgId);
  if (!game) return;
  pendingRawgId = rawgId;
  picker.replaceChildren(new Option(game.title, ""));
  document.getElementById("gamePicker").hidden = true;
  document.getElementById("gameTitle").textContent = game.title;
  syncGameForm();
  gameDialog.showModal();
}

function openGame(gameId) {
  pendingRawgId = null;
  if (!signedInUser) {
    openLogin();
    return;
  }
  if (!viewingOwnLibrary()) {
    if (document.getElementById("view-store").hidden) return;
    showMyLibrary();
  }
  const owned = getUserLibraryItems(signedInUser);
  if (gameId) {
    const selected = owned.find(item => item.game.id === gameId)?.game || games.find(game => game.id === gameId);
    if (!selected) return;
    picker.replaceChildren(new Option(selected.title, gameId));
  } else if (games.length) {
    picker.replaceChildren(...games.map(game => new Option(game.title, game.id)));
    const firstNew = games.find(game => !owned.some(item => item.game.id === game.id));
    if (firstNew) picker.value = firstNew.id;
  } else {
    if (isAdmin()) goToRawgSearch();
    else switchTab("store");
    return;
  }
  document.getElementById("gamePicker").hidden = Boolean(gameId);
  document.getElementById("gameTitle").textContent = gameId ? picker.selectedOptions[0].text : "Игра из каталога";
  syncGameForm();
  gameDialog.showModal();
}

async function changeEntry(remove) {
  if (!viewingOwnLibrary() || picker.disabled) return;
  const accountId = signedInUser.id;
  const entry = selectedEntry();
  if (remove && (!entry || !confirm("Убрать игру из библиотеки?"))) return;
  const method = remove ? "DELETE" : entry ? "PATCH" : "POST";
  const path = entry ? `/user-games/${entry.id}` : "/user-games";
  const data = {
    status: statusInput.value,
    hours_played: Number(hoursInput.value),
    rating: ratingInput.value === "" ? null : Number(ratingInput.value)
  };
  if (method === "PATCH") {
    for (const field of Object.keys(data)) {
      if (data[field] === entry[field]) delete data[field];
    }
    if (!Object.keys(data).length) {
      gameDialog.close();
      return;
    }
  } else if (method === "POST") {
    data.game_id = Number(picker.value);
  }
  gameError.textContent = "";
  const controls = Array.from(gameForm.elements).filter(el => !el.disabled);
  controls.forEach(el => el.disabled = true);
  try {
    if (pendingRawgId !== null) {
      const result = await requestRawgImport(pendingRawgId);
      if (!result || !isAdmin() || signedInUser.id !== accountId) return;
      if (result.error) {
        gameError.textContent = result.error;
        return;
      }
      const { game } = result;
      if (!games.some(item => item.id === game.id)) games.push(game);
      picker.replaceChildren(new Option(game.title, game.id));
      data.game_id = game.id;
      pendingRawgId = null;
      renderStore();
      renderRecommendations();
    }
    if (signedInUser?.id !== accountId) return;
    const response = await privateRequest(path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: remove ? undefined : JSON.stringify(data)
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      gameError.textContent = typeof error.detail === "string" ? error.detail : "Не удалось обновить библиотеку.";
      if (response.status === 404 || response.status === 409) {
        gameDialog.close();
        showToast("Библиотека изменилась", gameError.textContent, true);
        await restoreSession();
      }
      return;
    }
    const saved = remove ? null : await response.json();
    if (signedInUser?.id !== accountId) return;
    if (method === "PATCH" && data.rating === null && saved.rating !== null) {
      gameError.textContent = "Не удалось снять оценку.";
      await restoreSession();
      return;
    }
    sessionRevision++;
    const library = signedInUser.library;
    if (remove) {
      signedInUser.library = library.filter(item => item.id !== entry.id);
    } else {
      const index = library.findIndex(item => item.id === saved.id);
      if (index >= 0) library[index] = saved;
      else library.push(saved);
    }
    if (!entry || !signedInUser.library.length) resetLibraryFilters();
    const title = picker.selectedOptions[0].text;
    gameDialog.close();
    renderAll();
    showToast(remove ? "Игра удалена из библиотеки" : "Библиотека обновлена", title);
  } catch {
    gameError.textContent = "Проверьте подключение и попробуйте снова.";
  } finally {
    controls.forEach(el => el.disabled = false);
  }
}

gameDialog.addEventListener("cancel", event => {
  if (picker.disabled) event.preventDefault();
});
gameForm.addEventListener("submit", event => {
  event.preventDefault();
  changeEntry(false);
});
removeButton.onclick = () => changeEntry(true);

async function searchRawg() {
  if (!isAdmin()) return;
  const input = document.getElementById("rawgSearchInput");
  const btn = document.getElementById("rawgSearchBtn");
  const wrap = document.getElementById("rawgResultsWrap");
  const resultsBox = document.getElementById("rawgResultsList");
  const q = input.value.trim();

  if (btn.disabled) return;
  if (q.length < 2) {
    showToast("Слишком короткий запрос", "Введите минимум 2 символа для поиска", true);
    return;
  }

  const revision = ++rawgSearchRevision;
  btn.disabled = true;
  btn.textContent = "Поиск…";
  try {
    const res = await privateRequest(`/rawg/search?q=${encodeURIComponent(q)}`, { adminOnly: true });
    if (!res || revision !== rawgSearchRevision) return;
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      showToast("Ошибка поиска RAWG", errData.detail || `Статус ${res.status}`, true);
      return;
    }

    const items = await res.json();
    if (!isAdmin() || revision !== rawgSearchRevision) return;
    lastSearchItems = items;
    wrap.hidden = false;

    if (!lastSearchItems.length) {
      resultsBox.innerHTML = `<div class="empty-state">По запросу «${escapeHtml(q)}» в RAWG ничего не найдено.</div>`;
      return;
    }

    renderRawgCards(lastSearchItems, resultsBox);
  } catch (err) {
    if (revision === rawgSearchRevision) showToast("Ошибка сети", "Не удалось связаться с сервером", true);
  } finally {
    if (revision === rawgSearchRevision) {
      btn.disabled = false;
      btn.textContent = "Найти";
    }
  }
}

async function requestRawgImport(rawgId) {
  const res = await privateRequest(`/rawg/import/${rawgId}`, { method: "POST", adminOnly: true });
  if (!res) return null;
  if (res.ok) return { game: await res.json() };
  if (res.status === 409) {
    // Another import may have committed after the server checked this RAWG ID.
    const loaded = await loadCatalog();
    const game = loaded && games.find(item => item.rawg_id === rawgId);
    if (game) return { game, alreadyInCatalog: true };
    return { error: "Не удалось найти игру после конфликта импорта. Обнови каталог и попробуй снова." };
  }
  const { detail } = await res.json().catch(() => ({}));
  return { error: typeof detail === "string" ? detail : "Не удалось импортировать игру из RAWG." };
}

async function importRawgGame(rawgId, btn) {
  if (!isAdmin() || btn?.disabled) return;
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Импорт…";
  }
  try {
    const result = await requestRawgImport(rawgId);
    if (!result || !isAdmin()) return;
    if (result.error) {
      showToast("Ошибка импорта", result.error, true);
      return;
    }
    showToast(result.alreadyInCatalog ? "Игра уже есть в каталоге" : "Игра в каталоге", result.game.title);
    if (!result.alreadyInCatalog) await loadCatalog();
  } catch (err) {
    showToast("Ошибка сети", err.message, true);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "+ В каталог";
    }
  }
}

const deleteGameDialog = document.getElementById("deleteGameDialog");
const confirmGameDelete = document.getElementById("confirmGameDelete");

function confirmCatalogDelete(gameId) {
  if (!isAdmin() || confirmGameDelete.disabled) return;
  const game = games.find(item => item.id === gameId);
  if (!game) return;
  document.getElementById("deleteGameName").textContent = game.title;
  confirmGameDelete.onclick = () => deleteCatalogGame(game);
  deleteGameDialog.showModal();
}

async function deleteCatalogGame(game) {
  if (!isAdmin() || !deleteGameDialog.open || confirmGameDelete.disabled) return;
  confirmGameDelete.disabled = true;
  deleteGameDialog.close();
  try {
    const res = await privateRequest(`/games/${game.id}`, { method: "DELETE", adminOnly: true });
    if (!res) return;
    if (!res.ok && res.status !== 404) {
      showToast("Не удалось удалить игру", game.title, true);
      return;
    }
    games = games.filter(item => item.id !== game.id);
    for (const player of [signedInUser, ...users]) {
      player.library = getUserLibraryItems(player).filter(item => item.game.id !== game.id);
    }
    sessionRevision++;
    renderAll();
    showToast(res.ok ? "Игра удалена из каталога" : "Игры уже нет в каталоге", game.title);
  } catch {
    showToast("Ошибка удаления", "Обнови каталог и проверь подключение.", true);
  } finally {
    confirmGameDelete.disabled = false;
  }
}

async function refreshLibrary() {
  if (!await restoreSession()) return false;
  if (!signedInUser || !selectedUserId || viewingOwnLibrary()) return true;
  const id = selectedUserId;
  const revision = sessionRevision;
  try {
    const response = await privateRequest(`/users/${id}`);
    if (revision !== sessionRevision || selectedUserId !== id) return false;
    if (response.status === 404) {
      showMyLibrary();
      showToast("Игрок не найден", "Профиль больше недоступен.", true);
      return false;
    }
    if (!response.ok) throw new Error();
    const player = await response.json();
    if (revision !== sessionRevision || selectedUserId !== id) return false;
    users = users.map(user => user.id === id ? player : user);
    renderLibrary();
    return true;
  } catch {
    if (revision === sessionRevision && selectedUserId === id) {
      showToast("Ошибка обновления", "Не удалось загрузить библиотеку игрока.", true);
    }
    return false;
  }
}

const refreshButton = document.getElementById("refreshGames");
refreshButton.addEventListener("click", async () => {
  refreshButton.disabled = true;
  refreshButton.classList.add("loading");
  try {
    const [loaded, restored] = await Promise.all([loadCatalog(), refreshLibrary()]);
    if (!restored) return;
    if (loaded) {
      showToast("Данные обновлены", "Каталог и библиотека синхронизированы.");
    } else {
      showToast("Ошибка обновления", "Проверьте подключение к серверу.", true);
    }
  } finally {
    refreshButton.classList.remove("loading");
    refreshButton.disabled = false;
  }
});

renderLibrary();
loadCatalog();
loadRecommendations();
restoreSession();
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && !document.querySelector("dialog[open]")) restoreSession();
});
