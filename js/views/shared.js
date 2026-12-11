// 多個頁面共用的元件：借用表單、歸還回報、設備圖片
import { api, store, isAdmin } from "../app.js";
import {
  errMsg,
  esc, openModal, toast, todayStr, currentPeriod, periodOptions, findConflicts,
  rangeLabel, startKey, endKey, slotKey, STATUS, isOverdue, WARN_ICON, fmtTime,
  periodEndTime, nowKey, confirmDialog, shortDate, defaultSemesters, termRanges, datesByWeekday, parseDate, toDateStr,
} from "../utils.js";
import { PERIODS } from "../config.js";

const CAT_ICON = {
  平板車: `<path d="M8 10h32v22H8z" fill="none" stroke="currentColor" stroke-width="2.5" rx="2"/><path d="M12 14h24v14H12z" fill="currentColor" opacity=".2"/><circle cx="14" cy="38" r="3" fill="currentColor"/><circle cx="34" cy="38" r="3" fill="currentColor"/><path d="M10 32v3h28v-3" stroke="currentColor" stroke-width="2.5" fill="none"/>`,
  相機: `<path d="M8 16h8l3-4h10l3 4h8v20H8z" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><circle cx="24" cy="25" r="6.5" fill="currentColor" opacity=".2" stroke="currentColor" stroke-width="2.5"/>`,
  麥克風: `<rect x="18" y="6" width="12" height="22" rx="6" fill="currentColor" opacity=".2" stroke="currentColor" stroke-width="2.5"/><path d="M12 22a12 12 0 0 0 24 0M24 34v8M17 42h14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>`,
  手提式擴大機: `<rect x="9" y="12" width="30" height="28" rx="4" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="24" cy="28" r="7" fill="currentColor" opacity=".2" stroke="currentColor" stroke-width="2.5"/><path d="M17 12V8h14v4" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="15" cy="17" r="1.6" fill="currentColor"/>`,
};
const DEFAULT_ICON = `<rect x="8" y="14" width="32" height="24" rx="4" fill="currentColor" opacity=".2" stroke="currentColor" stroke-width="2.5"/><path d="M18 14v-4h12v4" fill="none" stroke="currentColor" stroke-width="2.5"/>`;

export function equipmentImage(eq, cls = "") {
  if (eq.photo) return `<img class="eq-img ${cls}" src="${esc(eq.photo)}" alt="${esc(eq.name)}" loading="lazy">`;
  return `<div class="eq-img eq-img-ph ${cls}"><svg viewBox="0 0 48 48">${CAT_ICON[eq.category] || DEFAULT_ICON}</svg></div>`;
}

export const statusPill = (b) => {
  if (isOverdue(b)) return `<span class="pill st-overdue">${WARN_ICON}逾期未還</span>`;
  const s = STATUS[b.status];
  return `<span class="pill ${s.cls}">${s.label}</span>`;
};

// 系統設定（快取，管理員修改後清除）
let generalCache = null;
export const getGeneralSettings = () =>
  (generalCache ||= api.getSettings("general").then((v) => ({ quickScan: false, ...(v || {}) })).catch(() => ({ quickScan: false })));
export const clearSettingsCache = () => { generalCache = null; };

/**
 * 借用表單
 * @param eq 設備
 * @param opts.mode "reserve"（網站上事先預約）| "scan"（現場掃 QR Code 直接借出）
 */
