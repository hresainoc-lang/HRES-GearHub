import { api, store, isSuper, equipmentById, isAllowedEmail } from "../app.js";
import {
  errMsg,
  esc, todayStr, addDays, startKey, isOverdue, STATUS, EQUIP_STATUS, WARN_ICON, openModal,
  toast, confirmDialog, compressImage, downloadFile, toCSV, rangeLabel, $$,
} from "../utils.js";
import { DEFAULT_CATEGORIES, SUPER_ADMINS, PERIODS, APP_NAME } from "../config.js";
import { bookingCard, bindBookingActions, equipmentImage } from "./shared.js";

const TABS = [
  ["todo", "待處理"],
  ["equipment", "設備管理"],
  ["records", "借用紀錄"],
  ["reports", "統計報表"],
  ["admins", "管理員"],
];

export function render(ctx, [tab = "todo", sub]) {
  const { main } = ctx;
  main.innerHTML = `
    <section class="page-head"><div><h1>管理</h1></div></section>
    <nav class="tabs">${TABS.filter(([k]) => k !== "admins" || isSuper())
      .map(([k, l]) => `<a href="#/admin/${k}" class="${k === tab ? "on" : ""}">${l}${k === "todo" ? ` <em class="badge" id="todo-badge" hidden></em>` : ""}</a>`)
      .join("")}</nav>
    <div class="tab-body"></div>`;
  const body = main.querySelector(".tab-body");
  const badge = () => {
    const n = store.active.filter((b) => b.status === "pending" || b.status === "returning").length;
    const el = main.querySelector("#todo-badge");
    el.hidden = !n;
    el.textContent = n;
  };
  ctx.onChange(badge);
  badge();
  ({ todo: renderTodo, equipment: renderEquipment, records: renderRecords, reports: renderReports, admins: renderAdmins }[tab] || renderTodo)(ctx, body, sub);
}

// ======================= 待處理 =======================
function renderTodo(ctx, body) {
  bindBookingActions(body, (id) => store.active.find((b) => b.id === id));
  const draw = () => {
    const t = todayStr();
    const by = (a, b) => startKey(a).localeCompare(startKey(b));
    const a = store.active;
    const groups = [
      ["待確認歸還", "老師已回報歸還，請檢查設備後確認。", a.filter((b) => b.status === "returning")],
      [`${WARN_ICON} 逾期未還`, "已超過歸還時間，請聯絡借用人。", a.filter((b) => isOverdue(b))],
      ["待審核", "需要審核的設備申請。", a.filter((b) => b.status === "pending")],
      ["今天待借出", "已預約、今天（或更早）開始，等老師來領取時按「確認借出」。", a.filter((b) => b.status === "approved" && b.startDate <= t)],
      ["借出中", "", a.filter((b) => b.status === "borrowed" && !isOverdue(b))],
      ["之後的預約", "", a.filter((b) => b.status === "approved" && b.startDate > t)],
    ];
    body.innerHTML = groups
      .map(([title, hint, list]) => `
        <section class="todo-group ${list.length ? "" : "is-empty"}">
          <h2 class="sec-title">${title} <span class="count">${list.length}</span></h2>
          ${hint && list.length ? `<p class="hint">${hint}</p>` : ""}
          <div class="blist">${list.sort(by).map((b) => bookingCard(b, { admin: true })).join("") || `<div class="empty small">沒有</div>`}</div>
        </section>`)
      .join("");
  };
  ctx.onChange(draw);
  draw();
}

