// 掃描設備 QR Code 後的頁面
// 老師：現場借出（或領取自己的預約）；管理員：確認歸還
import { store, isAdmin, equipmentById } from "../app.js";
import { esc, todayStr, startKey, equipmentLiveState, WARN_ICON, rangeLabel, EQUIP_STATUS, toast, errMsg, isOverdue } from "../utils.js";
import {
  equipmentImage, openBookingForm, openReturnForm, bookingCard, bindBookingActions,
  blockingNow, pickupReservation,
} from "./shared.js";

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
    const out = list.find((b) => b.status === "borrowed" || b.status === "returning");

    let body = "";
    if (isAdmin() && out) {
      // 管理員掃描借出中的設備 → 確認歸還
      body = `<div class="scan-step"><h2>↩︎ 確認歸還</h2>
        <div class="blist">${bookingCard(out, { admin: true })}</div>
        <button class="btn btn-primary btn-xl" data-admin-return="${out.id}">確認歸還</button></div>`;
    } else if (out) {
      const mine = out.userEmail === me;
      body = mine
        ? `<div class="scan-step ok"><h2>你正在借用這個設備</h2><p>${esc(rangeLabel(out))}</p>
             <p>歸還時請把設備交給<b>管理員掃描</b>確認歸還。</p></div>`
        : `<div class="scan-step warn"><h2>${isOverdue(out) ? WARN_ICON : ""}借出中，無法借出</h2>
             <p>${esc(out.borrowerName)}・${esc(rangeLabel(out))}</p></div>`;
    } else if (eq.status !== "available") {
      body = `<div class="scan-step warn"><h2>此設備${EQUIP_STATUS[eq.status].label}</h2><p>暫時無法借用。</p></div>`;
    } else {
      // 我自己今天（或已開始）的預約 → 直接領取
      const myRes = list.find((b) => b.userEmail === me && ["approved", "pending"].includes(b.status) && b.startDate <= t);
      const block = blockingNow(eq, myRes?.id);
      if (myRes && myRes.status === "pending") {
        body = `<div class="scan-step warn"><h2>你的預約還在審核中</h2><p>${esc(rangeLabel(myRes))}</p><p>請等管理員核准後再領取。</p></div>`;
      } else if (myRes) {
        body = `<div class="scan-step"><h2>你已預約這個設備</h2><p>${esc(rangeLabel(myRes))}</p>
          <button class="btn btn-primary btn-xl" data-pickup="${myRes.id}">領取（借出）</button></div>`;
      } else if (block) {
        body = `<div class="scan-step warn"><h2>已被預約，無法借出</h2>
          <p>${esc(block.borrowerName)}・${esc(rangeLabel(block))}</p>
          <p><a href="#/item/${eq.id}">查看其他可預約的時段 →</a></p></div>`;
      } else {
        const next = list.find((b) => ["approved", "pending"].includes(b.status) && b.startDate === t);
        body = `<div class="scan-step"><h2>設備可以借用</h2>
          ${next ? `<p class="hint">提醒：今天 ${esc(rangeLabel(next))} 已有人預約，請在那之前歸還。</p>` : ""}
          <button class="btn btn-primary btn-xl" data-borrow>借出</button></div>`;
      }
      if (isAdmin()) {
        const pending = list.filter((b) => ["approved", "pending"].includes(b.status));
        if (pending.length)
          body += `<details class="later"><summary>這個設備的預約（${pending.length}）</summary><div class="blist">${pending.map((b) => bookingCard(b, { admin: true })).join("")}</div></details>`;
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

    main.querySelector("[data-borrow]")?.addEventListener("click", () => openBookingForm(eq, { mode: "scan" }));
    main.querySelector("[data-admin-return]")?.addEventListener("click", (e) =>
      openReturnForm(store.active.find((b) => b.id === e.target.dataset.adminReturn), { asAdmin: true })
    );
    main.querySelector("[data-pickup]")?.addEventListener("click", async (e) => {
      e.target.disabled = true;
      try {
        await pickupReservation(store.active.find((b) => b.id === e.target.dataset.pickup));
        toast("借出成功！歸還時請交給管理員掃描確認");
      } catch (err) {
        toast(errMsg(err), "error");
        e.target.disabled = false;
      }
    });
  };
  ctx.onChange(draw);
  draw();
}