export async function openBookingForm(eq, { mode = "reserve", date, period } = {}) {
  const scan = mode === "scan";
  // 掃描借出：管理員可設定「不用填歸還時間」
  const quick = scan && (await getGeneralSettings()).quickScan;
  const t = todayStr();
  const cp = currentPeriod();
  const init = scan
    ? { startDate: t, startPeriod: cp, endDate: t, endPeriod: latestFreeEnd(eq.id, t, cp) }
    : { startDate: date || t, startPeriod: period ?? (date && date !== t ? 1 : cp), endDate: date || t, endPeriod: period ?? (date && date !== t ? 1 : cp) };
  // 免填歸還時間：預設學期末歸還；之後若有別人的預約，就到那之前
  let quickCut = null;
  if (quick) {
    const sem = (await api.getSettings("semesters").catch(() => null)) || defaultSemesters();
    const r = termRanges(sem, t);
    let endDate = [r.term.end, r.year.end].find((d) => d >= t) || t;
    let endPeriod = PERIODS.length - 1;
    if (periodEndTime(endDate, endPeriod) < new Date()) { endDate = nextSchoolDay(t); endPeriod = 0; }
    const now = slotKey(t, cp);
    const target = slotKey(endDate, endPeriod);
    quickCut = store.active
      .filter((b) => b.equipmentId === eq.id && startKey(b) > now && startKey(b) <= target)
      .sort((a, b) => startKey(a).localeCompare(startKey(b)))[0] || null;
    if (quickCut) {
      if (quickCut.startPeriod > 0) { endDate = quickCut.startDate; endPeriod = quickCut.startPeriod - 1; }
      else { endDate = prevDay(quickCut.startDate); endPeriod = PERIODS.length - 1; }
    }
    Object.assign(init, { endDate, endPeriod });
  }

  const { el, close } = openModal(`
    <h2>${scan ? "借出設備" : "預約借用"}</h2>
    <p class="modal-sub">${esc(eq.name)} <span class="code">${esc(eq.code)}</span></p>
    ${scan ? "" : planSeg("once")}
    <form class="form" novalidate>
      ${scan
        ? `<p class="scan-from">借出時間：<b>${esc(shortDate(t))} ${esc(PERIODS[cp].name)}</b>（現在）</p>
           <input type="hidden" name="startDate" value="${t}"><input type="hidden" name="startPeriod" value="${cp}">`
        : ""}
      ${quick
        ? `<input type="hidden" name="endDate" value="${init.endDate}"><input type="hidden" name="endPeriod" value="${init.endPeriod}">
           <p class="scan-from">請於 <b>${esc(shortDate(init.endDate))} ${esc(PERIODS[init.endPeriod].name)}結束前（${esc(PERIODS[init.endPeriod].end)}）</b>歸還${
             quickCut ? `<br><small class="muted">${esc(shortDate(quickCut.startDate))} ${esc(PERIODS[quickCut.startPeriod].name)}起已有其他老師預約</small>` : ""}</p>`
        : ""}
      ${quick ? "" : `<div class="grid2">
        ${scan ? "" : `<label>開始日期<input type="date" name="startDate" required min="${t}" value="${init.startDate}"></label>
        <label>開始節次<select name="startPeriod">${periodOptions(init.startPeriod)}</select></label>`}
        <label>${scan ? "預計歸還日期" : "歸還日期"}<input type="date" name="endDate" required min="${t}" value="${init.endDate}"></label>
        <label>${scan ? "預計歸還節次" : "歸還節次"}<select name="endPeriod">${periodOptions(init.endPeriod)}</select></label>
      </div>`}
      <label>借用人姓名<input name="borrowerName" required maxlength="30" value="${esc(store.user.name.replace(/\s*(老師|（.*）)$/, ""))}"></label>
      ${scan ? "" : `<label>用途<input name="purpose" required maxlength="100" placeholder="例如：五年三班 自然課分組活動"></label>`}
      <div class="conflict" hidden></div>
      <p class="hint">${scan
        ? "按下「借出」後即完成借用，請直接把設備帶走。歸還時請交給管理員掃描確認。"
        : `${eq.requireApproval ? "此設備需要管理員審核，核准後才算預約成功。" : "送出後即完成預約。"}使用當天請到現場掃描設備上的 QR Code 領取。`}</p>
      <div class="modal-actions">
        <button type="button" class="btn" data-close>取消</button>
        <button class="btn btn-primary" type="submit">${scan ? "借出" : "送出預約"}</button>
      </div>
    </form>`);

  bindPlanSeg(el, eq, close);
  const form = el.querySelector("form");
  const box = el.querySelector(".conflict");
  const read = () => ({
    equipmentId: eq.id,
    startDate: form.startDate.value,
    startPeriod: Number(form.startPeriod.value),
    endDate: form.endDate.value,
    endPeriod: Number(form.endPeriod.value),
  });
  const conflictMsg = (list) =>
    "這段時間已被預約或借用：<br>" + list.map((b) => `・${esc(rangeLabel(b))}　${esc(b.borrowerName)}`).join("<br>");
  const check = () => {
    const c = read();
    let msg = "";
    if (!c.startDate || !c.endDate) msg = "請選擇日期";
    else if (startKey(c) > endKey(c)) msg = "歸還時間不能早於開始時間";
    else if (periodEndTime(c.endDate, c.endPeriod) < new Date()) msg = "歸還時間已經過了";
    else {
      const conflicts = findConflicts(c, store.active);
      if (conflicts.length) msg = conflictMsg(conflicts);
    }
    box.hidden = !msg;
    box.innerHTML = msg;
    return !msg;
  };
  form.addEventListener("change", (e) => {
    if (e.target.name === "startDate" && form.endDate.value < form.startDate.value) form.endDate.value = form.startDate.value;
    if (["startDate", "startPeriod"].includes(e.target.name) && startKey(read()) > endKey(read())) {
      form.endDate.value = form.startDate.value;
      form.endPeriod.value = form.startPeriod.value;
    }
    check();
  });
  check();

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!form.borrowerName.value.trim() || (!scan && !form.purpose.value.trim())) {
      box.hidden = false;
      box.textContent = `${scan ? "請填寫借用人姓名" : "請填寫借用人姓名與用途"}`;
      return;
    }
    if (!check()) return;
    const btn = form.querySelector("[type=submit]");
    btn.disabled = true;
    try {
      // 送出前再向伺服器確認一次，避免同時有人借走
      const fresh = await api.getBookingsForEquipment(eq.id);
      const c = read();
      const conflicts = findConflicts(c, fresh);
      if (conflicts.length) {
        box.hidden = false;
        box.innerHTML = "剛剛已經有人預約或借走，請換一個時間。<br>" + conflictMsg(conflicts);
        btn.disabled = false;
        return;
      }
      await api.createBooking({
        ...c,
        equipmentName: eq.name,
        equipmentCode: eq.code || "",
        userEmail: store.user.email,
        userName: store.user.name,
        borrowerName: form.borrowerName.value.trim(),
        purpose: scan ? "上課使用" : form.purpose.value.trim(),
        type: scan ? "scan" : "reserve",
        status: scan ? "borrowed" : eq.requireApproval ? "pending" : "approved",
        ...(scan ? { borrowedAt: true, borrowedBy: store.user.email } : {}),
      });
      close();
      toast(scan ? "借出成功！歸還時請交給管理員掃描確認" : eq.requireApproval ? "已送出預約申請，等待管理員審核" : "預約成功！");
    } catch (err) {
      console.error(err);
      toast(`送出失敗：${errMsg(err)}`, "error");
      btn.disabled = false;
    }
  });
}