// ======================= 設備管理 =======================
function renderEquipment(ctx, body, editId) {
  let q = "";
  let selected = new Set();
  body.innerHTML = `
    <div class="toolbar">
      <button class="btn btn-primary" data-new>＋ 新增設備</button>
      <button class="btn" data-import>匯入 Excel / CSV</button>
      <a class="btn btn-ghost" href="templates/equipment-template.xlsx" download>下載匯入範本</a>
      <button class="btn" data-qr>列印 QR Code</button>
      <input class="search" type="search" placeholder="搜尋…">
    </div>
    <div class="card table-card"><div class="table-scroll"><table class="data eq-table"></table></div></div>`;
  const table = body.querySelector("table");
  const draw = () => {
    const list = store.equipment.filter((e) =>
      !q || [e.name, e.code, e.category, e.location, e.assetNo].some((v) => String(v || "").toLowerCase().includes(q))
    );
    table.innerHTML = `<thead><tr>
        <th><input type="checkbox" data-all aria-label="全選"></th><th>照片</th><th>名稱</th><th>編號</th><th>分類</th><th>存放位置</th><th>狀態</th><th>需審核</th><th></th>
      </tr></thead><tbody>${list.map((e) => `
      <tr data-id="${e.id}">
        <td><input type="checkbox" data-sel ${selected.has(e.id) ? "checked" : ""} aria-label="選取"></td>
        <td>${equipmentImage(e, "tiny")}</td>
        <td><a href="#/item/${e.id}">${esc(e.name)}</a>${e.note ? `<br><small class="muted">${esc(e.note)}</small>` : ""}</td>
        <td class="mono">${esc(e.code)}${e.assetNo ? `<br><small class="muted">${esc(e.assetNo)}</small>` : ""}</td>
        <td>${esc(e.category)}</td>
        <td>${esc(e.location)}</td>
        <td><select data-status class="mini">${Object.entries(EQUIP_STATUS).map(([k, v]) => `<option value="${k}" ${e.status === k ? "selected" : ""}>${v.label}</option>`).join("")}</select></td>
        <td><label class="switch"><input type="checkbox" data-approval ${e.requireApproval ? "checked" : ""}><span></span></label></td>
        <td class="nowrap"><button class="btn btn-sm" data-edit>編輯</button> <button class="btn btn-sm btn-ghost" data-oneqr>QR</button></td>
      </tr>`).join("") || `<tr><td colspan="9" class="empty">尚無設備，請按「新增設備」或「匯入 Excel」。</td></tr>`}</tbody>`;
  };
  body.querySelector(".search").addEventListener("input", (e) => {
    q = e.target.value.trim().toLowerCase();
    draw();
  });
  body.addEventListener("click", (e) => {
    const row = e.target.closest("tr[data-id]");
    if (e.target.closest("[data-new]")) openEquipmentForm();
    else if (e.target.closest("[data-import]")) openImport();
    else if (e.target.closest("[data-qr]")) {
      const ids = selected.size ? [...selected] : store.equipment.map((x) => x.id);
      printQR(ids.map(equipmentById).filter(Boolean));
    } else if (row && e.target.closest("[data-edit]")) openEquipmentForm(equipmentById(row.dataset.id));
    else if (row && e.target.closest("[data-oneqr]")) printQR([equipmentById(row.dataset.id)]);
  });
  body.addEventListener("change", async (e) => {
    const row = e.target.closest("tr[data-id]");
    if (e.target.matches("[data-all]")) {
      selected = e.target.checked ? new Set(store.equipment.map((x) => x.id)) : new Set();
      $$("[data-sel]", table).forEach((c) => (c.checked = e.target.checked));
      return;
    }
    if (!row) return;
    const id = row.dataset.id;
    try {
      if (e.target.matches("[data-sel]")) e.target.checked ? selected.add(id) : selected.delete(id);
      else if (e.target.matches("[data-status]")) {
        await api.updateEquipment(id, { status: e.target.value });
        toast("狀態已更新");
      } else if (e.target.matches("[data-approval]")) {
        await api.updateEquipment(id, { requireApproval: e.target.checked });
        toast(e.target.checked ? "已設為需要審核" : "已設為不需審核");
      }
    } catch (err) {
      toast(`更新失敗：${errMsg(err)}`, "error");
    }
  });
  ctx.onChange(draw);
  draw();
  if (editId && equipmentById(editId)) openEquipmentForm(equipmentById(editId));
}

