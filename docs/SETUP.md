# 上線設定教學（一步一步做）

整個設定大約 30–40 分鐘，**不需要寫程式**，也**不用花錢**（使用 Firebase 免費方案）。
建議用電腦操作，並用 **hresai.noc@hres.chc.edu.tw** 這個帳號登入 Google 來建立 Firebase 專案，
以後換人管理比較不會受個人帳號影響。

> 在開始之前，可以先打開網站看看「示範模式」：還沒設定 Firebase 時，網站會自動進入示範模式，
> 可以選擇不同身分（超級管理員／管理員／老師）試用全部功能，資料只會存在自己的瀏覽器。

---

## 第 1 步：建立 Firebase 專案

1. 打開 <https://console.firebase.google.com/> ，用學校帳號登入。
2. 按「**建立專案**」（Create a project）。
3. 專案名稱輸入：`hres-gearhub`（可自訂），按「繼續」。
4. 「Google Analytics」**關閉**（用不到），按「建立專案」。
5. 等待完成後按「繼續」。

## 第 2 步：新增網頁應用程式，取得設定值

1. 在專案首頁，按中間的 **`</>`（網頁）** 圖示。
2. 應用程式暱稱輸入 `設備借用平台`。
   **不要**勾選「同時設定 Firebase Hosting」。按「註冊應用程式」。
3. 畫面會出現一段程式碼，找到像這樣的部分：

   ```js
   const firebaseConfig = {
     apiKey: "AIzaSy......",
     authDomain: "hres-gearhub.firebaseapp.com",
     projectId: "hres-gearhub",
     storageBucket: "hres-gearhub.firebasestorage.app",
     messagingSenderId: "1234567890",
     appId: "1:1234567890:web:abcdef......"
   };
   ```

4. **把這 6 行值複製下來**（先貼到記事本），第 6 步會用到。按「前往控制台」。

> 這些值本來就會出現在網頁上，**不是密碼**，放在 GitHub 公開沒有關係；
> 真正保護資料的是第 5 步的「安全規則」。

## 第 3 步：開啟 Google 登入

1. 左側選單「**建構 → Authentication**」→ 按「開始使用」。
2. 「登入方式（Sign-in method）」分頁 → 選「**Google**」。
3. 右上角切換成「**啟用**」。
4. 「專案的公開名稱」輸入：`和仁國小 教務處設備借用平台`（老師登入時會看到這個名稱）。
5. 「專案支援電子郵件」選你的帳號 → 按「儲存」。

## 第 4 步：建立資料庫（Firestore）

1. 左側選單「**建構 → Firestore Database**」→ 按「建立資料庫」。
2. 位置選 **`asia-east1 (Taiwan)`**（選了之後不能改）→ 下一步。
3. 選「**以正式版模式啟動**」（production mode）→ 建立。

## 第 5 步：貼上安全規則（很重要）

安全規則決定「誰可以看、誰可以改」資料，例如只有學校帳號能登入、老師不能自己把設備改成已歸還。

1. 在 Firestore Database 頁面，點上方「**規則**」分頁。
2. 把編輯框裡原本的內容**全部刪掉**。
3. 打開本專案的 [`firestore.rules`](../firestore.rules) 檔案，**全部複製**後貼上。
4. 按「**發布**」。

> 以後如果要更改超級管理員，`firestore.rules` 和 `js/config.js` 兩個地方都要改，並重新發布規則。

## 第 6 步：把 Firebase 設定值填進網站

1. 到 GitHub 專案頁面，打開 `js/config.js`。
2. 按右上角的 **鉛筆圖示（Edit this file）**。
3. 把第 2 步複製的值，逐一填進雙引號裡，例如：

   ```js
   export const firebaseConfig = {
     apiKey: "AIzaSy......",
     authDomain: "hres-gearhub.firebaseapp.com",
     projectId: "hres-gearhub",
     storageBucket: "hres-gearhub.firebasestorage.app",
     messagingSenderId: "1234567890",
     appId: "1:1234567890:web:abcdef......",
   };
   ```

4. 按右上角「**Commit changes**」→ 再按一次「Commit changes」。

填好 `apiKey` 之後，網站就會自動從「示範模式」切換成「正式系統」。

## 第 7 步：開啟 GitHub Pages（網站上線）

1. GitHub 專案頁面 → 上方「**Settings**」→ 左側「**Pages**」。
2. 「Build and deployment」→ Source 選「**Deploy from a branch**」。
3. Branch 選 **`main`**，資料夾選 **`/ (root)`** → 按「Save」。
4. 等 1–2 分鐘，重新整理頁面，上方會出現網址：
   **<https://hresainoc-lang.github.io/HRES-GearHub/>**

