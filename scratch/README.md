# 積木程式練習

積木使用 Scratch 官方的開放原始碼套件 `@scratch/scratch-blocks`，外觀、操作和繁體中文文字與 Scratch 3 相同。
本站不是 Scratch 官方網站，也沒有得到 Scratch 基金會背書。

給學生練習程式與演算法的網站：拼積木、試跑、自動評分。純靜態網頁，不需要登入，也不連資料庫，
和借用平台各自獨立。網址是借用平台網址後面加 `scratch/`。

- 60 題內建題目，分成 6 個單元，每單元 10 題，由淺到深分成基礎、進階、挑戰；前 5 個單元有附逐步指引的示範題
- 試跑：輸入紙帶、慢動作、變數和清單即時顯示
- 評分：每題有多組測資；沒過會列出輸入、正確輸出和你的輸出
- 解答：答對或評分 3 次後可以看，一次顯示一塊
- Python：把積木轉成 Python 對照
- 老師出題：在網頁上編題，用連結或 `.json` 檔分享給學生

## 限制

- 沒有舞台和角色，所以沒有動作、音效、分身、廣播這類積木；「當綠旗被點擊」只能放一個。
- 評分時「等待」不會真的等，時鐘直接往前撥。「想著」不算輸出。
- 進度、姓名、積木都存在學生自己的瀏覽器，**不會自動傳給老師**；學生要用「下載成績」交 CSV。
- 測資和解答都在網頁裡，懂技術的學生看得到，適合練習，不適合當正式考試。

## 檔案

```
js/spec.js       積木規格（新增積木從這裡開始）
js/problems.js   內建題庫
js/engine.js     執行引擎與評分
js/python.js     積木轉 Python
js/blocks.js     工具箱、積木與程式互轉、操作指引
js/migrate.js    把舊版存檔轉成官方積木
js/workbench.js  作答頁
js/app.js        首頁、老師出題、分享
js/store.js      瀏覽器存檔、題組格式
vendor/scratch-blocks/  @scratch/scratch-blocks 16.1.0（Apache-2.0，見該目錄 LICENSE 與 TRADEMARK）
```

改完題庫或引擎後執行測試（需要 Node 22 以上和 Python 3）：

```bash
node --test scratch/tests/*.test.mjs
```