// ---------- 每週固定 / 長期借用 ----------
const planSeg = (kind) => `<div class="seg seg3" role="tablist">
    <button type="button" data-plan="once" class="${kind === "once" ? "on" : ""}">單次預約</button>
    <button type="button" data-plan="weekly" class="${kind === "weekly" ? "on" : ""}">每週固定</button>
    <button type="button" data-plan="long" class="${kind === "long" ? "on" : ""}">長期借用</button>
  </div>`;
function bindPlanSeg(el, eq, close) {
  el.querySelectorAll("[data-plan]").forEach((b) =>
    b.addEventListener("click", () => {
      if (b.classList.contains("on")) return;
      close();
      if (b.dataset.plan === "once") openBookingForm(eq, { mode: "reserve" });
      else openPlanForm(eq, b.dataset.plan);
    })
  );
}

const WEEKDAYS = [[1, "一"], [2, "二"], [3, "三"], [4, "四"], [5, "五"]];
const newSeriesId = () => "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export async function openPlanForm(eq, kind) {
  const sem = (await api.getSettings("semesters").catch(() => null)) || defaultSemesters();
  const t = todayStr();
  const cp = currentPeriod();
  const ranges = termRanges(sem, t);
  const weekly = kind === "weekly";
  const todayWd = parseDate(t).getDay();

  const { el, close } = openModal(`
    <h2>${weekly ? "每週固定預約" : "長期借用"}</h2>
    <p class="modal-sub">${esc(eq.name)} <span class="code">${esc(eq.code)}</span></p>
    ${planSeg(kind)}
    <form class="form" novalidate>
      ${weekly
        ? `<fieldset class="weekdays"><legend>每週</legend>${WEEKDAYS.map(([v, l]) =>
            `<label class="wd"><input type="checkbox" name="wd" value="${v}" ${v === todayWd ? "checked" : ""}><span>${l}</span></label>`).join("")}</fieldset>
           <div class="grid2">
             <label>開始節次<select name="startPeriod">${periodOptions(1)}</select></label>
             <label>結束節次<select name="endPeriod">${periodOptions(1)}</select></label>
           </div>`
        : `<div class="grid2">
             <label>開始日期<input type="date" name="startDate" min="${t}" value="${t}"></label>
             <label>開始節次<select name="startPeriod">${periodOptions(cp)}</select></label>
           </div>`}
      <fieldset class="radio-row ranges">
        <legend>${weekly ? "期間" : "借到"}</legend>
        <label class="radio-card"><input type="radio" name="range" value="term" checked><span>本學期<br><small class="muted">至 ${esc(shortDate(ranges.term.end))}</small></span></label>
        <label class="radio-card"><input type="radio" name="range" value="year"><span>本學年<br><small class="muted">至 ${esc(shortDate(ranges.year.end))}</small></span></label>
        <label class="radio-card"><input type="radio" name="range" value="custom"><span>自訂<br><small class="muted">選擇結束日</small></span></label>
      </fieldset>
      <label class="custom-end" hidden>結束日期<input type="date" name="customEnd" min="${t}" value="${ranges.term.end}"></label>
      <label>借用人姓名<input name="borrowerName" required maxlength="30" value="${esc(store.user.name.replace(/\s*(老師|（.*）)$/, ""))}"></label>
      <label>用途<input name="purpose" required maxlength="100" placeholder="${weekly ? "例如：五年三班 每週資訊課" : "例如：本學期班級教學使用"}"></label>
      <div class="plan-preview"></div>
      <p class="hint">${eq.requireApproval ? "此設備需要管理員審核，核准後才算預約成功。" : ""}${weekly
        ? "每次使用時到現場掃描設備 QR Code 領取，用完交給管理員掃描歸還。"
        : "開始當天到現場掃描設備 QR Code 領取；長期借用期間其他人無法預約，期滿請交給管理員掃描歸還。"}</p>
      <div class="modal-actions">
        <button type="button" class="btn" data-close>取消</button>
        <button class="btn btn-primary" type="submit">送出預約</button>
      </div>
    </form>`);
  bindPlanSeg(el, eq, close);
  const form = el.querySelector("form");
  const preview = el.querySelector(".plan-preview");
  const btn = form.querySelector("[type=submit]");

  const endDate = () =>
    form.range.value === "custom" ? form.customEnd.value : ranges[form.range.value].end;
  const lastP = PERIODS.length - 1;

  /** 依表單算出要建立的借用，以及衝突的部分 */
  const compute = (bookings = store.active) => {
    const end = endDate();
    if (!end) return { error: "請選擇結束日期" };
    if (weekly) {
      const wds = [...form.querySelectorAll("[name=wd]:checked")].map((x) => Number(x.value));
      const sp = Number(form.startPeriod.value), ep = Number(form.endPeriod.value);
      if (!wds.length) return { error: "請至少勾選一天" };
      if (ep < sp) return { error: "結束節次不能早於開始節次" };
      // 本學期／本學年從該期間開始日（已過則從今天）；自訂從今天
      const from = form.range.value === "custom" ? t : ranges[form.range.value].start;
      const items = datesByWeekday(from, end, wds)
        .map((d) => ({ equipmentId: eq.id, startDate: d, startPeriod: sp, endDate: d, endPeriod: ep }))
        .filter((c) => periodEndTime(c.endDate, c.endPeriod) > new Date());
      const ok = [], bad = [];
      items.forEach((c) => (findConflicts(c, bookings).length ? bad : ok).push(c));
      const label = `每週${wds.map((w) => "日一二三四五六"[w]).join("、")} ${PERIODS[sp].name}${ep !== sp ? `～${PERIODS[ep].name}` : ""}`;
      return { ok, bad, label: `${label}（至 ${shortDate(end)}）` };
    }
    const c = { equipmentId: eq.id, startDate: form.startDate.value, startPeriod: Number(form.startPeriod.value), endDate: end, endPeriod: lastP };
    if (!c.startDate) return { error: "請選擇開始日期" };
    if (startKey(c) > endKey(c)) return { error: "結束日期不能早於開始日期" };
    const conflicts = findConflicts(c, bookings);
    return { ok: conflicts.length ? [] : [c], bad: conflicts, long: true, label: `長期借用（至 ${shortDate(end)}）` };
  };

  const draw = () => {
    el.querySelector(".custom-end").hidden = form.range.value !== "custom";
    const r = compute();
    if (r.error) {
      preview.innerHTML = `<div class="conflict">${esc(r.error)}</div>`;
      btn.disabled = true;
      return r;
    }
    if (r.long) {
      preview.innerHTML = r.bad.length
        ? `<div class="conflict">這段期間已有其他預約或借用，無法長期借用：<br>${r.bad.slice(0, 6).map((b) => `・${esc(rangeLabel(b))}　${esc(b.borrowerName)}`).join("<br>")}${r.bad.length > 6 ? `<br>…等 ${r.bad.length} 筆` : ""}</div>`
        : `<div class="plan-ok">✔ ${esc(rangeLabel(r.ok[0]))}</div>`;
    } else {
      preview.innerHTML = `<div class="plan-ok">✔ ${esc(r.label)}，共 <b>${r.ok.length}</b> 次</div>${r.bad.length
        ? `<details class="conflict"><summary>${r.bad.length} 次已被他人預約，將會略過（點此查看）</summary>${r.bad.map((c) => `・${esc(shortDate(c.startDate))}`).join("　")}</details>`
        : ""}`;
    }
    btn.disabled = !r.ok.length;
    return r;
  };
  form.addEventListener("change", draw);
  draw();

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = form.borrowerName.value.trim(), purpose = form.purpose.value.trim();
    if (!name || !purpose) return toast("請填寫借用人姓名與用途", "error");
    btn.disabled = true;
    try {
      const fresh = await api.getBookingsForEquipment(eq.id);
      const r = compute(fresh);
      if (r.error || !r.ok.length) {
        draw();
        return toast("這段期間已經被預約，請重新選擇", "error");
      }
      const base = {
        equipmentName: eq.name, equipmentCode: eq.code || "",
        userEmail: store.user.email, userName: store.user.name,
        borrowerName: name, purpose, type: "reserve",
        status: eq.requireApproval ? "pending" : "approved",
        seriesLabel: r.label,
      };
      if (r.long) {
        await api.createBooking({ ...base, ...r.ok[0], longTerm: true });
      } else {
        const sid = newSeriesId();
        await api.createBookings(r.ok.map((c) => ({ ...base, ...c, seriesId: sid })));
      }
      close();
      toast(r.long ? "長期借用預約完成！" : `已預約 ${r.ok.length} 次${r.bad.length ? `（略過 ${r.bad.length} 次衝突）` : ""}`);
    } catch (err) {
      console.error(err);
      toast(`送出失敗：${errMsg(err)}`, "error");
      btn.disabled = false;
    }
  });
}

