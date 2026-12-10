import { DEMO_MODE, APP_NAME, ALLOWED_DOMAINS, SUPER_ADMINS } from "./config.js";
import { $, esc, toast, errMsg } from "./utils.js";

export const api = DEMO_MODE
  ? await import("./backend-demo.js")
  : await import("./backend-firebase.js");

// ---------- 全域狀態 ----------
export const store = {
  user: null,
  role: "teacher", // super | admin | teacher
  equipment: [],
  active: [], // 進行中的借用（待審核/已預約/借出中/待確認歸還）
  admins: [],
  ready: { equipment: false, active: false, admins: false },
};
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn());
export const isAdmin = () => store.role === "admin" || store.role === "super";
export const isSuper = () => store.role === "super";
export const equipmentById = (id) => store.equipment.find((e) => e.id === id);

export const isAllowedEmail = (email) =>
  ALLOWED_DOMAINS.includes(String(email).toLowerCase().split("@")[1]);

function computeRole() {
  const email = store.user?.email;
  if (!email) return "teacher";
  if (SUPER_ADMINS.includes(email)) return "super";
  if (store.admins.some((a) => a.email === email)) return "admin";
  return "teacher";
}

// ---------- 路由 ----------
const routes = {
  "": () => import("./views/list.js"),
  item: () => import("./views/item.js"),
  scan: () => import("./views/scan.js"),
  overview: () => import("./views/overview.js"),
  my: () => import("./views/my.js"),
  admin: () => import("./views/admin.js"),
};
let cleanups = [];
let renderToken = 0;

/** 給 view 用的 context */
function makeCtx(main) {
  return {
    main,
    /** 資料變動時呼叫 fn；切換頁面時自動解除 */
    onChange(fn) {
      listeners.add(fn);
      cleanups.push(() => listeners.delete(fn));
    },
    onLeave(fn) {
      cleanups.push(fn);
    },
  };
}

