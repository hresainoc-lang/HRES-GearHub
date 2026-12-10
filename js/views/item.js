import { store, isAdmin, equipmentById } from "../app.js";
import {
  esc, todayStr, addDays, parseDate, toDateStr, shortDate, slotKey, startKey, endKey,
  effectiveRange, equipmentLiveState, ACTIVE_STATUSES, STATUS, WARN_ICON, isOverdue,
  periodEndTime, rangeLabel, EQUIP_STATUS,
} from "../utils.js";
import { PERIODS } from "../config.js";
import { equipmentImage, openBookingForm } from "./shared.js";

const mondayOf = (s) => {
  const d = parseDate(s);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return toDateStr(d);
};

export function render(ctx, [id]) {
  const { main } = ctx;
  let week = mondayOf(todayStr());

  const draw = () => {
    const eq = equipmentById(id);
    if (!eq) {
      main.innerHTML = `<div class="empty">找不到這個設備。<a href="#/">回設備清單</a></div>`;
      return;
    }
    const s = equipmentLiveState(eq, store.active);
    const canBorrow = eq.status === "available";
    const freeNow = s.key === "available";
    const bookings = store.active.filter((b) => b.equipmentId === id && ACTIVE_STATUSES.includes(b.status));
    const upcoming = bookings.sort((a, b) => startKey(a).localeCompare(startKey(b)));

    const days = [0, 1, 2, 3, 4].map((i) => addDays(week, i));
    const t = todayStr();
    const now = new Date();
    const cell = (d, p) => {
      const k = slotKey(d, p.id);
      const b = bookings.find((x) => {
        const r = effectiveRange(x);
        return startKey(r) <= k && k <= endKey(r);
      });
      const past = periodEndTime(d, p.id) < now;
      if (b) {
        const od = isOverdue(b);
        return `<td class="slot busy ${od ? "st-overdue" : STATUS[b.status].cls}" title="${esc(b.borrowerName)}・${esc(b.purpose)}">${od ? WARN_ICON : ""}<span>${esc(b.borrowerName)}</span></td>`;
      }
      if (past || !canBorrow) return `<td class="slot past"></td>`;
      return `<td class="slot free"><button data-d="${d}" data-p="${p.id}" aria-label="預約 ${shortDate(d)} ${p.name}">＋</button></td>`;
    };

    main.innerHTML = `
      <a class="back" href="#/">← 設備清單</a>
      <section class="item-head">
        <div class="item-photo">${equipmentImage(eq, "big")}</div>
        <div class="item-info">
          <div class="eq-cat">${esc(eq.category || "其他")}${eq.requireApproval ? ` <span class="tag">需審核</span>` : ""}</div>
          <h1>${esc(eq.name)}</h1>
          <dl class="kv">
            <dt>編號</dt><dd>${esc(eq.code || "—")}</dd>
            ${eq.assetNo ? `<dt>財產編號</dt><dd>${esc(eq.assetNo)}</dd>` : ""}
            <dt>存放位置</dt><dd>${esc(eq.location || "—")}</dd>
            <dt>目前狀態</dt><dd><span class="pill ${s.cls}">${s.key === "overdue" ? WARN_ICON : ""}${s.label}</span>
              ${s.booking ? `<small class="muted">${esc(s.booking.borrowerName)}・${esc(rangeLabel(s.booking))}</small>` : ""}</dd>
            ${eq.note ? `<dt>備註</dt><dd>${esc(eq.note)}</dd>` : ""}
          </dl>
          <div class="item-actions">
            ${canBorrow
              ? `<button class="btn btn-primary btn-lg" data-instant ${freeNow ? "" : "disabled"}>立即借用</button>
                 <button class="btn btn-lg" data-reserve>預約借用</button>`
              : `<div class="alert">此設備目前${EQUIP_STATUS[eq.status].label}，暫停借用。</div>`}
            ${isAdmin() ? `<a class="btn btn-ghost" href="#/admin/equipment/${eq.id}">編輯設備</a>` : ""}
          </div>
          ${canBorrow && !freeNow ? `<p class="hint">設備現在無法立即借用，可以預約其他時段。</p>` : ""}
        </div>
      </section>

      <section class="card">
        <div class="week-head">
          <h2>本週借用狀況</h2>
          <div class="week-nav">
            <button class="btn btn-sm" data-w="-7">‹ 上週</button>
            <button class="btn btn-sm" data-w="0">本週</button>
            <button class="btn btn-sm" data-w="7">下週 ›</button>
          </div>
        </div>
        <p class="hint">點選「＋」可以直接預約該節次。</p>
        <div class="table-scroll">
          <table class="week">
            <thead><tr><th></th>${days.map((d) => `<th class="${d === t ? "today" : ""}">${shortDate(d)}</th>`).join("")}</tr></thead>
            <tbody>${PERIODS.map((p) => `<tr><th><b>${p.name}</b><small>${p.start}</small></th>${days.map((d) => cell(d, p)).join("")}</tr>`).join("")}</tbody>
          </table>
        </div>
      </section>

      <section class="card">
        <h2>接下來的借用</h2>
        ${upcoming.length
          ? `<ul class="simple-list">${upcoming.map((b) => `<li>${isOverdue(b) ? WARN_ICON : ""}<b>${esc(rangeLabel(b))}</b>　${esc(b.borrowerName)}・${esc(b.purpose)} <span class="pill ${isOverdue(b) ? "st-overdue" : STATUS[b.status].cls}">${isOverdue(b) ? "逾期未還" : STATUS[b.status].label}</span></li>`).join("")}</ul>`
          : `<p class="muted">目前沒有借用。</p>`}
      </section>`;

    main.querySelector("[data-instant]")?.addEventListener("click", () => openBookingForm(eq, { mode: "instant" }));
    main.querySelector("[data-reserve]")?.addEventListener("click", () => openBookingForm(eq, { mode: "reserve" }));
    main.querySelectorAll("[data-w]").forEach((b) =>
      b.addEventListener("click", () => {
        const n = Number(b.dataset.w);
        week = n === 0 ? mondayOf(todayStr()) : addDays(week, n);
        draw();
      })
    );
    main.querySelector(".week").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-d]");
      if (b) openBookingForm(eq, { mode: "reserve", date: b.dataset.d, period: Number(b.dataset.p) });
    });
  };
  ctx.onChange(draw);
  draw();
}