/** 下一個上課日（略過週六日） */
function nextSchoolDay(date) {
  const d = parseDate(date);
  do d.setDate(d.getDate() + 1); while (d.getDay() === 0 || d.getDay() === 6);
  return toDateStr(d);
}

function prevDay(date) {
  const d = parseDate(date);
  d.setDate(d.getDate() - 1);
  return toDateStr(d);
}

/** 從某時段開始，往後最多到當天最後一節，且不碰到其他人的預約 */
export function latestFreeEnd(equipmentId, date, fromPeriod) {
  let end = fromPeriod;
  for (let p = fromPeriod + 1; p < PERIODS.length; p++) {
    const c = { equipmentId, startDate: date, startPeriod: fromPeriod, endDate: date, endPeriod: p };
    if (findConflicts(c, store.active).length) break;
    end = p;
  }
  return end;
}

/** 現在要掃描借出時，判斷能不能借（回傳擋住的借用紀錄，可借則為 null） */
export function blockingNow(eq, exceptId) {
  const t = todayStr();
  const cp = currentPeriod();
  const c = { id: exceptId, equipmentId: eq.id, startDate: t, startPeriod: cp, endDate: t, endPeriod: cp };
  return findConflicts(c, store.active)[0] || null;
}

/** 老師掃描領取自己的預約：直接轉為借出中 */
export async function pickupReservation(b) {
  const t = todayStr();
  const cp = currentPeriod();
  const patch = { status: "borrowed", borrowedAt: true, borrowedBy: store.user.email };
  // 提早來拿：把開始時間改成現在（要確認中間沒有別人的借用）
  if (startKey(b) > slotKey(t, cp)) {
    const early = { ...b, startDate: t, startPeriod: cp };
    const others = findConflicts(early, store.active);
    if (others.length) throw new Error(`在您的預約時間之前，這個設備還有其他人的借用（${others[0].borrowerName}），請到預約時間再領取。`);
    Object.assign(patch, { startDate: t, startPeriod: cp });
  }
  await api.updateBooking(b.id, patch);
}