async function route() {
  if (!store.user) return;
  const token = ++renderToken;
  cleanups.forEach((fn) => fn());
  cleanups = [];
  const [name, ...params] = location.hash.replace(/^#\/?/, "").split("/");
  const loader = routes[name] ?? routes[""];
  if (name === "admin" && !isAdmin()) {
    location.hash = "#/";
    return;
  }
  document.querySelectorAll(".nav a").forEach((a) =>
    a.classList.toggle("active", a.dataset.route === (routes[name] ? name : ""))
  );
  const main = $("#main");
  main.innerHTML = `<div class="loading">載入中…</div>`;
  const mod = await loader();
  if (token !== renderToken) return;
  // 每次換頁都建立新的容器，避免舊頁面的事件監聽殘留
  const view = document.createElement("div");
  view.className = `view view-${name || "list"}`;
  main.replaceChildren(view);
  window.scrollTo(0, 0);
  mod.render(makeCtx(view), params.map(decodeURIComponent));
}
window.addEventListener("hashchange", route);

// ---------- 畫面骨架 ----------
function renderShell() {
  const u = store.user;
  document.body.innerHTML = `
  <header class="topbar">
    <a class="brand" href="#/">
      <span class="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 32 32"><rect x="3" y="9" width="26" height="18" rx="4" fill="currentColor" opacity=".18"/><path d="M11 9V7a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2" stroke="currentColor" stroke-width="2.2" fill="none"/><rect x="3" y="9" width="26" height="18" rx="4" stroke="currentColor" stroke-width="2.2" fill="none"/><path d="M3 16h26" stroke="currentColor" stroke-width="2.2"/><rect x="13" y="14" width="6" height="4" rx="1" fill="currentColor"/></svg>
      </span>
      <span class="brand-text"><b>和仁國小</b><small>教務處設備借用平台</small></span>
    </a>
    <nav class="nav">
      <a href="#/" data-route=""><i>▦</i><span>設備清單</span></a>
      <a href="#/overview" data-route="overview"><i>▤</i><span>借用總覽</span></a>
      <a href="#/my" data-route="my"><i>☰</i><span>我的借用</span></a>
      ${isAdmin() ? `<a href="#/admin" data-route="admin"><i>⚙</i><span>管理</span><em class="badge" id="admin-badge" hidden></em></a>` : ""}
    </nav>
    <div class="userbox">
      ${u.photo ? `<img src="${esc(u.photo)}" alt="" referrerpolicy="no-referrer">` : `<span class="avatar">${esc(u.name.slice(0, 1))}</span>`}
      <div class="userinfo"><b>${esc(u.name)}</b><small>${esc(u.email)}${store.role !== "teacher" ? ` · ${store.role === "super" ? "超級管理員" : "管理員"}` : ""}</small></div>
      <button class="btn btn-ghost btn-sm" id="logout">登出</button>
    </div>
  </header>
  ${DEMO_MODE ? `<div class="demo-bar">示範模式：資料只存在這台電腦的瀏覽器。設定好 Firebase 後就會變成正式系統。 <button class="link" id="demo-reset">重設示範資料</button></div>` : ""}
  <main id="main"></main>
  <footer class="foot">${esc(APP_NAME)}</footer>`;
  $("#logout").onclick = () => api.signOut();
  $("#demo-reset")?.addEventListener("click", () => {
    api.resetDemo();
    toast("示範資料已重設");
  });
}

function updateAdminBadge() {
  const el = $("#admin-badge");
  if (!el) return;
  const n = store.active.filter((b) => b.status === "pending" || b.status === "returning").length;
  el.hidden = n === 0;
  el.textContent = n;
}

async function renderLogin(message = "") {
  document.body.innerHTML = `
  <div class="login-wrap">
    <div class="login-card">
      <div class="login-mark" aria-hidden="true">
        <svg viewBox="0 0 32 32"><rect x="3" y="9" width="26" height="18" rx="4" fill="currentColor" opacity=".18"/><path d="M11 9V7a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2" stroke="currentColor" stroke-width="2.2" fill="none"/><rect x="3" y="9" width="26" height="18" rx="4" stroke="currentColor" stroke-width="2.2" fill="none"/><path d="M3 16h26" stroke="currentColor" stroke-width="2.2"/><rect x="13" y="14" width="6" height="4" rx="1" fill="currentColor"/></svg>
      </div>
      <h1>和仁國小<br><span>教務處設備借用平台</span></h1>
      <p class="muted">請使用學校 Google 帳號登入<br><small>（@chc.edu.tw 或 @hres.chc.edu.tw）</small></p>
      ${message ? `<div class="alert alert-error">${message}</div>` : ""}
      <div id="login-actions"></div>
    </div>
  </div>`;
  const box = $("#login-actions");
  if (DEMO_MODE) {
    box.innerHTML =
      `<p class="demo-note">示範模式：請選擇要模擬的身分</p>` +
      api.DEMO_USERS.map(
        (u, i) => `<button class="btn btn-block ${i === 0 ? "btn-primary" : ""}" data-i="${i}">${esc(u.name)}<small>${esc(u.email)}</small></button>`
      ).join("") +
      `<button class="btn btn-block btn-ghost" data-i="x">模擬非學校帳號（gmail.com）</button>`;
    box.onclick = (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      api.signIn(b.dataset.i === "x" ? { email: "someone@gmail.com", name: "外部使用者" } : api.DEMO_USERS[b.dataset.i]);
    };
  } else {
    box.innerHTML = `<button class="btn btn-google btn-block" id="g-login">
      <svg viewBox="0 0 48 48" width="20" height="20"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
      使用 Google 帳號登入</button>
      <p class="tiny muted">若在 LINE 或 Facebook 內開啟無法登入，請改用 Chrome / Safari 開啟。</p>`;
    $("#g-login").onclick = async () => {
      try {
        await api.signIn();
      } catch (err) {
        if (err.code === "auth/popup-closed-by-user" || err.code === "auth/cancelled-popup-request") return;
        const MSG = {
          "auth/unauthorized-domain": `這個網址（${esc(location.hostname)}）尚未加入 Firebase 的授權網域。<br>請管理員到 Firebase 主控台 → Authentication → 設定 → 授權網域，新增「${esc(location.hostname)}」。`,
          "auth/popup-blocked": "瀏覽器擋住了登入視窗，請允許此網站開啟彈出式視窗後再試一次。",
          "auth/operation-not-allowed": "Firebase 尚未啟用 Google 登入，請管理員到 Authentication → 登入方式 啟用 Google。",
          "auth/network-request-failed": "網路連線失敗，請檢查網路後再試一次。",
        };
        renderLogin(MSG[err.code] || `登入失敗：${esc(err.message)}`);
      }
    };
  }
}

// ---------- 啟動 ----------
let unsubs = [];
api.onAuth(async (user) => {
  unsubs.forEach((fn) => fn());
  unsubs = [];
  cleanups.forEach((fn) => fn());
  cleanups = [];
  store.user = null;
  if (!user) return renderLogin();
  if (!isAllowedEmail(user.email)) {
    await api.signOut();
    return renderLogin(`「${esc(user.email)}」不是學校帳號，請改用 @chc.edu.tw 或 @hres.chc.edu.tw 帳號登入。`);
  }
  store.user = user;
  store.ready = { equipment: false, active: false, admins: false };
  document.body.innerHTML = `<div class="loading">載入中…</div>`;

  const onErr = (err) => {
    console.error(err);
    toast(`讀取資料失敗：${errMsg(err)}`, "error");
  };
  let shellRole = null;
  const maybeStart = () => {
    if (!Object.values(store.ready).every(Boolean)) return;
    store.role = computeRole();
    if (shellRole !== store.role) {
      shellRole = store.role;
      renderShell();
      route();
    }
    updateAdminBadge();
    emit();
  };
  unsubs.push(
    api.watchAdmins((list) => {
      store.admins = list;
      store.ready.admins = true;
      maybeStart();
    }, onErr),
    api.watchEquipment((list) => {
      store.equipment = list.sort((a, b) =>
        (a.category || "").localeCompare(b.category || "", "zh-Hant") ||
        (a.code || "").localeCompare(b.code || "", "zh-Hant", { numeric: true })
      );
      store.ready.equipment = true;
      maybeStart();
    }, onErr),
    api.watchActiveBookings((list) => {
      store.active = list;
      store.ready.active = true;
      maybeStart();
    }, onErr)
  );
});

// 每分鐘更新一次畫面（讓「逾期」等依時間變化的狀態即時呈現）
setInterval(() => store.user && emit(), 60_000);
