// 掃描設備 QR Code 後的頁面：自動判斷要「借出」還是「歸還」
import { store, isAdmin, equipmentById } from "../app.js";
import { esc, todayStr, startKey, equipmentLiveState, WARN_ICON, rangeLabel, EQUIP_STATUS } from "../utils.js";
import { equipmentImage, openBookingForm, openReturnForm, bookingCard, bindBookingActions } from "./shared.js";

export function render(ctx, [id]) {
  const { main } = ctx;
  bindBookingActions(main, (bid) => store.active.find((b) => b.id === bid));

  const draw = () => {
    const eq = equipmentById(id);
    if (!eq) {
      main.innerHTML = `<div class="empty">找不到這個設備（QR Code 可能已失效）。<a href="#/">回設備清單</a></div>`;
      return;
    }
    const s = equipmentLiveState(eq, store.active);
    const list = store.active.filter((b) => b.equipmentId === id).sort((a, b) => startKey(a).localeCompare(startKey(b)));
    const t = todayStr();
    const me = store.user.email;

    let body = "";
    if (isAdmin()) {
      const ret = list.filter((b) => b.status === "returning" || b.status === "borrowed");
      const out = list.filter((b) => b.status === "approved" && b.startDate <= t);
      const pend = list.filter((b) => b.status === "pending" && b.startDate <= t);
      if (ret.length) {
        body += `<div class="scan-step"><h2>↩︎ 歸還確認</h2><div class="blist">${ret.map((b) => bookingCard(b, { admin: true })).join("")}</div></div>`;
      } else if (out.length || pend.length) {
        body += `<div class="scan-step"><h2>↪︎ 借出確認</h2><div class="blist">${[...pend, ...out].map((b) => bookingCard(b, { admin: true })).join("")}</div></div>`;
      } else {
        body += `<div class="scan-step ok"><h2>設備在架上</h2><p>目前沒有需要確認借出或歸還的紀錄。</p></div>`;
      }
      const later = list.filter((b) => !ret.includes(b) && !out.includes(b) && !pend.includes(b));
      if (later.length) body += `<details class="later"><summary>之後的預約（${later.length}）</summary><div class="blist">${later.map((b) => bookingCard(b, { admin: true })).join("")}</div></details>`;
      body += `<p class="center"><button class="btn" data-instant ${s.key === "available" ? "" : "disabled"}>以我的名義立即借用</button></p>`;
    } else {
      const myOut = list.find((b) => b.userEmail === me && b.status === "borrowed");
      const myRet = list.find((b) => b.userEmail === me && b.status === "returning");
      const myRes = list.find((b) => b.userEmail === me && ["approved", "pending"].includes(b.status) && b.startDate <= t);
      if (myOut) {
        body = `<div class="scan-step"><h2>你正在借用這個設備</h2><p>${esc(rangeLabel(myOut))}</p>
          <button class="btn btn-primary btn-xl" data-return="${myOut.id}">我要歸還</button></div>`;
      } else if (myRet) {
        body = `<div class="scan-step ok"><h2>已回報歸還</h2><p>請把設備放回教務處，等待管理員確認。</p></div>`;
      } else if (myRes) {
        body = `<div class="scan-step"><h2>${myRes.status === "pending" ? "你的申請還在審核中" : "你已預約這個設備"}</h2><p>${esc(rangeLabel(myRes))}</p>
          <p>${myRes.status === "pending" ? "請等待管理員核准。" : "請找教務處管理員確認借出（管理員掃這個 QR Code 就能確認）。"}</p></div>`;
      } else if (eq.status !== "available") {
        body = `<div class="scan-step warn"><h2>此設備${EQUIP_STATUS[eq.status].label}</h2><p>暫時無法借用。</p></div>`;
      } else if (s.key === "available") {
        body = `<div class="scan-step"><h2>設備可以借用</h2>
          <button class="btn btn-primary btn-xl" data-instant>立即借用</button>
          <p><button class="link" data-reserve>或預約其他時間</button></p></div>`;
      } else {
        body = `<div class="scan-step warn"><h2>${s.key === "overdue" ? WARN_ICON : ""}${esc(s.label)}</h2>
          <p>${s.booking ? `${esc(s.booking.borrowerName)}・${esc(rangeLabel(s.booking))}` : ""}</p>
          <button class="btn" data-reserve>預約其他時間</button></div>`;
      }
    }

    main.innerHTML = `
      <section class="scan-head">
        ${equipmentImage(eq, "thumb")}
        <div><div class="eq-cat">掃描設備</div><h1>${esc(eq.name)}</h1>
        <div class="eq-code">${esc(eq.code)}・<span class="pill ${s.cls}">${s.key === "overdue" ? WARN_ICON : ""}${s.label}</span></div></div>
      </section>
      ${body}
      <p class="center"><a href="#/item/${eq.id}">查看設備詳細與借用時段 →</a></p>`;

    main.querySelector("[data-instant]")?.addEventListener("click", () => openBookingForm(eq, { mode: "instant" }));
    main.querySelector("[data-reserve]")?.addEventListener("click", () => openBookingForm(eq, { mode: "reserve" }));
    main.querySelector("[data-return]")?.addEventListener("click", (e) =>
      openReturnForm(store.active.find((b) => b.id === e.target.dataset.return))
    );
  };
  ctx.onChange(draw);
  draw();
}