/** 老師回報歸還 / 管理員代為登記歸還 */
export function openReturnForm(b, { asAdmin = false } = {}) {
  const { el, close } = openModal(`
    <h2>${asAdmin ? "確認歸還" : "回報歸還"}</h2>
    <p class="modal-sub">${esc(b.equipmentName)} <span class="code">${esc(b.equipmentCode)}</span></p>
    <p class="muted small">借用人：${esc(b.borrowerName)}　${esc(rangeLabel(b))}</p>
    <form class="form">
      <fieldset class="radio-row">
        <legend>設備狀況</legend>
        <label class="radio-card"><input type="radio" name="cond" value="normal" ${b.returnCondition !== "damaged" ? "checked" : ""}><span>✅ 正常</span></label>
        <label class="radio-card"><input type="radio" name="cond" value="damaged" ${b.returnCondition === "damaged" ? "checked" : ""}><span>⚠️ 損壞</span></label>
      </fieldset>
      <label class="dmg" ${b.returnCondition === "damaged" ? "" : "hidden"}>請說明損壞情形<textarea name="note" rows="3" maxlength="300">${esc(b.damageNote || "")}</textarea></label>
      ${asAdmin ? `<label class="check dmg" ${b.returnCondition === "damaged" ? "" : "hidden"}><input type="checkbox" name="maint" checked> 同時把設備改為「維修中」</label>` : ""}
      <p class="hint">${asAdmin ? "確認後設備就可以再次借出。" : "請先把設備歸還到教務處，管理員確認後才算完成歸還。"}</p>
      <div class="modal-actions">
        <button type="button" class="btn" data-close>取消</button>
        <button class="btn btn-primary" type="submit">${asAdmin ? "確認歸還" : "送出歸還回報"}</button>
      </div>
    </form>`);
  const form = el.querySelector("form");
  form.addEventListener("change", () => {
    const dmg = form.cond.value === "damaged";
    el.querySelectorAll(".dmg").forEach((x) => (x.hidden = !dmg));
  });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const cond = form.cond.value;
    const note = form.note.value.trim();
    if (cond === "damaged" && !note) return toast("請說明損壞情形", "error");
    try {
      const patch = { returnCondition: cond, damageNote: cond === "damaged" ? note : "" };
      if (asAdmin) {
        Object.assign(patch, { status: "returned", returnConfirmedAt: true, returnConfirmedBy: store.user.email });
        if (b.status === "borrowed") patch.returnedAt = true;
      } else {
        Object.assign(patch, { status: "returning", returnedAt: true });
      }
      await api.updateBooking(b.id, patch);
      if (asAdmin && cond === "damaged" && form.maint?.checked) {
        await api.updateEquipment(b.equipmentId, { status: "maintenance", note: `損壞回報：${note}` });
      }
      close();
      toast(asAdmin ? "已確認歸還" : "已送出歸還回報，等待管理員確認");
    } catch (err) {
      toast(`失敗：${errMsg(err)}`, "error");
    }
  });
}

