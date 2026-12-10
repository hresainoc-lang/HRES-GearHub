// 示範模式後端：資料存在瀏覽器 localStorage，用來在設定 Firebase 前先試用介面。
import { todayStr, addDays, currentPeriod } from "./utils.js";

export const backendName = "demo";
const KEY = "gearhub-demo-v1";
const USER_KEY = "gearhub-demo-user";

export const DEMO_USERS = [
  { email: "hresai.noc@hres.chc.edu.tw", name: "資訊組（超級管理員）" },
  { email: "admin.demo@hres.chc.edu.tw", name: "教務處 陳組長（管理員）" },
  { email: "teacher.wang@hres.chc.edu.tw", name: "王小明 老師" },
  { email: "teacher.lin@chc.edu.tw", name: "林美華 老師" },
];

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

function seed() {
  const t = todayStr();
  const y = addDays(t, -1);
  const eq = [
    ["平板車 A（iPad 30台）", "平板車", "TAB-CART-A", "教務處旁儲藏室", true],
    ["平板車 B（iPad 30台）", "平板車", "TAB-CART-B", "教務處旁儲藏室", true],
    ["數位相機 01", "相機", "CAM-01", "教務處 2 號櫃", false],
    ["數位相機 02", "相機", "CAM-02", "教務處 2 號櫃", false],
    ["無線麥克風 01", "麥克風", "MIC-01", "教務處 1 號櫃", false],
    ["無線麥克風 02", "麥克風", "MIC-02", "教務處 1 號櫃", false],
    ["手提式擴大機 01", "手提式擴大機", "AMP-01", "教務處 3 號櫃", false],
    ["手提式擴大機 02", "手提式擴大機", "AMP-02", "教務處 3 號櫃", false],
  ].map(([name, category, code, location, requireApproval], i) => ({
    id: "eq" + (i + 1),
    name,
    category,
    code,
    assetNo: `3140101-03-${String(100 + i)}`,
    location,
    status: i === 7 ? "maintenance" : "available",
    requireApproval,
    note: i === 7 ? "電池老化，送修中" : "",
    photo: "",
    createdAt: Date.now(),
  }));
  const cp = currentPeriod();
  const mk = (o) => ({ id: uid(), createdAt: Date.now(), updatedAt: Date.now(), type: "reserve", ...o });
  const bookings = [
    mk({
      equipmentId: "eq3", equipmentName: "數位相機 01", equipmentCode: "CAM-01",
      userEmail: "teacher.lin@chc.edu.tw", userName: "林美華 老師", borrowerName: "林美華",
      purpose: "校外教學拍照", startDate: y, startPeriod: 1, endDate: y, endPeriod: 4,
      status: "borrowed", borrowedAt: Date.now() - 86400000,
    }),
    mk({
      equipmentId: "eq1", equipmentName: "平板車 A（iPad 30台）", equipmentCode: "TAB-CART-A",
      userEmail: "teacher.wang@hres.chc.edu.tw", userName: "王小明 老師", borrowerName: "王小明",
      purpose: "五年三班 自然課 平板教學", startDate: t, startPeriod: Math.min(cp, 7), endDate: t,
      endPeriod: Math.min(cp + 1, 8), status: "borrowed", borrowedAt: Date.now(), type: "instant",
    }),
    mk({
      equipmentId: "eq5", equipmentName: "無線麥克風 01", equipmentCode: "MIC-01",
      userEmail: "teacher.lin@chc.edu.tw", userName: "林美華 老師", borrowerName: "林美華",
      purpose: "朝會", startDate: addDays(t, 1), startPeriod: 0, endDate: addDays(t, 1), endPeriod: 0,
      status: "approved",
    }),
    mk({
      equipmentId: "eq2", equipmentName: "平板車 B（iPad 30台）", equipmentCode: "TAB-CART-B",
      userEmail: "teacher.lin@chc.edu.tw", userName: "林美華 老師", borrowerName: "林美華",
      purpose: "四年一班 資訊課", startDate: addDays(t, 2), startPeriod: 3, endDate: addDays(t, 2),
      endPeriod: 4, status: "pending",
    }),
    mk({
      equipmentId: "eq6", equipmentName: "無線麥克風 02", equipmentCode: "MIC-02",
      userEmail: "teacher.wang@hres.chc.edu.tw", userName: "王小明 老師", borrowerName: "王小明",
      purpose: "班會", startDate: y, startPeriod: 6, endDate: y, endPeriod: 6,
      status: "returning", returnCondition: "normal", returnedAt: Date.now() - 3600000,
    }),
    mk({
      equipmentId: "eq7", equipmentName: "手提式擴大機 01", equipmentCode: "AMP-01",
      userEmail: "teacher.wang@hres.chc.edu.tw", userName: "王小明 老師", borrowerName: "王小明",
      purpose: "體育課", startDate: addDays(t, -6), startPeriod: 2, endDate: addDays(t, -6), endPeriod: 2,
      status: "returned", returnCondition: "normal",
    }),
  ];
  return { equipment: eq, bookings, admins: [{ id: "admin.demo@hres.chc.edu.tw", email: "admin.demo@hres.chc.edu.tw", name: "教務處 陳組長" }] };
}