function openEquipmentForm(eq) {
  const isNew = !eq;
  eq = eq || { status: "available", requireApproval: false };
  const cats = [...new Set([...DEFAULT_CATEGORIES, ...store.equipment.map((e) => e.category).filter(Boolean)])];
  let photo = eq.photo || "";
  const { el, close } = openModal(`
    <h2>${isNew ? "新增設備" : "編輯設備"}</h2>
    <form class="form">
      <div class="photo-edit">
        <div class="photo-preview">${photo ? `<img src="${esc(photo)}" alt="">` : `<span>尚無照片</span>`}</div>
        <div>
          <label class="btn btn-sm">選擇照片<input type="file" accept="image/*" hidden data-file></label>
          <button type="button" class="btn btn-sm btn-ghost" data-clear-photo>移除照片</button>
          <p class="hint">手機可直接拍照。照片會自動縮小後儲存。</p>
        </div>
      </div>
      <label>名稱 *<input name="name" required maxlength="60" value="${esc(eq.name)}" placeholder="例如：平板車 A（iPad 30台）"></label>
      <div class="grid2">
        <label>分類 *<input name="category" required list="cat-list" value="${esc(eq.category)}"><datalist id="cat-list">${cats.map((c) => `<option value="${esc(c)}">`).join("")}</datalist></label>
        <label>編號 *<input name="code" required maxlength="30" value="${esc(eq.code)}" placeholder="例如：TAB-CART-A"></label>
        <label>財產編號<input name="assetNo" maxlength="40" value="${esc(eq.assetNo)}"></label>
        <label>存放位置<input name="location" maxlength="40" value="${esc(eq.location)}"></label>
        <label>狀態<select name="status">${Object.entries(EQUIP_STATUS).map(([k, v]) => `<option value="${k}" ${eq.status === k ? "selected" : ""}>${v.label}</option>`).join("")}</select></label>
        <label class="check pad-top"><input type="checkbox" name="requireApproval" ${eq.requireApproval ? "checked" : ""}> 借用需要管理員審核</label>
      </div>
      <label>備註<textarea name="note" rows="2" maxlength="300">${esc(eq.note)}</textarea></label>
      <div class="modal-actions">
        ${isNew ? "" : `<button type="button" class="btn btn-danger-ghost left" data-del>刪除設備</button>`}
        <button type="button" class="btn" data-close>取消</button>
        <button class="btn btn-primary" type="submit">儲存</button>
      </div>
    </form>`);
  const form = el.querySelector("form");
  const preview = el.querySelector(".photo-preview");
  el.querySelector("[data-file]").addEventListener("change", async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      photo = await compressImage(f);
      preview.innerHTML = `<img src="${photo}" alt="">`;
    } catch (err) {
      toast(err.message, "error");
    }
  });
  el.querySelector("[data-clear-photo]").onclick = () => {
    photo = "";
    preview.innerHTML = `<span>尚無照片</span>`;
  };
  el.querySelector("[data-del]")?.addEventListener("click", async () => {
    const active = store.active.filter((b) => b.equipmentId === eq.id);
    const msg = active.length
      ? `這個設備還有 ${active.length} 筆進行中的借用，確定要刪除嗎？（建議改成「停用」）`
      : `確定刪除「${eq.name}」？借用紀錄會保留。`;
    if (!(await confirmDialog(msg, { okText: "刪除", danger: true }))) return;
    await api.deleteEquipment(eq.id);
    close();
    toast("已刪除");
  });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = {
      name: form.name.value.trim(),
      category: form.category.value.trim(),
      code: form.code.value.trim(),
      assetNo: form.assetNo.value.trim(),
      location: form.location.value.trim(),
      status: form.status.value,
      requireApproval: form.requireApproval.checked,
      note: form.note.value.trim(),
      photo,
    };
    if (!data.name || !data.category || !data.code) return toast("名稱、分類、編號為必填", "error");
    if (store.equipment.some((x) => x.code === data.code && x.id !== eq.id)) return toast(`編號「${data.code}」已經有其他設備使用`, "error");
    try {
      if (isNew) await api.addEquipment(data);
      else await api.updateEquipment(eq.id, data);
      close();
      toast("已儲存");
    } catch (err) {
      toast(`儲存失敗：${errMsg(err)}`, "error");
    }
  });
}

// ---------- 匯入 ----------
const COLS = {
  名稱: "name", 分類: "category", 編號: "code", 財產編號: "assetNo", 存放位置: "location",
  狀態: "status", 需要審核: "requireApproval", 備註: "note", 照片網址: "photo",
};
const STATUS_IN = { 可借: "available", 可借用: "available", 維修中: "maintenance", 維修: "maintenance", 停用: "disabled" };