> 程式碼目前在 `claude/intelligent-maxwell-tnoivf` 分支，要先合併到 `main` 分支才會上線
> （可以請 Claude 幫你開 Pull Request，你按「Merge」即可）。

## 第 8 步：允許網站使用 Google 登入

1. 回到 Firebase 主控台 → **Authentication** → 上方「**設定（Settings）**」分頁。
2. 左側「**授權網域（Authorized domains）**」→ 按「新增網域」。
3. 輸入：`hresainoc-lang.github.io`（不要加 https:// 和後面的路徑）→ 新增。

## 第 8-1 步：設定 Google 登入按鈕（讓 iPhone 也能登入）

iPhone 的 Safari / Chrome 會阻擋跨網域的登入暫存，若只用 Firebase 預設的登入方式，可能出現
「Unable to process request due to missing initial state」並一直跳回登入畫面。
改用 Google 官方登入按鈕即可解決，需要兩個設定：

**A. 取得網頁用戶端 ID**

1. Firebase 主控台 → **Authentication** → **登入方式（Sign-in method）** → 點「**Google**」。
2. 展開「**網頁 SDK 設定（Web SDK configuration）**」。
3. 複製「**網頁用戶端 ID（Web client ID）**」，格式像
   `384347107213-xxxxxxxxxxxx.apps.googleusercontent.com`。
4. 到 GitHub 編輯 `js/config.js`，貼到 `GOOGLE_CLIENT_ID = ""` 的雙引號裡 → Commit。

**B. 允許網站使用這個用戶端 ID**

1. 打開 <https://console.cloud.google.com/apis/credentials> ，上方專案選 **hres-gearhub**。
2. 在「OAuth 2.0 用戶端 ID」找到「**Web client (auto created by Google Service)**」，點進去。
3. 「已授權的 JavaScript 來源」→「新增 URI」→ 輸入 `https://hresainoc-lang.github.io`
   （不要加結尾的斜線和 /HRES-GearHub）。
4. 按「**儲存**」。生效可能需要幾分鐘到幾小時。

## 第 9 步：第一次使用

1. 打開網站，用 **hresai.noc@hres.chc.edu.tw** 或 **znxuyz103111@chc.edu.tw** 登入，
   右上角會顯示「超級管理員」，選單多出「管理」。
2. **設定管理員**：管理 →「管理員」分頁 → 輸入教務處同仁的 email → 新增。
3. **建立設備清單**（擇一）：
   - 管理 → 設備管理 →「**下載匯入範本**」→ 用 Excel 填好 →「**匯入 Excel / CSV**」。
   - 或直接按「＋ 新增設備」一台一台建立。
4. **上傳照片**：設備管理 → 編輯 → 選擇照片（手機可以直接拍照）。
5. **列印 QR Code**：設備管理 →「列印 QR Code」（可先勾選要印的設備，沒勾選就是全部）→
   用 A4 貼紙列印，剪下貼在設備上。
6. **設定學期日期**：管理 →「學期設定」→ 確認上、下學期的開始／結束日期 →「儲存」
   （老師選「本學期／本學年」時會用到，每學年開始前更新一次）。
7. 把網址分享給老師（可以把網址做成 QR Code 貼在教務處，或放在學校網站）。

---

## 日常操作流程

| 誰 | 做什麼 | 在哪裡 |
|---|---|---|
| 老師 | 查看設備借用狀況、事先預約 | 網站：設備清單 / 借用總覽 → 點設備 → 預約借用 |
| 管理員 | 審核預約（只有設為「需審核」的設備） | 管理 → 待處理 → 待審核 |
| 老師 | **借出**：到現場用手機相機掃設備上的 QR Code → 按「借出」（有預約的按「領取」） | 現場掃 QR Code |
| 管理員 | **歸還**：掃設備 QR Code →「確認歸還」，記錄正常／損壞 | 現場掃 QR Code，或 管理 → 待處理 → 借出中 |
| 管理員 | 特殊狀況取消預約（會請你填原因，老師看得到） | 管理 → 待處理 → 取消預約 |

- 某時段已被別人預約時，其他老師掃描會顯示「**已被預約，無法借出**」。
- 老師在借出前可以自己取消預約；借出後只能由管理員確認歸還。
- 「需要審核」只適用於事先預約；現場掃描借出不需審核。
- 超過歸還時間還沒歸還的設備，所有畫面都會顯示**紅色三角形 ⚠**。
- 確認歸還時選「損壞」，可以一鍵把設備改成「維修中」。