let state = JSON.parse(localStorage.getItem(KEY) || "null") || seed();
const listeners = new Set();
const save = () => {
  localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((fn) => fn());
};
const sub = (fn) => {
  fn();
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const clone = (x) => JSON.parse(JSON.stringify(x));
const later = (v) => new Promise((r) => setTimeout(() => r(v), 60));

export function resetDemo() {
  state = seed();
  save();
}

// ---------- 登入 ----------
let authCb = null;
export function onAuth(cb) {
  authCb = cb;
  const u = JSON.parse(localStorage.getItem(USER_KEY) || "null");
  setTimeout(() => cb(u), 0);
  return () => (authCb = null);
}
export async function signIn(user) {
  if (!user) throw new Error("示範模式請選擇身分");
  localStorage.setItem(USER_KEY, JSON.stringify({ ...user, email: user.email.toLowerCase() }));
  authCb?.({ ...user, email: user.email.toLowerCase() });
}
export async function signOut() {
  localStorage.removeItem(USER_KEY);
  authCb?.(null);
}

// ---------- 管理員 ----------
export const watchAdmins = (cb) => sub(() => cb(clone(state.admins)));
export const addAdmin = async (email, name) => {
  email = email.toLowerCase();
  state.admins = state.admins.filter((a) => a.email !== email);
  state.admins.push({ id: email, email, name: name || "" });
  save();
};
export const removeAdmin = async (email) => {
  state.admins = state.admins.filter((a) => a.email !== email);
  save();
};

// ---------- 設備 ----------
export const watchEquipment = (cb) => sub(() => cb(clone(state.equipment)));
export async function addEquipment(data) {
  const id = uid();
  state.equipment.push({ ...data, id, createdAt: Date.now() });
  save();
  return id;
}
export async function addEquipmentBatch(items) {
  items.forEach((it) => state.equipment.push({ ...it, id: uid(), createdAt: Date.now() }));
  save();
}
export async function updateEquipment(id, data) {
  const e = state.equipment.find((x) => x.id === id);
  Object.assign(e, data, { updatedAt: Date.now() });
  save();
}
export async function deleteEquipment(id) {
  state.equipment = state.equipment.filter((x) => x.id !== id);
  save();
}

// ---------- 借用 ----------
const ACTIVE = ["pending", "approved", "borrowed", "returning"];
export const watchActiveBookings = (cb) =>
  sub(() => cb(clone(state.bookings.filter((b) => ACTIVE.includes(b.status)))));
export const watchMyBookings = (email, cb) =>
  sub(() => cb(clone(state.bookings.filter((b) => b.userEmail === email))));
export const getBookingsForEquipment = async (id) =>
  later(clone(state.bookings.filter((b) => b.equipmentId === id)));
export const getBookingsByStartRange = async (from, to) =>
  later(clone(state.bookings.filter((b) => b.startDate >= from && b.startDate <= to)));
export async function createBooking(data) {
  data = { ...data };
  for (const k of Object.keys(data)) if (k.endsWith("At") && data[k] === true) data[k] = Date.now();
  const id = uid();
  state.bookings.push({ ...data, id, createdAt: Date.now(), updatedAt: Date.now() });
  save();
  return id;
}
export async function createBookings(items) {
  const ids = [];
  for (const it of items) ids.push(await createBooking(it));
  return ids;
}
export async function getSettings(key) {
  return clone((state.settings || {})[key] || null);
}
export async function saveSettings(key, data) {
  state.settings = { ...(state.settings || {}), [key]: data };
  save();
}
export async function updateBooking(id, patch) {
  const b = state.bookings.find((x) => x.id === id);
  const data = { ...patch, updatedAt: Date.now() };
  for (const k of Object.keys(data)) if (k.endsWith("At") && data[k] === true) data[k] = Date.now();
  Object.assign(b, data);
  save();
}
