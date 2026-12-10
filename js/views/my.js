import { api, store } from "../app.js";
import { startKey, ACTIVE_STATUSES } from "../utils.js";
import { bookingCard, bindBookingActions, collapseSeries } from "./shared.js";

export function render(ctx) {
  const { main } = ctx;
  let mine = [];
  main.innerHTML = `
    <section class="page-head"><div><h1>我的借用</h1><p class="muted">查看或取消自己的預約與借用。</p></div></section>
    <h2 class="sec-title">進行中</h2><div class="blist" id="cur"></div>
    <h2 class="sec-title">歷史紀錄</h2><div class="blist" id="hist"></div>`;
  const draw = () => {
    const cur = collapseSeries(mine.filter((b) => ACTIVE_STATUSES.includes(b.status)).sort((a, b) => startKey(a).localeCompare(startKey(b))));
    const hist = mine.filter((b) => !ACTIVE_STATUSES.includes(b.status)).sort((a, b) => startKey(b).localeCompare(startKey(a))).slice(0, 50);
    main.querySelector("#cur").innerHTML = cur.map((b) => bookingCard(b)).join("") || `<div class="empty">目前沒有進行中的借用。<a href="#/">去借設備</a></div>`;
    main.querySelector("#hist").innerHTML = hist.map((b) => bookingCard(b)).join("") || `<div class="empty">尚無紀錄</div>`;
  };
  bindBookingActions(main, (id) => mine.find((b) => b.id === id));
  const unsub = api.watchMyBookings(store.user.email, (list) => {
    mine = list;
    draw();
  }, (err) => console.error(err));
  ctx.onLeave(unsub);
  ctx.onChange(draw); // 逾期狀態依時間更新
}