async function openImport() {
  const { el, close } = openModal(`
    <h2>匯入設備清單</h2>
    <ol class="steps-mini">
      <li>先<a href="templates/equipment-template.xlsx" download>下載匯入範本（Excel）</a>，照欄位填好。</li>
      <li>選擇填好的檔案（.xlsx 或 .csv）。</li>
      <li>確認預覽沒問題後按「匯入」。編號重複的設備會更新資料。</li>
    </ol>
    <input type="file" accept=".xlsx,.xls,.csv" data-file>
    <div class="import-preview"></div>
    <div class="modal-actions"><button class="btn" data-close>取消</button><button class="btn btn-primary" data-go disabled>匯入</button></div>`, { wide: true });
  let rows = [];
  el.querySelector("[data-file]").addEventListener("change", async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const XLSX = await import("https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs");
      const wb = XLSX.read(await f.arrayBuffer());
      const sheet = wb.Sheets["設備清單"] || wb.Sheets[wb.SheetNames[0]];
      const raw = XLSX.utils.sheet_to_json(sheet, { defval: "" });
      rows = raw
        .map((r) => {
          const o = {};
          for (const [k, v] of Object.entries(r)) {
            const key = COLS[String(k).replace(/[*＊\s]/g, "")];
            if (key) o[key] = String(v).trim();
          }
          return o;
        })
        .filter((o) => o.name || o.code);
      const errors = [];
      const seen = new Set();
      rows.forEach((o, i) => {
        o.status = STATUS_IN[o.status] || "available";
        o.requireApproval = ["是", "要", "Y", "y", "yes", "TRUE", "true", "1"].includes(o.requireApproval);
        o.category = o.category || "其他";
        if (!o.name || !o.code) errors.push(`第 ${i + 2} 列：名稱與編號為必填`);
        if (seen.has(o.code)) errors.push(`第 ${i + 2} 列：編號「${o.code}」在檔案中重複`);
        seen.add(o.code);
        o._exists = store.equipment.find((x) => x.code === o.code);
      });
      el.querySelector(".import-preview").innerHTML = `
        ${errors.length ? `<div class="alert alert-error">${errors.map(esc).join("<br>")}</div>` : ""}
        <p>共 ${rows.length} 筆（新增 ${rows.filter((r) => !r._exists).length}、更新 ${rows.filter((r) => r._exists).length}）</p>
        <div class="table-scroll"><table class="data small"><thead><tr><th></th><th>名稱</th><th>分類</th><th>編號</th><th>財產編號</th><th>位置</th><th>狀態</th><th>審核</th></tr></thead>
        <tbody>${rows.map((r) => `<tr><td>${r._exists ? "更新" : "新增"}</td><td>${esc(r.name)}</td><td>${esc(r.category)}</td><td>${esc(r.code)}</td><td>${esc(r.assetNo)}</td><td>${esc(r.location)}</td><td>${EQUIP_STATUS[r.status].label}</td><td>${r.requireApproval ? "是" : "否"}</td></tr>`).join("")}</tbody></table></div>`;
      el.querySelector("[data-go]").disabled = !!errors.length || !rows.length;
    } catch (err) {
      console.error(err);
      toast(`讀取檔案失敗：${errMsg(err)}`, "error");
    }
  });
  el.querySelector("[data-go]").addEventListener("click", async (e) => {
    e.target.disabled = true;
    try {
      const clean = (r) => {
        const { _exists, ...o } = r;
        o.assetNo ??= "";
        o.location ??= "";
        o.note ??= "";
        if (!o.photo) delete o.photo;
        return o;
      };
      const news = rows.filter((r) => !r._exists).map((r) => ({ photo: "", ...clean(r) }));
      if (news.length) await api.addEquipmentBatch(news);
      for (const r of rows.filter((r) => r._exists)) await api.updateEquipment(r._exists.id, clean(r));
      close();
      toast(`匯入完成：${rows.length} 筆`);
    } catch (err) {
      toast(`匯入失敗：${errMsg(err)}`, "error");
      e.target.disabled = false;
    }
  });
}

// ---------- QR Code ----------
let qrLib;
function loadQR() {
  if (window.qrcode) return Promise.resolve(window.qrcode);
  qrLib ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js";
    s.onload = () => resolve(window.qrcode);
    s.onerror = () => reject(new Error("無法載入 QR Code 元件"));
    document.head.appendChild(s);
  });
  return qrLib;
}
// 加上 openExternalBrowser=1：用 LINE 掃描時會自動改用手機瀏覽器開啟
export const scanUrl = (id) =>
  `${location.origin}${location.pathname}?${new URLSearchParams(location.search).has("demo") ? "demo=1&" : ""}openExternalBrowser=1#/scan/${id}`;

