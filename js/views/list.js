import { store } from "../app.js";
import { esc, equipmentLiveState, WARN_ICON, rangeLabel } from "../utils.js";
import { equipmentImage } from "./shared.js";

let filter = { cat: "", q: "", onlyFree: false };

export function render(ctx) {
  const { main } = ctx;
  main.innerHTML = `
    <section class="page-head">
      <div>
        <h1>設備清單</h1>
        <p class="muted">點選設備查看可借時段並借用。</p>
      </div>
      <div class="legend-inline">${WARN_ICON}<span>= 逾期未還</span></div>
    </section>
    <div class="toolbar">
      <input class="search" type="search" placeholder="搜尋名稱、編號、存放位置…" value="${esc(filter.q)}">
      <label class="check"><input type="checkbox" class="only-free" ${filter.onlyFree ? "checked" : ""}> 只顯示現在可借</label>
    </div>
    <div class="chips"></div>
    <div class="eq-grid"></div>`;

  const chips = main.querySelector(".chips");
  const grid = main.querySelector(".eq-grid");

  const draw = () => {
    const cats = [...new Set(store.equipment.filter((e) => e.status !== "disabled").map((e) => e.category || "其他"))];
    chips.innerHTML = ["", ...cats]
      .map((c) => `<button class="chip ${filter.cat === c ? "on" : ""}" data-cat="${esc(c)}">${c ? esc(c) : "全部"}</button>`)
      .join("");
    const q = filter.q.trim().toLowerCase();
    const items = store.equipment
      .filter((e) => e.status !== "disabled")
      .filter((e) => !filter.cat || (e.category || "其他") === filter.cat)
      .filter((e) => !q || [e.name, e.code, e.location, e.category, e.assetNo].some((v) => String(v || "").toLowerCase().includes(q)))
      .map((e) => ({ e, s: equipmentLiveState(e, store.active) }))
      .filter(({ s }) => !filter.onlyFree || s.key === "available");
    if (!store.equipment.length) {
      grid.innerHTML = `<div class="empty">目前還沒有任何設備。${location.hash.includes("admin") ? "" : "請管理員到「管理 → 設備管理」新增。"}</div>`;
      return;
    }
    grid.innerHTML = items.length
      ? items
          .map(
            ({ e, s }) => `
        <a class="eq-card" href="#/item/${e.id}">
          <div class="eq-photo">${equipmentImage(e)}${s.key === "overdue" ? `<span class="overdue-flag">${WARN_ICON}</span>` : ""}</div>
          <div class="eq-body">
            <div class="eq-cat">${esc(e.category || "其他")}${e.requireApproval ? ` <span class="tag">需審核</span>` : ""}</div>
            <h3>${esc(e.name)}</h3>
            <div class="eq-code">${esc(e.code)}${e.location ? ` ・ ${esc(e.location)}` : ""}</div>
            <div class="eq-state"><span class="pill ${s.cls}">${s.key === "overdue" ? WARN_ICON : ""}${s.label}</span>
              ${s.booking && ["borrowed", "overdue", "returning", "reserved"].includes(s.key) ? `<small class="muted">${esc(s.booking.borrowerName)}・至 ${esc(rangeLabel({ ...s.booking, startDate: s.booking.endDate, startPeriod: s.booking.endPeriod }))}</small>` : ""}
            </div>
          </div>
        </a>`
          )
          .join("")
      : `<div class="empty">沒有符合條件的設備</div>`;
  };

  main.querySelector(".search").addEventListener("input", (e) => {
    filter.q = e.target.value;
    draw();
  });
  main.querySelector(".only-free").addEventListener("change", (e) => {
    filter.onlyFree = e.target.checked;
    draw();
  });
  chips.addEventListener("click", (e) => {
    const c = e.target.closest("[data-cat]");
    if (!c) return;
    filter.cat = c.dataset.cat;
    draw();
  });
  ctx.onChange(draw);
  draw();
}