/** 借用紀錄卡片（我的借用、管理頁共用），回傳 HTML；按鈕以 data-act 標記 */
export function bookingCard(b, { admin = false } = {}) {
  const mine = b.userEmail === store.user.email;
  const acts = [];
  const seriesLeft = b.seriesId ? store.active.filter((x) => x.seriesId === b.seriesId && ["pending", "approved"].includes(x.status)).length : 0;
  if (admin) {
    if (b.status === "pending") acts.push(["approve", "核准", "btn-primary"], ["reject", "不核准", "btn-danger-ghost"]);
    if (b.status === "approved") acts.push(["checkout", "代為借出", "btn-ghost"]);
    if (b.status === "borrowed") acts.push(["admin-return", "確認歸還", "btn-primary"]);
    if (b.status === "returning") acts.push(["admin-return", "確認歸還", "btn-primary"]);
    if (["pending", "approved"].includes(b.status)) acts.push(["admin-cancel", seriesLeft > 1 ? "取消這次" : "取消預約", "btn-danger-ghost"]);
    if (seriesLeft > 1 && ["pending", "approved"].includes(b.status)) acts.push(["admin-cancel-series", `取消剩餘 ${seriesLeft} 次`, "btn-danger-ghost"]);
  } else if (mine) {
    if (["pending", "approved"].includes(b.status)) acts.push(["cancel", seriesLeft > 1 ? "取消這次" : "取消預約", "btn-ghost"]);
    if (seriesLeft > 1 && ["pending", "approved"].includes(b.status)) acts.push(["cancel-series", `取消剩餘 ${seriesLeft} 次`, "btn-ghost"]);
  }
  const overdue = isOverdue(b);
  return `<article class="bcard ${overdue ? "is-overdue" : ""}" data-id="${b.id}">
    <div class="bcard-main">
      <div class="bcard-title"><a href="#/item/${b.equipmentId}">${esc(b.equipmentName)}</a> <span class="code">${esc(b.equipmentCode)}</span> ${statusPill(b)}</div>
      <div class="bcard-when">${esc(rangeLabel(b, { withTime: true }))}${b.type === "scan" || b.type === "instant" ? ` <span class="tag">現場借用</span>` : ""}</div>
      ${b.seriesLabel ? `<div class="bcard-meta"><span class="tag tag-plan">${b.longTerm ? "長期" : "每週"}</span> ${esc(b.seriesLabel)}${seriesLeft > 1 ? `・還有 ${seriesLeft} 次` : ""}</div>` : ""}
      <div class="bcard-meta">${esc(b.borrowerName)}${admin ? ` <span class="muted">(${esc(b.userEmail)})</span>` : ""}・${esc(b.purpose)}</div>
      ${b.returnCondition ? `<div class="bcard-meta">歸還狀況：${b.returnCondition === "damaged" ? `<b class="danger">損壞</b> ${esc(b.damageNote)}` : "正常"}</div>` : ""}
      ${b.rejectReason ? `<div class="bcard-meta">未核准原因：${esc(b.rejectReason)}</div>` : ""}
      ${b.status === "cancelled" && b.cancelReason ? `<div class="bcard-meta">管理員取消：${esc(b.cancelReason)}</div>` : ""}
      ${!admin && mine && b.status === "borrowed" ? `<div class="bcard-meta hint">歸還時請把設備交給管理員掃描確認。</div>` : ""}
      ${!admin && mine && b.status === "approved" ? `<div class="bcard-meta hint">使用時到現場掃描設備上的 QR Code 即可領取。</div>` : ""}
      ${admin && b.createdAt ? `<div class="bcard-meta tiny muted">申請於 ${fmtTime(b.createdAt)}${b.borrowedAt ? `・借出 ${fmtTime(b.borrowedAt)}` : ""}${b.returnedAt ? `・歸還 ${fmtTime(b.returnedAt)}` : ""}</div>` : ""}
    </div>
    ${acts.length ? `<div class="bcard-acts">${acts.map(([a, l, c]) => `<button class="btn btn-sm ${c}" data-act="${a}">${l}</button>`).join("")}</div>` : ""}
  </article>`;
}

