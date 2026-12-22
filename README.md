# 和仁國小 教務處設備借用平台

讓老師用學校 Google 帳號（@chc.edu.tw / @hres.chc.edu.tw）登入，預約或立即借用教務處設備
（平板車、相機、麥克風、手提式擴大機……），並用 QR Code 快速借出與歸還。

**👉 上線設定請看：[docs/SETUP.md](docs/SETUP.md)（一步一步教學）**

## 功能

- **登入限制**：只有 @chc.edu.tw、@hres.chc.edu.tw 帳號可以使用
- **三種角色**：超級管理員（指定管理員）、管理員（管理設備、審核、確認借還）、老師
- **設備清單**：照片卡片、分類篩選、搜尋、即時狀態
- **借用方式**：預約（日期＋節次）或立即借用；填寫借用人姓名與用途
- **審核**：每台設備可以設定是否需要審核（預設不需要）
- **借還流程**：預約 → 管理員確認借出 → 老師回報歸還（正常／損壞）→ 管理員確認歸還 → 可再借
- **逾期警示**：逾期未還的設備在各畫面顯示紅色三角形 ⚠
- **借用總覽**：設備 × 節次的總覽表
- **QR Code**：貼在設備上，掃描後自動判斷要借出還是歸還（老師與管理員看到不同的操作）
- **統計報表**：近 12 個月借用次數、每月最常被借的設備、分類統計，可匯出 CSV
- **Excel 匯入**：用[範本](templates/equipment-template.xlsx)批次建立設備
- **響應式設計**：電腦、手機都好用
- **示範模式**：還沒設定 Firebase 前可先試用所有功能

## 技術架構

| 部分 | 使用 |
|---|---|
| 網站 | 純 HTML / CSS / JavaScript（不需要編譯），放在 GitHub Pages |
| 登入 | Firebase Authentication（Google 登入） |
| 資料庫 | Cloud Firestore（安全規則見 `firestore.rules`） |
| 費用 | 全部使用免費方案 |

```
index.html             入口
css/style.css          樣式
js/config.js           ★ 設定檔（Firebase 設定、超級管理員、節次、分類）
js/app.js              登入、路由、全域狀態
js/utils.js            日期節次、狀態判斷等工具
js/backend-firebase.js Firebase 資料存取
js/backend-demo.js     示範模式（瀏覽器本機資料）
js/views/              各頁面（設備清單、設備詳細、總覽、我的借用、掃描、管理）
firestore.rules        資料庫安全規則
templates/             設備清單匯入範本
tests/                 安全規則自動測試
```

本機預覽：在專案資料夾執行 `python3 -m http.server`，打開 <http://localhost:8000/>。

## 積木程式練習

`scratch/` 是另一個獨立的網站，讓學生用積木練習程式。說明見 [scratch/README.md](scratch/README.md)。
