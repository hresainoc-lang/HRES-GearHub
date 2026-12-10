// =====================================================================
//  和仁國小 教務處設備借用平台 — 設定檔
//  ※ 一般只需要修改這個檔案。修改後 push 到 GitHub 即可生效。
// =====================================================================

// 1) Firebase 專案設定：到 Firebase 主控台 → 專案設定 → 一般 → 「您的應用程式」
//    複製 firebaseConfig 貼到這裡（這些值本來就會公開在網頁上，不是密碼）。
export const firebaseConfig = {
  apiKey: "AIzaSyBSjrg0dwFNJPBGL3Xzr2fp_IdP7Bkxco8",
  authDomain: "hres-gearhub.firebaseapp.com",
  projectId: "hres-gearhub",
  storageBucket: "hres-gearhub.firebasestorage.app",
  messagingSenderId: "384347107213",
  appId: "1:384347107213:web:79d2bad52e4d1cdd2517c4",
};

// 1-1) Google 登入用戶端 ID（讓 iPhone / 手機瀏覽器也能順利登入）
//      Firebase 主控台 → Authentication → 登入方式 → Google → 展開「網頁 SDK 設定」→ 複製「網頁用戶端 ID」
//      格式像：384347107213-xxxxxxxx.apps.googleusercontent.com
export const GOOGLE_CLIENT_ID = "384347107213-00nj9qmren2vd80tgrg2s63vomss96of.apps.googleusercontent.com";

// 2) 示範模式：firebaseConfig 還沒填好時，自動使用瀏覽器內的假資料，
//    讓你先試用介面（資料只存在你自己的瀏覽器）。
//    也可以在網址後面加上 ?demo=1 強制進入示範模式。
export const DEMO_MODE =
  !firebaseConfig.apiKey || new URLSearchParams(location.search).has("demo");

// 3) 系統名稱
export const APP_NAME = "和仁國小 教務處設備借用平台";
export const APP_SHORT_NAME = "設備借用平台";

// 4) 允許登入的 email 網域（若修改，firestore.rules 裡的網域也要一起改）
export const ALLOWED_DOMAINS = ["chc.edu.tw", "hres.chc.edu.tw"];

// 5) 超級管理員（若修改，firestore.rules 裡的名單也要一起改）
export const SUPER_ADMINS = [
  "hresai.noc@hres.chc.edu.tw",
  "znxuyz103111@chc.edu.tw",
];

// 6) 節次時間表（順序很重要，請勿刪除，只能修改時間或名稱）
export const PERIODS = [
  { id: 0, name: "早自修", short: "早", start: "07:30", end: "08:35" },
  { id: 1, name: "第一節", short: "1", start: "08:40", end: "09:20" },
  { id: 2, name: "第二節", short: "2", start: "09:30", end: "10:10" },
  { id: 3, name: "第三節", short: "3", start: "10:30", end: "11:10" },
  { id: 4, name: "第四節", short: "4", start: "11:20", end: "12:00" },
  { id: 5, name: "午休", short: "午", start: "12:00", end: "13:20" },
  { id: 6, name: "第五節", short: "5", start: "13:30", end: "14:10" },
  { id: 7, name: "第六節", short: "6", start: "14:20", end: "15:00" },
  { id: 8, name: "第七節", short: "7", start: "15:15", end: "15:55" },
];

// 7) 設備分類（新增設備時的下拉選單，可自行增減；也可以直接輸入新分類）
export const DEFAULT_CATEGORIES = [
  "平板車",
  "相機",
  "麥克風",
  "手提式擴大機",
  "筆記型電腦",
  "投影設備",
  "其他",
];
