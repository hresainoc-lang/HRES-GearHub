import { PERIODS } from "./config.js";

// ---------- 日期與節次 ----------
const pad = (n) => String(n).padStart(2, "0");
export const toDateStr = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayStr = () => toDateStr(new Date());
export const parseDate = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (s, n) => {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
};
const WEEK = ["日", "一", "二", "三", "四", "五", "六"];
export const weekday = (s) => WEEK[parseDate(s).getDay()];
export const shortDate = (s) => {
  const d = parseDate(s);
  return `${d.getMonth() + 1}/${d.getDate()}(${WEEK[d.getDay()]})`;
};
export const isWeekend = (s) => [0, 6].includes(parseDate(s).getDay());

/** 可比較的時段字串，例如 2026-12-15#3 */
export const slotKey = (date, p) => `${date}#${p}`;
export const startKey = (b) => slotKey(b.startDate, b.startPeriod);
export const endKey = (b) => slotKey(b.endDate, b.endPeriod);

const atTime = (date, hhmm) => {
  const d = parseDate(date);
  const [h, m] = hhmm.split(":").map(Number);
  d.setHours(h, m, 0, 0);
  return d;
};
export const periodStartTime = (date, p) => atTime(date, PERIODS[p].start);
export const periodEndTime = (date, p) => atTime(date, PERIODS[p].end);

/** 現在所在（或下一個）節次；放學後回傳最後一節 */
export function currentPeriod(now = new Date()) {
  const date = toDateStr(now);
  for (const p of PERIODS) {
    if (now < periodEndTime(date, p.id)) return p.id;
  }
  return PERIODS[PERIODS.length - 1].id;
}
/** 現在時間對應的時段 key（用來判斷「現在是否在使用中」） */
export const nowKey = () => slotKey(todayStr(), currentPeriod());

export const periodName = (p) => PERIODS[p]?.name ?? "";

export function rangeLabel(b, { withTime = false } = {}) {
  const t = (p, which) =>
    withTime ? `（${PERIODS[p][which]}）` : "";
  if (b.startDate === b.endDate) {
    if (b.startPeriod === b.endPeriod)
      return `${shortDate(b.startDate)} ${periodName(b.startPeriod)}${t(b.startPeriod, "start")}`;
    return `${shortDate(b.startDate)} ${periodName(b.startPeriod)} ～ ${periodName(b.endPeriod)}`;
  }
  return `${shortDate(b.startDate)} ${periodName(b.startPeriod)} ～ ${shortDate(b.endDate)} ${periodName(b.endPeriod)}`;
}

export const overlaps = (a, b) =>
  startKey(a) <= endKey(b) && startKey(b) <= endKey(a);

// ---------- 借用狀態 ----------
export const STATUS = {
  pending: { label: "待審核", cls: "st-pending" },
  approved: { label: "已預約・待領取", cls: "st-approved" },
  borrowed: { label: "借出中", cls: "st-borrowed" },
  returning: { label: "已歸還・待確認", cls: "st-returning" },
  returned: { label: "已歸還", cls: "st-returned" },
  rejected: { label: "未核准", cls: "st-rejected" },
  cancelled: { label: "已取消", cls: "st-cancelled" },
};
/** 會佔用設備時段的狀態 */
export const ACTIVE_STATUSES = ["pending", "approved", "borrowed", "returning"];

export const EQUIP_STATUS = {
  available: { label: "可借用", cls: "eq-available" },
  maintenance: { label: "維修中", cls: "eq-maintenance" },
  disabled: { label: "停用", cls: "eq-disabled" },
};

/** 借出中且已超過歸還時間 */
export const isOverdue = (b, now = new Date()) =>
  b.status === "borrowed" && now > periodEndTime(b.endDate, b.endPeriod);

/**
 * 判斷佔用區間：借出中 / 待確認歸還 的設備在管理員確認歸還前都視為佔用，
 * 所以若已超過原定歸還時間，佔用區間延長到「現在」。
 */
export function effectiveRange(b) {
  if (b.status === "borrowed" || b.status === "returning") {
    const nk = nowKey();
    if (endKey(b) < nk) {
      const [d, p] = nk.split("#");
      return { ...b, endDate: d, endPeriod: Number(p) };
    }
  }
  return b;
}

/** 找出與 candidate 衝突的借用 */
export function findConflicts(candidate, bookings) {
  return bookings
    .filter(
    (b) =>
      b.id !== candidate.id &&
      b.equipmentId === candidate.equipmentId &&
      ACTIVE_STATUSES.includes(b.status) &&
      overlaps(candidate, effectiveRange(b))
    )
    .sort((a, b) => startKey(a).localeCompare(startKey(b)));
}

/** 設備目前的顯示狀態 */
export function equipmentLiveState(eq, bookings) {
  if (eq.status !== "available") return { key: eq.status, ...EQUIP_STATUS[eq.status] };
  const mine = bookings.filter(
    (b) => b.equipmentId === eq.id && ACTIVE_STATUSES.includes(b.status)
  );
  const overdue = mine.find((b) => isOverdue(b));
  if (overdue) return { key: "overdue", label: "逾期未還", cls: "st-overdue", booking: overdue };
  const out = mine.find((b) => b.status === "borrowed");
  if (out) return { key: "borrowed", label: "借出中", cls: "st-borrowed", booking: out };
  const ret = mine.find((b) => b.status === "returning");
  if (ret) return { key: "returning", label: "待確認歸還", cls: "st-returning", booking: ret };
  const nk = nowKey();
  const nowRes = mine.find((b) => startKey(b) <= nk && nk <= endKey(b));
  if (nowRes) return { key: "reserved", label: "已被預約", cls: "st-approved", booking: nowRes };
  return { key: "available", label: "可借用", cls: "eq-available" };
}