async function printQR(list) {
  if (!list.length) return toast("沒有設備", "error");
  const qrcode = await loadQR();
  const svg = (text) => {
    const qr = qrcode(0, "M");
    qr.addData(text);
    qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  };
  const labels = list.map((e) => `
    <div class="label">${svg(scanUrl(e.id))}
      <div class="t"><b>${esc(e.name)}</b><span>${esc(e.code)}</span><small>掃描即可借用／歸還</small></div>
    </div>`).join("");
  const w = window.open("", "_blank");
  if (!w) return toast("瀏覽器擋住了新視窗，請允許彈出視窗", "error");
  w.document.write(`<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><title>設備 QR Code</title>
    <style>
      body{font-family:"PingFang TC","Microsoft JhengHei",sans-serif;margin:0;padding:12mm}
      .bar{margin-bottom:8mm;display:flex;gap:12px;align-items:center}
      .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6mm}
      .label{border:1px dashed #999;border-radius:3mm;padding:4mm;display:flex;flex-direction:column;align-items:center;break-inside:avoid;text-align:center}
      .label svg{width:38mm;height:38mm}
      .t{display:flex;flex-direction:column;gap:1mm;margin-top:2mm}
      .t b{font-size:12pt}.t span{font-family:monospace;font-size:10pt}.t small{font-size:8pt;color:#555}
      @media print{.bar{display:none}body{padding:8mm}}
    </style></head><body>
    <div class="bar"><button onclick="print()">列印</button><span>${esc(APP_NAME)}・共 ${list.length} 張（建議用 A4 貼紙列印後剪下貼在設備上）</span></div>
    <div class="grid">${labels}</div></body></html>`);
  w.document.close();
}

// ======================= 借用紀錄 =======================
function renderRecords(ctx, body) {
  const t = todayStr();
  let from = t.slice(0, 8) + "01";
  let to = addDays(t, 60);
  let status = "";
  let q = "";
  let rows = [];
  body.innerHTML = `
    <div class="toolbar wrap">
      <label class="inline">從 <input type="date" data-from value="${from}"></label>
      <label class="inline">到 <input type="date" data-to value="${to}"></label>
      <select data-status><option value="">全部狀態</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}<option value="overdue">逾期未還</option></select>
      <input class="search" type="search" placeholder="搜尋設備、借用人、用途…">
      <button class="btn" data-export>匯出 Excel (CSV)</button>
    </div>
    <p class="hint">依「借用開始日期」查詢。</p>
    <div class="card table-card"><div class="table-scroll"><table class="data"></table></div></div>`;
  const table = body.querySelector("table");
  const filtered = () =>
    rows
      .filter((b) => !status || (status === "overdue" ? isOverdue(b) : b.status === status))
      .filter((b) => !q || [b.equipmentName, b.equipmentCode, b.borrowerName, b.userEmail, b.purpose].some((v) => String(v || "").toLowerCase().includes(q)))
      .sort((a, b) => startKey(b).localeCompare(startKey(a)));
  const draw = () => {
    const list = filtered();
    table.innerHTML = `<thead><tr><th>借用時間</th><th>設備</th><th>借用人</th><th>用途</th><th>狀態</th><th>歸還狀況</th></tr></thead>
      <tbody>${list.map((b) => `<tr>
        <td class="nowrap">${esc(rangeLabel(b))}</td>
        <td>${esc(b.equipmentName)}<br><small class="muted mono">${esc(b.equipmentCode)}</small></td>
        <td>${esc(b.borrowerName)}<br><small class="muted">${esc(b.userEmail)}</small></td>
        <td>${esc(b.purpose)}</td>
        <td>${isOverdue(b) ? `<span class="pill st-overdue">${WARN_ICON}逾期未還</span>` : `<span class="pill ${STATUS[b.status].cls}">${STATUS[b.status].label}</span>`}</td>
        <td>${b.returnCondition === "damaged" ? `<b class="danger">損壞</b> ${esc(b.damageNote)}` : b.returnCondition === "normal" ? "正常" : ""}</td>
      </tr>`).join("") || `<tr><td colspan="6" class="empty">沒有資料</td></tr>`}</tbody>`;
  };
  const load = async () => {
    table.innerHTML = `<tbody><tr><td class="empty">載入中…</td></tr></tbody>`;
    try {
      rows = await api.getBookingsByStartRange(from, to);
    } catch (err) {
      toast(`讀取失敗：${errMsg(err)}`, "error");
      rows = [];
    }
    draw();
  };
  body.querySelector("[data-from]").addEventListener("change", (e) => { from = e.target.value; load(); });
  body.querySelector("[data-to]").addEventListener("change", (e) => { to = e.target.value; load(); });
  body.querySelector("[data-status]").addEventListener("change", (e) => { status = e.target.value; draw(); });
  body.querySelector(".search").addEventListener("input", (e) => { q = e.target.value.trim().toLowerCase(); draw(); });
  body.querySelector("[data-export]").addEventListener("click", () => {
    const P = (p) => PERIODS[p]?.name;
    const out = [["開始日期", "開始節次", "歸還日期", "歸還節次", "設備", "編號", "借用人", "帳號", "用途", "類型", "狀態", "歸還狀況", "損壞說明"]];
    filtered().forEach((b) => out.push([b.startDate, P(b.startPeriod), b.endDate, P(b.endPeriod), b.equipmentName, b.equipmentCode, b.borrowerName, b.userEmail, b.purpose, b.type === "instant" ? "立即借用" : "預約", isOverdue(b) ? "逾期未還" : STATUS[b.status].label, b.returnCondition === "damaged" ? "損壞" : b.returnCondition === "normal" ? "正常" : "", b.damageNote || ""]));
    downloadFile(`借用紀錄_${from}_${to}.csv`, toCSV(out));
  });
  load();
}

