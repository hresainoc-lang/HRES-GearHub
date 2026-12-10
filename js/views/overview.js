import { api, store } from "../app.js";
import {
  esc, todayStr, addDays, shortDate, slotKey, startKey, endKey, effectiveRange,
  equipmentLiveState, STATUS, WARN_ICON, isOverdue, rangeLabel, isWeekend,
} from "../utils.js";
import { PERIODS } from "../config.js";

let date = todayStr();
let cat = "";

export function render(ctx) {
  const { main } = ctx;
  let history = [];
  let loadedFor = null;

  main.innerHTML = `
    <section class="page-head">
      <div><h1>借用總覽</h1><p class="muted">一眼看出每個設備每一節的借用情形。</p></div>
    </section>
    <div class="overdue-box" hidden></div>
    <div class="toolbar">
      <div class="date-nav">
        <button class="btn btn-sm" data-d="-1">‹</button>
        <input type="date" class="date-input" value="${date}">
        <button class="btn btn-sm" data-d="1">›</button>
        <button class="btn btn-sm" data-d="0">今天</button>
      </div>
      <select class="cat-select"></select>
    </div>
    <div class="legend">
      <span><i class="sw st-pending"></i>待審核</span>
      <span><i class="sw st-approved"></i>已預約</span>
      <span><i class="sw st-borrowed"></i>借出中</span>
      <span><i class="sw st-returning"></i>待確認歸還</span>
      <span><i class="sw st-returned"></i>已歸還</span>
      <span>${WARN_ICON}逾期未還</span>
    </div>
    <div class="card table-card"><div class="table-scroll"><table class="overview"></table></div></div>`;

  const table = main.querySelector(".overview");
  const catSel = main.querySelector(".cat-select");
  const odBox = main.querySelector(".overdue-box");

  const load = async () => {
    const d = date;
    if (loadedFor === d) return;
    loadedFor = d;
    try {
      history = d < todayStr() ? await api.getBookingsByStartRange(addDays(d, -31), d) : [];
    } catch (err) {
      history = [];
      console.error(err);
    }
    if (d === date) draw();
  };

  const draw = () => {
    main.querySelector(".date-input").value = date;
    const cats = [...new Set(store.equipment.map((e) => e.category || "其他"))];
    catSel.innerHTML = `<option value="">全部分類</option>` + cats.map((c) => `<option ${c === cat ? "selected" : ""}>${esc(c)}</option>`).join("");

    // 逾期清單
    const od = store.active.filter((b) => isOverdue(b));
    odBox.hidden = !od.length;
    odBox.innerHTML = `${WARN_ICON}<div><b>逾期未還 ${od.length} 件</b><br>${od.map((b) => `${esc(b.equipmentName)}（${esc(b.borrowerName)}，應於 ${esc(shortDate(b.endDate))} ${esc(PERIODS[b.endPeriod].name)} 歸還）`).join("<br>")}</div>`;

    const merged = new Map();
    [...history, ...store.active].forEach((b) => merged.set(b.id, b));
    const list = [...merged.values()].filter((b) => !["cancelled", "rejected"].includes(b.status));

    const eqs = store.equipment.filter((e) => e.status !== "disabled" && (!cat || (e.category || "其他") === cat));
    const head = `<thead><tr><th class="sticky">設備</th>${PERIODS.map((p) => `<th><b>${p.name}</b><small>${p.start}</small></th>`).join("")}</tr></thead>`;
    const rows = eqs.map((e) => {
      const s = equipmentLiveState(e, store.active);
      const mine = list.filter((b) => b.equipmentId === e.id);
      let cells = "";
      for (let i = 0; i < PERIODS.length; i++) {
        const k = slotKey(date, PERIODS[i].id);
        const b = mine.find((x) => {
          const r = effectiveRange(x);
          return startKey(r) <= k && k <= endKey(r);
        });
        if (!b) {
          cells += `<td class="slot ${e.status !== "available" ? "off" : ""}"></td>`;
          continue;
        }
        // 合併連續相同借用的格子
        let span = 1;
        while (i + span < PERIODS.length) {
          const k2 = slotKey(date, PERIODS[i + span].id);
          const r = effectiveRange(b);
          if (startKey(r) <= k2 && k2 <= endKey(r)) span++;
          else break;
        }
        const odd = isOverdue(b);
        cells += `<td colspan="${span}" class="slot busy ${odd ? "st-overdue" : STATUS[b.status].cls}" title="${esc(b.borrowerName)}・${esc(b.purpose)}・${esc(rangeLabel(b))}">
          <div class="bar">${odd ? WARN_ICON : ""}<b>${esc(b.borrowerName)}</b><small>${esc(b.purpose)}</small></div></td>`;
        i += span - 1;
      }
      return `<tr><th class="sticky"><a href="#/item/${e.id}">${s.key === "overdue" ? WARN_ICON : ""}${esc(e.name)}</a><small>${esc(e.code)}${e.status !== "available" ? `・${e.status === "maintenance" ? "維修中" : "停用"}` : ""}</small></th>${cells}</tr>`;
    });
    table.innerHTML = head + `<tbody>${rows.join("") || `<tr><td colspan="${PERIODS.length + 1}" class="empty">沒有設備</td></tr>`}</tbody>`;
    table.closest(".card").classList.toggle("weekend", isWeekend(date));
  };

  main.querySelectorAll("[data-d]").forEach((b) =>
    b.addEventListener("click", () => {
      const n = Number(b.dataset.d);
      date = n === 0 ? todayStr() : addDays(date, n);
      draw();
      load();
    })
  );
  main.querySelector(".date-input").addEventListener("change", (e) => {
    if (!e.target.value) return;
    date = e.target.value;
    draw();
    load();
  });
  catSel.addEventListener("change", () => {
    cat = catSel.value;
    draw();
  });
  ctx.onChange(draw);
  draw();
  load();
}
