// Firebase 後端（Authentication + Cloud Firestore）
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithCredential,
  signOut as fbSignOut,
  onAuthStateChanged,
  connectAuthEmulator,
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  getDoc,
  onSnapshot,
  query,
  where,
  serverTimestamp,
  writeBatch,
  connectFirestoreEmulator,
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { firebaseConfig } from "./config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// 開發測試用：在本機網址加上 ?emulator 會連到 Firebase 模擬器（正式網站不受影響）
if (location.hostname === "localhost" && new URLSearchParams(location.search).has("emulator")) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  window.__auth = auth;
}

const list = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));
const ACTIVE = ["pending", "approved", "borrowed", "returning"];

export const backendName = "firebase";

// ---------- 登入 ----------
export function onAuth(cb) {
  return onAuthStateChanged(auth, (u) =>
    cb(u ? { email: u.email.toLowerCase(), name: u.displayName || u.email, photo: u.photoURL } : null)
  );
}
export async function signIn() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  await signInWithPopup(auth, provider);
}
/** 用 Google Identity Services 取得的 ID Token 登入（手機瀏覽器較穩定） */
export const signInWithIdToken = (idToken) =>
  signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
export const signOut = () => {
  window.google?.accounts?.id?.disableAutoSelect?.();
  return fbSignOut(auth);
};

// ---------- 管理員 ----------
export const watchAdmins = (cb, onErr) =>
  onSnapshot(collection(db, "admins"), (s) => cb(list(s)), onErr);
export const addAdmin = (email, name) =>
  setDoc(doc(db, "admins", email.toLowerCase()), {
    email: email.toLowerCase(),
    name: name || "",
    createdAt: serverTimestamp(),
  });
export const removeAdmin = (email) => deleteDoc(doc(db, "admins", email));

// ---------- 設備 ----------
export const watchEquipment = (cb, onErr) =>
  onSnapshot(collection(db, "equipment"), (s) => cb(list(s)), onErr);
export async function addEquipment(data) {
  const ref = await addDoc(collection(db, "equipment"), {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}
export async function addEquipmentBatch(items) {
  // Firestore 一次批次最多 500 筆
  for (let i = 0; i < items.length; i += 400) {
    const batch = writeBatch(db);
    items.slice(i, i + 400).forEach((it) => {
      batch.set(doc(collection(db, "equipment")), {
        ...it,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  }
}
export const updateEquipment = (id, data) =>
  updateDoc(doc(db, "equipment", id), { ...data, updatedAt: serverTimestamp() });
export const deleteEquipment = (id) => deleteDoc(doc(db, "equipment", id));

// ---------- 借用 ----------
export const watchActiveBookings = (cb, onErr) =>
  onSnapshot(query(collection(db, "bookings"), where("status", "in", ACTIVE)), (s) => cb(list(s)), onErr);

export const watchMyBookings = (email, cb, onErr) =>
  onSnapshot(query(collection(db, "bookings"), where("userEmail", "==", email)), (s) => cb(list(s)), onErr);

export async function getBookingsForEquipment(equipmentId) {
  return list(await getDocs(query(collection(db, "bookings"), where("equipmentId", "==", equipmentId))));
}

/** 取得開始日期落在 [from, to] 的借用紀錄 */
export async function getBookingsByStartRange(from, to) {
  return list(
    await getDocs(
      query(collection(db, "bookings"), where("startDate", ">=", from), where("startDate", "<=", to))
    )
  );
}

export async function createBooking(data) {
  data = { ...data };
  for (const k of Object.keys(data)) if (k.endsWith("At") && data[k] === true) data[k] = serverTimestamp();
  const ref = await addDoc(collection(db, "bookings"), {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

/** 一次建立多筆借用（每週固定預約）。安全規則每批最多 20 次讀取，所以 10 筆一批 */
export async function createBookings(items) {
  const ids = [];
  for (let i = 0; i < items.length; i += 10) {
    const batch = writeBatch(db);
    items.slice(i, i + 10).forEach((it) => {
      const ref = doc(collection(db, "bookings"));
      ids.push(ref.id);
      batch.set(ref, { ...it, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    });
    await batch.commit();
  }
  return ids;
}

// ---------- 系統設定（學期） ----------
export async function getSettings(key) {
  const snap = await getDoc(doc(db, "settings", key));
  return snap.exists() ? snap.data() : null;
}
export const saveSettings = (key, data) =>
  setDoc(doc(db, "settings", key), { ...data, updatedAt: serverTimestamp() });

/** patch 內的 "*At" 欄位若為 true，會寫入伺服器時間 */
export function updateBooking(id, patch) {
  const data = { ...patch, updatedAt: serverTimestamp() };
  for (const k of Object.keys(data)) if (k.endsWith("At") && data[k] === true) data[k] = serverTimestamp();
  return updateDoc(doc(db, "bookings", id), data);
}