/** 處理 bookingCard 上的按鈕 */
export function bindBookingActions(root, getBooking) {
  root.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    const b = getBooking(btn.closest("[data-id]").dataset.id);
    if (!b) return;
    const act = btn.dataset.act;
    try {
      if (act === "cancel") {
        if (!(await confirmDialog(`確定取消「${b.equipmentName}」${rangeLabel(b)} 的借用？`, { okText: "取消借用", danger: true }))) return;
        await api.updateBooking(b.id, { status: "cancelled", cancelledAt: true, cancelledBy: store.user.email });
        toast("已取消");
      } else if (act === "cancel-series" || (act === "admin-cancel-series" && isAdmin())) {
        const rest = store.active.filter((x) => x.seriesId === b.seriesId && ["pending", "approved"].includes(x.status));
        let reason = "";
        if (act === "admin-cancel-series") {
          reason = prompt(`取消「${b.borrowerName}」${b.seriesLabel} 剩餘的 ${rest.length} 次預約。\n請輸入取消原因（會顯示給老師看）：`, "");
          if (reason === null) return;
        } else if (!(await confirmDialog(`確定取消「${b.equipmentName}」${b.seriesLabel} 剩餘的 ${rest.length} 次預約？`, { okText: "全部取消", danger: true }))) return;
        for (const x of rest) {
          const patch = { status: "cancelled", cancelledAt: true, cancelledBy: store.user.email };
          if (act === "admin-cancel-series") patch.cancelReason = reason.trim();
          await api.updateBooking(x.id, patch);
        }
        toast(`已取消 ${rest.length} 次預約`);
      } else if (act === "admin-cancel" && isAdmin()) {
        const reason = prompt(`取消「${b.borrowerName}」${rangeLabel(b)} 的預約。\n請輸入取消原因（會顯示給老師看）：`, "");
        if (reason === null) return;
        await api.updateBooking(b.id, { status: "cancelled", cancelReason: reason.trim(), cancelledAt: true, cancelledBy: store.user.email });
        toast("已取消預約");
      } else if (act === "admin-return" && isAdmin()) openReturnForm(b, { asAdmin: true });
      else if (act === "approve" && isAdmin()) {
        const conflicts = findConflicts(b, store.active.filter((x) => x.status !== "pending"));
        if (conflicts.length && !(await confirmDialog("這段時間已有其他借用，仍要核准嗎？"))) return;
        await api.updateBooking(b.id, { status: "approved", approvedAt: true, approvedBy: store.user.email });
        toast("已核准");
      } else if (act === "reject" && isAdmin()) {
        const reason = prompt("不核准的原因（可留空）：", "");
        if (reason === null) return;
        await api.updateBooking(b.id, { status: "rejected", rejectReason: reason, rejectedAt: true, rejectedBy: store.user.email });
        toast("已設為不核准");
      } else if (act === "checkout" && isAdmin()) {
        const busy = store.active.find((x) => x.equipmentId === b.equipmentId && ["borrowed", "returning"].includes(x.status));
        if (busy) return toast(`這個設備目前「${STATUS[busy.status].label}」（${busy.borrowerName}），請先確認歸還。`, "error");
        await api.updateBooking(b.id, { status: "borrowed", borrowedAt: true, borrowedBy: store.user.email });
        toast("已確認借出");
      }
    } catch (err) {
      toast(`操作失敗：${errMsg(err)}`, "error");
    }
  });
}

export { slotKey, nowKey };

/** 每週固定的預約只顯示最近一次（其餘以「還有 N 次」表示） */
export function collapseSeries(list) {
  const seen = new Set();
  return list.filter((b) => {
    if (!b.seriesId || !["pending", "approved"].includes(b.status)) return true;
    if (seen.has(b.seriesId)) return false;
    seen.add(b.seriesId);
    return true;
  });
}
