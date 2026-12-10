# 專案規則

- **自動合併到 main**：使用者已授權，每次完成修改並推送到工作分支後，也直接推送（fast-forward / merge）到 `main`，
  不需要另外開 Pull Request 或再詢問。`main` 是 GitHub Pages 的發布來源，推上去約 1–2 分鐘後網站就會更新。
- 介面文字使用繁體中文（台灣用語）。
- 純靜態網站（不需編譯），設定集中在 `js/config.js`；修改超級管理員或網域時，`firestore.rules` 也要同步修改。
- 修改 `firestore.rules` 後，執行 `tests/` 的安全規則測試。
- 修改任何 js / css 後，commit 前執行 `python3 scripts/bump-version.py` 更新版本號，避免使用者瀏覽器快取到舊版。