// ======================= 統計報表 =======================
function renderReports(ctx, body) {
  const t = todayStr();
  let month = t.slice(0, 7);
  const COUNTED = ["borrowed", "returning", "returned"]; // 實際有借出的才算
  body.innerHTML = `
    <div class="toolbar"><label class="inline">月份 <input type="month" data-month value="${month}"></label>
      <button class="btn" data-export>匯出本月統計 (CSV)</button></div>
    <div class="report-grid">
      <section class="card"><h2>近 12 個月借用次數</h2><p class="hint">只計算實際借出的紀錄（不含取消、未核准、未領取）。</p><div class="chart" data-months></div></section>
      <section class="card"><h2 data-top-title></h2><div data-top></div></section>
      <section class="card"><h2 data-cat-title></h2><div data-cats></div></section>
    </div>`;
  let all = [];
  const monthsBack = (n) => {
    const [y, m] = t.slice(0, 7).split("-").map(Number);
    const d = new Date(y, m - 1 - n, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  };
  const bars = (items, unit = "次") => {
    const max = Math.max(1, ...items.map((i) => i.v));
    return `<div class="hbars">${items.map((i) => `
      <div class="hbar" title="${esc(i.k)}：${i.v} ${unit}"><span class="hbar-k">${esc(i.k)}</span>
      <span class="hbar-track"><span class="hbar-fill" style="width:${(i.v / max) * 100}%"></span></span><span class="hbar-v">${i.v}</span></div>`).join("") || `<p class="muted">本月沒有資料</p>`}</div>`;
  };
  const draw = () => {
    const done = all.filter((b) => COUNTED.includes(b.status));
    // 近 12 個月
    const months = Array.from({ length: 12 }, (_, i) => monthsBack(11 - i));
    const counts = months.map((m) => done.filter((b) => b.startDate.startsWith(m)).length);
    const max = Math.max(1, ...counts);
    body.querySelector("[data-months]").innerHTML = `<div class="vbars">${months.map((m, i) => `
      <div class="vbar ${m === month ? "on" : ""}" title="${m}：${counts[i]} 次">
        <span class="vbar-v">${counts[i] || ""}</span>
        <span class="vbar-col"><span class="vbar-fill" style="height:${(counts[i] / max) * 100}%"></span></span>
        <span class="vbar-k">${Number(m.slice(5))}月</span></div>`).join("")}</div>`;
    // 本月最常被借
    const inMonth = done.filter((b) => b.startDate.startsWith(month));
    const tally = (keyFn) => {
      const map = new Map();
      inMonth.forEach((b) => map.set(keyFn(b), (map.get(keyFn(b)) || 0) + 1));
      return [...map].map(([k, v]) => ({ k, v })).sort((a, b) => b.v - a.v);
    };
    const [yy, mm] = month.split("-");
    body.querySelector("[data-top-title]").textContent = `${yy} 年 ${Number(mm)} 月 最常被借的設備（共 ${inMonth.length} 次）`;
    body.querySelector("[data-top]").innerHTML = bars(tally((b) => `${b.equipmentName}`).slice(0, 10));
    body.querySelector("[data-cat-title]").textContent = `${Number(mm)} 月 各分類借用次數`;
    body.querySelector("[data-cats]").innerHTML = bars(tally((b) => equipmentById(b.equipmentId)?.category || "（已刪除）"));
  };
  const load = async () => {
    try {
      all = await api.getBookingsByStartRange(monthsBack(11) + "-01", month > t.slice(0, 7) ? month + "-31" : t.slice(0, 7) + "-31");
      if (month < monthsBack(11)) all = all.concat(await api.getBookingsByStartRange(month + "-01", month + "-31"));
    } catch (err) {
      toast(`讀取失敗：${errMsg(err)}`, "error");
    }
    draw();
  };
  body.querySelector("[data-month]").addEventListener("change", (e) => {
    month = e.target.value || t.slice(0, 7);
    load();
  });
  body.querySelector("[data-export]").addEventListener("click", () => {
    const inMonth = all.filter((b) => COUNTED.includes(b.status) && b.startDate.startsWith(month));
    const map = new Map();
    inMonth.forEach((b) => map.set(b.equipmentId, { n: (map.get(b.equipmentId)?.n || 0) + 1, b }));
    const out = [["設備", "編號", "分類", "借用次數"]];
    [...map.values()].sort((a, b) => b.n - a.n).forEach(({ n, b }) => out.push([b.equipmentName, b.equipmentCode, equipmentById(b.equipmentId)?.category || "", n]));
    out.push([], ["合計", "", "", inMonth.length]);
    downloadFile(`借用統計_${month}.csv`, toCSV(out));
  });
  load();
}

// ======================= 管理員 =======================
function renderAdmins(ctx, body) {
  if (!isSuper()) {
    body.innerHTML = `<div class="empty">只有超級管理員可以設定。</div>`;
    return;
  }
  const draw = () => {
    body.innerHTML = `
      <section class="card">
        <h2>超級管理員</h2>
        <p class="hint">超級管理員寫在程式設定檔（js/config.js 與 firestore.rules），可以指定管理員。</p>
        <ul class="simple-list">${SUPER_ADMINS.map((e) => `<li class="mono">${esc(e)}</li>`).join("")}</ul>
      </section>
      <section class="card">
        <h2>管理員</h2>
        <p class="hint">管理員可以管理設備、審核、確認借出與歸還。</p>
        <form class="inline-form" data-add>
          <input name="email" type="email" required placeholder="帳號 email，例如 xxx@hres.chc.edu.tw">
          <input name="name" placeholder="姓名 / 職稱（選填）">
          <button class="btn btn-primary">新增</button>
        </form>
        <table class="data"><thead><tr><th>Email</th><th>姓名</th><th></th></tr></thead><tbody>
        ${store.admins.map((a) => `<tr><td class="mono">${esc(a.email)}</td><td>${esc(a.name)}</td><td><button class="btn btn-sm btn-danger-ghost" data-rm="${esc(a.email)}">移除</button></td></tr>`).join("") || `<tr><td colspan="3" class="empty">尚未設定管理員</td></tr>`}
        </tbody></table>
      </section>`;
    body.querySelector("[data-add]").addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = e.target.email.value.trim().toLowerCase();
      if (!isAllowedEmail(email)) return toast("只能新增 @chc.edu.tw 或 @hres.chc.edu.tw 帳號", "error");
      try {
        await api.addAdmin(email, e.target.name.value.trim());
        toast("已新增管理員");
      } catch (err) {
        toast(`新增失敗：${errMsg(err)}`, "error");
      }
    });
    body.querySelectorAll("[data-rm]").forEach((b) =>
      b.addEventListener("click", async () => {
        if (!(await confirmDialog(`移除管理員 ${b.dataset.rm}？`, { danger: true, okText: "移除" }))) return;
        await api.removeAdmin(b.dataset.rm);
        toast("已移除");
      })
    );
  };
  ctx.onChange(draw);
  draw();
}