// ---------- HTML / UI 小工具 ----------
export const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const WARN_ICON = `<svg class="warn-icon" viewBox="0 0 24 24" aria-label="逾期警示" role="img"><path d="M12 2 1 21h22L12 2z" fill="#d92d20"/><path d="M12 9v5" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="17.4" r="1.4" fill="#fff"/></svg>`;

export function toast(msg, type = "ok") {
  let box = $("#toasts");
  if (!box) {
    box = document.createElement("div");
    box.id = "toasts";
    document.body.appendChild(box);
  }
  const el = document.createElement("div");
  el.className = `toast toast-${type}`;
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => el.classList.add("hide"), 3200);
  setTimeout(() => el.remove(), 3700);
}

/** 開啟對話框；回傳 { el, close } */
export function openModal(html, { wide = false, onClose } = {}) {
  const wrap = document.createElement("div");
  wrap.className = "modal-backdrop";
  wrap.innerHTML = `<div class="modal ${wide ? "modal-wide" : ""}" role="dialog" aria-modal="true">
    <button class="modal-x" aria-label="關閉">×</button>${html}</div>`;
  document.body.appendChild(wrap);
  document.body.classList.add("no-scroll");
  const close = () => {
    wrap.remove();
    if (!$(".modal-backdrop")) document.body.classList.remove("no-scroll");
    onClose?.();
  };
  wrap.addEventListener("click", (e) => {
    if (e.target === wrap || e.target.closest(".modal-x") || e.target.closest("[data-close]")) close();
  });
  return { el: wrap.querySelector(".modal"), close };
}

export function confirmDialog(message, { okText = "確定", danger = false } = {}) {
  return new Promise((resolve) => {
    let done = false;
    const { el, close } = openModal(
      `<p class="confirm-msg">${esc(message)}</p>
       <div class="modal-actions">
         <button class="btn" data-close>取消</button>
         <button class="btn ${danger ? "btn-danger" : "btn-primary"}" data-ok>${esc(okText)}</button>
       </div>`,
      { onClose: () => !done && resolve(false) }
    );
    el.querySelector("[data-ok]").onclick = () => {
      done = true;
      close();
      resolve(true);
    };
  });
}

export const periodOptions = (selected) =>
  PERIODS.map(
    (p) =>
      `<option value="${p.id}" ${Number(selected) === p.id ? "selected" : ""}>${p.name}（${p.start}–${p.end}）</option>`
  ).join("");

/** 把圖片檔壓縮成 JPEG dataURL（存在 Firestore，不需要 Firebase Storage 付費方案） */
export function compressImage(file, maxSize = 640, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => reject(new Error("無法讀取圖片"));
    img.src = url;
  });
}

export function downloadFile(name, content, mime = "text/csv;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export const toCSV = (rows) =>
  "﻿" +
  rows
    .map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\r\n");

export const fmtTime = (ts) => {
  if (!ts) return "";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** 把 Firebase 錯誤轉成看得懂的中文 */
export function errMsg(err) {
  const code = err?.code || "";
  if (code === "permission-denied" || /insufficient permissions/i.test(err?.message))
    return "沒有權限（若您是管理員，請確認 Firebase 的安全規則已更新為最新版並發布）";
  if (code === "unavailable") return "無法連線到資料庫，請檢查網路";
  if (code === "failed-precondition") return "資料庫尚未建立或設定不完整";
  return err?.message || String(err);
}

// ---------- 學期 ----------
/** 台灣學年度預設日期（管理員可在「管理 → 學期設定」修改） */
export function defaultSemesters(today = todayStr()) {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  const startYear = m >= 8 ? y : y - 1; // 8 月起算新學年
  return {
    yearLabel: `${startYear - 1911} 學年度`,
    s1Start: `${startYear}-08-30`,
    s1End: `${startYear + 1}-01-20`,
    s2Start: `${startYear + 1}-02-11`,
    s2End: `${startYear + 1}-06-30`,
  };
}

/** 依今天判斷：本學期、本學年的起訖（都從今天起算） */
export function termRanges(sem, today = todayStr()) {
  const inS1 = today <= sem.s1End;
  const termEnd = inS1 ? sem.s1End : sem.s2End;
  const termStart = inS1 ? sem.s1Start : sem.s2Start;
  return {
    term: { label: `${sem.yearLabel}${inS1 ? "上" : "下"}學期`, start: today > termStart ? today : termStart, end: termEnd },
    year: { label: sem.yearLabel, start: today > sem.s1Start ? today : sem.s1Start, end: sem.s2End },
  };
}

/** 列出 from～to 之間符合星期幾（0=日…6=六）的日期 */
export function datesByWeekday(from, to, weekdays) {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) if (weekdays.includes(parseDate(d).getDay())) out.push(d);
  return out;
}
