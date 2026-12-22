# 積木程式練習

給學生練習程式與演算法的網站：拼積木、試跑、自動評分。純靜態網頁，不需要登入，也不連資料庫，
和借用平台各自獨立。網址是借用平台網址後面加 `scratch/`。

- 22 題內建題目，分成 6 個單元；前 5 個單元的第一題是有逐步指引的示範題
- 試跑：輸入紙帶、慢動作、變數和清單即時顯示
- 評分：每題有多組測資；沒過會列出輸入、正確輸出和你的輸出
- 解答：答對或評分 3 次後可以看，一次顯示一塊
- Python：把積木轉成 Python 對照
- 老師出題：在網頁上編題，用連結或 `.json` 檔分享給學生

## 限制

- 進度、姓名、積木都存在學生自己的瀏覽器，**不會自動傳給老師**；學生要用「下載成績」交 CSV。
- 測資和解答都在網頁裡，懂技術的學生看得到，適合練習，不適合當正式考試。

## 檔案

```
js/spec.js       積木規格（新增積木從這裡開始）
js/problems.js   內建題庫
js/engine.js     執行引擎與評分
js/python.js     積木轉 Python
js/blocks.js     Blockly 積木、工具箱、操作指引
js/workbench.js  作答頁
js/app.js        首頁、老師出題、分享
js/store.js      瀏覽器存檔、題組格式
vendor/blockly/  Blockly 13.5.1（Google，Apache-2.0 授權，見該目錄 LICENSE）
```

改完題庫或引擎後執行測試（需要 Node 22 以上和 Python 3）：

```bash
node --test scratch/tests/*.test.mjs
```