### 整學期／整學年借用

預約時上方可選三種方式：

- **單次預約**：選一天的開始、結束節次。
- **每週固定**：勾選星期幾＋節次，期間選「本學期／本學年／自訂」，一次建立所有預約。
  已被別人預約的日子會自動略過並列出來。
- **長期借用**：從今天起連續借到學期／學年結束（或自訂日期），期間不能有別人的預約。

同一批預約在「我的借用」會合併成一張卡片，可以「取消這次」或「取消剩餘 N 次」；
管理員也可以在特殊狀況下取消整批（需填原因）。每次使用時，一樣到現場掃 QR Code 領取。

### 列印 QR Code 標籤

管理 → 設備管理 →「列印 QR Code」（可先勾選要印的設備，沒勾選就是全部），可以選：

- **單面**：QR Code、名稱、編號印在同一面。
- **雙面**：正面 QR Code，背面是設備名稱、存放位置與使用說明。背面位置會自動鏡像，正反面會對齊。
  翻頁方式（長邊／短邊）要和印表機的雙面設定一致。
- **大小**：大（每頁 6 張）、中（12 張）、小（20 張）。

列印時請選：紙張 **A4**、縮放 **100%／實際大小**（不要選「符合頁面大小」）、邊界 **無**。
建議第一次先印一頁，把紙對著光看正反面是否對齊，再印全部。

---|---|---|
| 老師 | 預約／立即借用 | 設備清單 → 點設備 → 預約借用 / 立即借用，或掃設備上的 QR Code |
| 管理員 | 審核（只有設為「需審核」的設備） | 管理 → 待處理 → 待審核 |
| 管理員 | 老師來領取時「確認借出」 | 掃設備 QR Code，或 管理 → 待處理 → 今天待借出 |
| 老師 | 用完歸還，回報「正常／損壞」 | 掃設備 QR Code →「我要歸還」，或 我的借用 → 回報歸還 |
| 管理員 | 檢查設備後「確認歸還」（之後設備才能再借） | 掃設備 QR Code，或 管理 → 待處理 → 待確認歸還 |

- 老師在「確認借出」之前可以自己取消；借出之後就不能取消，要走歸還流程。
- 如果老師直接把設備放回去、沒有在系統回報，管理員也可以直接按「確認歸還」。
- 超過歸還時間還沒歸還的設備，所有畫面都會顯示**紅色三角形 ⚠**。
- 歸還時回報「損壞」的設備，管理員確認歸還時可以一鍵改成「維修中」。

---

## 常見問題

**Q：老師登入時出現「存取權遭封鎖」或「此應用程式遭到封鎖」？**
學校的 Google Workspace 管理員可能限制了第三方應用程式。請聯絡縣網中心或學校 Google 管理員，
在「安全性 → API 控制項 → 應用程式存取權控管」允許本 Firebase 專案。

**Q：在 LINE 裡點連結打開，無法登入？**
Google 不允許在 LINE、Facebook 的內建瀏覽器登入。請點右上角選單「以瀏覽器開啟」，用 Chrome 或 Safari 開啟。

**Q：要花錢嗎？**
不用。Firebase 免費方案（Spark）每天可讀取 5 萬次、寫入 2 萬次，學校使用遠遠用不完。
照片會自動壓縮後存在資料庫裡，所以不需要開啟付費的 Firebase Storage。

**Q：可以寄 Email 通知嗎？**
目前沒有。Firebase 寄信需要升級成付費方案並設定郵件伺服器，比較複雜。
目前的設計改用「管理」選單上的數字徽章提醒管理員有待處理事項。如果之後需要，可以再加上
（例如透過 Google Apps Script 用學校信箱寄信）。

**Q：資料要怎麼備份？**
管理 → 借用紀錄 → 選擇日期範圍 →「匯出 Excel (CSV)」。建議每學期匯出一次保存。

**Q：要改節次時間、系統名稱或設備分類？**
編輯 `js/config.js`，改完 Commit 即可，約 1 分鐘後生效（瀏覽器可能需要重新整理）。

**Q：設備刪除後借用紀錄會不見嗎？**
不會，借用紀錄會保留設備名稱。不過建議不要刪除，改成「停用」比較好。
注意：QR Code 對應的是系統內部編號，刪除後重新建立的設備需要重新列印 QR Code。

---

## （進階）自動測試安全規則

`tests/` 資料夾有安全規則的自動測試（37 項），修改 `firestore.rules` 後可以執行，確認沒有改壞：

```bash
cd tests && npm install && npm test
```

需要安裝 Node.js 與 Java。
