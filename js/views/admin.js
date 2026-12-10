import { api, store, isSuper, equipmentById, isAllowedEmail } from "../app.js";
import {
  errMsg,
  esc, todayStr, addDays, startKey, isOverdue, STATUS, EQUIP_STATUS, WARN_ICON, openModal,
  toast, confirmDialog, compressImage, downloadFile, toCSV, rangeLabel, $$, defaultSemesters, termRanges, shortDate,
} from "../utils.js";
import { DEFAULT_CATEGORIES, SUPER_ADMINS, PERIODS, APP_NAME } from "../config.js";
import { bookingCard, bindBookingActions, equipmentImage, collapseSeries, clearSettingsCache } from "./shared.js";

const TABS = [
  ["todo", "待處理"],
  ["equipment", "設備管理"],
  ["records", "借用紀錄"],
  ["reports", "統計報表"],
  ["semester", "設定"],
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
  ({ todo: renderTodo, equipment: renderEquipment, records: renderRecords, reports: renderReports, semester: renderSemester, admins: renderAdmins }[tab] || renderTodo)(ctx, body, sub);
}

// ======================= 待處理 =======================
function renderTodo(ctx, body) {
  bindBookingActions(body, (id) => store.active.find((b) => b.id === id));
  const draw = () => {
    const t = todayStr();
    const by = (a, b) => startKey(a).localeCompare(startKey(b));
    const a = store.active;
    const groups = [
      ["待確認歸還", "", a.filter((b) => b.status === "returning")],
      [`${WARN_ICON} 逾期未還`, "已超過歸還時間，請聯絡借用人。", a.filter((b) => isOverdue(b))],
      ["待審核", "需要審核的設備申請。", a.filter((b) => b.status === "pending")],
      ["今天的預約", "老師到現場掃描 QR Code 即可領取。如有特殊狀況可以「取消預約」。", a.filter((b) => b.status === "approved" && b.startDate <= t)],
      ["借出中", "設備歸還時，掃描設備 QR Code 或按「確認歸還」。", a.filter((b) => b.status === "borrowed" && !isOverdue(b))],
      ["之後的預約", "每週固定的預約只顯示最近一次。", a.filter((b) => b.status === "approved" && b.startDate > t)],
    ];
    body.innerHTML = groups
      .map(([title, hint, list]) => `
        <section class="todo-group ${list.length ? "" : "is-empty"}">
          <h2 class="sec-title">${title} <span class="count">${list.length}</span></h2>
          ${hint && list.length ? `<p class="hint">${hint}</p>` : ""}
          <div class="blist">${collapseSeries(list.sort(by)).map((b) => bookingCard(b, { admin: true })).join("") || `<div class="empty small">沒有</div>`}</div>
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

// 標籤尺寸（mm）：格子固定、置中於 A4，雙面列印時正反面位置才會對齊
const LABEL_SIZES = {
  L: { name: "大（每頁 6 張，9×9 公分）", cols: 2, rows: 3, w: 90, h: 90 },
  M: { name: "中（每頁 12 張，6.2×6.6 公分）", cols: 3, rows: 4, w: 62, h: 66 },
  S: { name: "小（每頁 20 張，4.8×5.4 公分）", cols: 4, rows: 5, w: 48, h: 54 },
};
let qrPrefs = { sides: "single", flip: "long", size: "M" };

function printQR(list) {
  if (!list.length) return toast("沒有設備", "error");
  const { el, close } = openModal(`
    <h2>列印 QR Code 標籤</h2>
    <p class="modal-sub">共 ${list.length} 個設備</p>
    <form class="form">
      <fieldset class="radio-row">
        <legend>列印格式</legend>
        <label class="radio-card"><input type="radio" name="sides" value="single" ${qrPrefs.sides === "single" ? "checked" : ""}><span>單面<br><small class="muted">QR Code 和名稱印在同一面</small></span></label>
        <label class="radio-card"><input type="radio" name="sides" value="double" ${qrPrefs.sides === "double" ? "checked" : ""}><span>雙面<br><small class="muted">正面 QR Code、背面設備資料與使用說明</small></span></label>
      </fieldset>
      <fieldset class="radio-row flip-row">
        <legend>雙面翻頁方式（要和印表機設定相同）</legend>
        <label class="radio-card"><input type="radio" name="flip" value="long" ${qrPrefs.flip === "long" ? "checked" : ""}><span>長邊翻頁<br><small class="muted">一般預設，像翻書</small></span></label>
        <label class="radio-card"><input type="radio" name="flip" value="short" ${qrPrefs.flip === "short" ? "checked" : ""}><span>短邊翻頁<br><small class="muted">像翻月曆</small></span></label>
      </fieldset>
      <label>標籤大小<select name="size">${Object.entries(LABEL_SIZES).map(([k, v]) => `<option value="${k}" ${qrPrefs.size === k ? "selected" : ""}>${v.name}</option>`).join("")}</select></label>
      <p class="hint">列印時請在列印設定選擇：紙張 <b>A4</b>、縮放 <b>100%／實際大小</b>（不要「符合頁面大小」）、邊界 <b>無</b>，雙面時選擇與上面相同的翻頁方式。</p>
      <div class="modal-actions">
        <button type="button" class="btn" data-close>取消</button>
        <button class="btn btn-primary" type="submit">產生列印頁面</button>
      </div>
    </form>`);
  const form = el.querySelector("form");
  const sync = () => (el.querySelector(".flip-row").hidden = form.sides.value !== "double");
  form.addEventListener("change", sync);
  sync();
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    qrPrefs = { sides: form.sides.value, flip: form.flip.value, size: form.size.value };
    // 先開視窗（避免被瀏覽器當成彈出廣告擋掉），再寫入內容
    const w = window.open("", "_blank");
    if (!w) return toast("瀏覽器擋住了新視窗，請允許彈出視窗", "error");
    try {
      const qrcode = await loadQR();
      w.document.write(buildLabelPages(list, qrPrefs, qrcode));
      w.document.close();
      close();
    } catch (err) {
      w.close();
      toast(errMsg(err), "error");
    }
  });
}

function buildLabelPages(list, { sides, flip, size }, qrcode) {
  const L = LABEL_SIZES[size];
  const per = L.cols * L.rows;
  const left = (210 - L.cols * L.w) / 2;
  const top = (297 - L.rows * L.h) / 2;
  const qrSize = Math.round(Math.min(L.w, L.h) * (sides === "double" ? 0.72 : 0.6));
  const fs = L.w / 62; // 字體縮放
  const svg = (text) => {
    const qr = qrcode(0, "M");
    qr.addData(text);
    qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  };
  const site = `${location.origin}${location.pathname}`;
  const cell = (r, c, inner) =>
    `<div class="cell" style="left:${left + c * L.w}mm;top:${top + r * L.h}mm">${inner}</div>`;
  const front = (e) => sides === "double"
    ? `<div class="qr">${svg(scanUrl(e.id))}</div><div class="code">${esc(e.code)}</div><div class="cta">手機相機掃描・借用</div>`
    : `<div class="qr">${svg(scanUrl(e.id))}</div><b class="name">${esc(e.name)}</b><div class="code">${esc(e.code)}</div><div class="cta">手機相機掃描即可借用</div>`;
  const back = (e) => `
    <div class="back"><div class="school">和仁國小 教務處</div>
      <b class="name">${esc(e.name)}</b>
      <div class="code">${esc(e.code)}</div>
      ${e.location ? `<div class="meta">存放：${esc(e.location)}</div>` : ""}
      <ol class="howto"><li>借用：手機相機掃描正面 QR Code</li><li>預約：上設備借用平台</li><li>歸還：交給教務處掃描確認</li></ol>
    </div>`;
  // 格子外側的裁切記號（正反面位置相同）
  const marks = () => {
    let m = "";
    const xs = Array.from({ length: L.cols + 1 }, (_, i) => left + i * L.w);
    const ys = Array.from({ length: L.rows + 1 }, (_, i) => top + i * L.h);
    xs.forEach((x) => (m += `<i class="mk v" style="left:${x}mm;top:${top - 6}mm"></i><i class="mk v" style="left:${x}mm;top:${top + L.rows * L.h + 1}mm"></i>`));
    ys.forEach((y) => (m += `<i class="mk h" style="top:${y}mm;left:${left - 6}mm"></i><i class="mk h" style="top:${y}mm;left:${left + L.cols * L.w + 1}mm"></i>`));
    return m;
  };
  const pages = [];
  for (let i = 0; i < list.length; i += per) {
    const chunk = list.slice(i, i + per);
    const n = i / per + 1;
    pages.push(`<section class="page"><span class="pg">第 ${n} 頁${sides === "double" ? "・正面" : ""}</span>${marks()}${chunk
      .map((e, k) => cell(Math.floor(k / L.cols), k % L.cols, front(e))).join("")}</section>`);
    if (sides === "double") {
      // 背面位置鏡像：長邊翻頁 → 左右對調；短邊翻頁 → 上下對調
      pages.push(`<section class="page"><span class="pg">第 ${n} 頁・背面</span>${marks()}${chunk
        .map((e, k) => {
          const r = Math.floor(k / L.cols), c = k % L.cols;
          return flip === "long" ? cell(r, L.cols - 1 - c, back(e)) : cell(L.rows - 1 - r, c, back(e));
        }).join("")}</section>`);
    }
  }
  return `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><title>設備 QR Code 標籤</title>
  <style>
    @page { size: A4 portrait; margin: 0; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; font-family: "PingFang TC","Microsoft JhengHei","Noto Sans TC",sans-serif; color: #111; }
    body { background: #888; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .bar { position: sticky; top: 0; z-index: 5; background: #1f5f52; color: #fff; padding: 10px 16px; font-size: 14px; display: flex; gap: 14px; align-items: center; flex-wrap: wrap; }
    .bar button { font: inherit; font-weight: 700; padding: 8px 18px; border: 0; border-radius: 8px; background: #e8a33d; cursor: pointer; }
    .page { position: relative; width: 210mm; height: 297mm; margin: 10mm auto; background: #fff; overflow: hidden; box-shadow: 0 2px 12px rgba(0,0,0,.3); }
    .pg { position: absolute; right: 6mm; bottom: 3mm; font-size: 7pt; color: #aaa; }
    .cell { position: absolute; width: ${L.w}mm; height: ${L.h}mm; border: 0.2mm dashed #c8c8c8; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 2mm; gap: ${1 * fs}mm; overflow: hidden; }
    .qr svg { width: ${qrSize}mm; height: ${qrSize}mm; display: block; }
    .name { font-size: ${11 * fs}pt; line-height: 1.2; max-width: 100%; }
    .code { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: ${9.5 * fs}pt; letter-spacing: .05em; }
    .cta { font-size: ${7.5 * fs}pt; color: #1f5f52; font-weight: 700; }
    .back { display: flex; flex-direction: column; align-items: center; gap: ${1.2 * fs}mm; width: 100%; }
    .school { font-size: ${7.5 * fs}pt; color: #fff; background: #1f5f52; padding: .5mm 3mm; border-radius: 99px; }
    .back .name { font-size: ${12.5 * fs}pt; }
    .meta { font-size: ${7.5 * fs}pt; color: #444; }
    .howto { text-align: left; margin: ${1 * fs}mm 0 0; padding-left: 4.5mm; font-size: ${6.8 * fs}pt; line-height: 1.45; color: #333; }
    .mk { position: absolute; background: #555; }
    .mk.v { width: 0.2mm; height: 5mm; }
    .mk.h { height: 0.2mm; width: 5mm; }
    @media print {
      body { background: none; }
      .bar { display: none; }
      .page { margin: 0; box-shadow: none; break-after: page; }
      .page:last-child { break-after: auto; }
    }
  </style></head><body>
  <div class="bar"><button onclick="print()">列印</button>
    <span>${esc(APP_NAME)}・${list.length} 個設備・${pages.length} 頁・${sides === "double" ? `雙面（${flip === "long" ? "長邊" : "短邊"}翻頁）` : "單面"}</span>
    <span>列印設定：A4、縮放 100%（實際大小）、邊界「無」${sides === "double" ? `、雙面列印選「${flip === "long" ? "長邊" : "短邊"}翻頁」` : ""}</span>
    <span>QR Code 網址：${esc(site)}</span></div>
  ${pages.join("")}
  </body></html>`;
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
    filtered().forEach((b) => out.push([b.startDate, P(b.startPeriod), b.endDate, P(b.endPeriod), b.equipmentName, b.equipmentCode, b.borrowerName, b.userEmail, b.purpose, b.type === "scan" || b.type === "instant" ? "現場借用" : "預約", isOverdue(b) ? "逾期未還" : STATUS[b.status].label, b.returnCondition === "damaged" ? "損壞" : b.returnCondition === "normal" ? "正常" : "", b.damageNote || ""]));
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

// ======================= 設定（現場借出、學期日期） =======================
async function renderSemester(ctx, body) {
  body.innerHTML = `<div class="loading">載入中…</div>`;
  const [saved, general] = await Promise.all([
    api.getSettings("semesters").catch(() => null),
    api.getSettings("general").catch(() => null),
  ]);
  const sem = saved || defaultSemesters();
  const gen = { quickScan: false, ...(general || {}) };
  const draw = () => {
    const r = termRanges(sem);
    body.innerHTML = `
      <section class="card">
        <h2>現場借出</h2>
        <form class="form gen-form">
          <label class="switch-row"><input type="checkbox" name="quickScan" ${gen.quickScan ? "checked" : ""}>
            <span><b>老師掃描借出時不用填歸還時間</b><br>
            <small class="muted">開啟後，老師掃 QR Code 只要填姓名、用途，按「借出」即可。
            系統預設<b>本學期結束</b>前歸還（依下方學期日期）；如果之後已有別人預約，就要在那之前歸還。<br>借出期間其他老師無法預約這台設備，歸還後由管理員掃描確認即可再借。</small></span></label>
        </form>
      </section>
      <section class="card">
        <h2>學期日期</h2>
        <p class="hint">老師選「每週固定」或「長期借用」時，「本學期」「本學年」會用這裡的日期。每學年開始前請更新。
          ${saved ? "" : "<br><b>目前顯示的是系統預設日期，請確認後按「儲存」。</b>"}</p>
        <form class="form sem-form">
          <label>學年度名稱<input name="yearLabel" value="${esc(sem.yearLabel)}" maxlength="20"></label>
          <div class="grid2">
            <label>上學期 開始<input type="date" name="s1Start" value="${sem.s1Start}" required></label>
            <label>上學期 結束<input type="date" name="s1End" value="${sem.s1End}" required></label>
            <label>下學期 開始<input type="date" name="s2Start" value="${sem.s2Start}" required></label>
            <label>下學期 結束<input type="date" name="s2End" value="${sem.s2End}" required></label>
          </div>
          <p class="hint">以今天來看：本學期 = ${esc(r.term.label)}（至 ${esc(shortDate(r.term.end))}）；本學年至 ${esc(shortDate(r.year.end))}。</p>
          <div class="modal-actions"><button class="btn btn-primary">儲存</button></div>
        </form>
      </section>`;
    body.querySelector(".gen-form [name=quickScan]").addEventListener("change", async (e) => {
      const cb = e.target;
      cb.disabled = true;
      try {
        await api.saveSettings("general", { ...gen, quickScan: cb.checked });
        gen.quickScan = cb.checked;
        clearSettingsCache();
        toast(cb.checked ? "已開啟：掃描借出不用填歸還時間" : "已關閉：掃描借出需填預計歸還時間");
      } catch (err) {
        cb.checked = gen.quickScan;
        toast(`儲存失敗：${errMsg(err)}`, "error");
      }
      cb.disabled = false;
    });
    body.querySelector(".sem-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target;
      const data = { yearLabel: f.yearLabel.value.trim(), s1Start: f.s1Start.value, s1End: f.s1End.value, s2Start: f.s2Start.value, s2End: f.s2End.value };
      if (!(data.s1Start < data.s1End && data.s1End < data.s2Start && data.s2Start < data.s2End))
        return toast("日期順序不正確：上學期開始 < 上學期結束 < 下學期開始 < 下學期結束", "error");
      try {
        await api.saveSettings("semesters", data);
        Object.assign(sem, data);
        toast("學期日期已儲存");
        draw();
      } catch (err) {
        toast(`儲存失敗：${errMsg(err)}`, "error");
      }
    });
  };
  draw();
}
