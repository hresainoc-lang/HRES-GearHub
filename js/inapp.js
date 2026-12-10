// 偵測 App 內建瀏覽器（LINE、Facebook、條碼掃描 App 等），並盡量改用系統瀏覽器開啟。
// Google 不允許在 App 內建瀏覽器登入，所以一定要跳出去。
const ua = navigator.userAgent;
const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isAndroid = /Android/i.test(ua);
const isLine = /\bLine\//i.test(ua);
const isSocial = /FBAN|FBAV|FB_IAB|Instagram|MicroMessenger|Threads|Twitter|TikTok|musical_ly|KAKAOTALK/i.test(ua);
// Android WebView 的 UA 會有 "; wv)"；iOS 的 WKWebView 沒有 "Safari/" 字樣（真正的 Safari/Chrome/Edge/Firefox 都有）
const isAndroidWebView = isAndroid && /; wv\)/.test(ua);
const isIOSWebView = isIOS && !/Safari\//.test(ua);

export const IN_APP = isLine || isSocial || isAndroidWebView || isIOSWebView;
export const IS_IOS = isIOS;

/** 用系統瀏覽器開啟目前網址的連結（iOS 17 以上支援 x-safari-https） */
export function externalUrl() {
  const url = new URL(location.href);
  url.searchParams.delete("openExternalBrowser");
  // 把 #/scan/xxx 改放到參數 goto，避免跳轉網址裡出現兩個 #
  if (url.hash.length > 2) url.searchParams.set("goto", url.hash.slice(1));
  url.hash = "";
  if (isAndroid) {
    const rest = url.href.replace(/^https?:\/\//, "");
    return `intent://${rest}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url.href)};end`;
  }
  if (isIOS) return url.href.replace(/^https:\/\//, "x-safari-https://");
  return url.href;
}

/** 載入時呼叫：能自動跳轉的就直接跳；回傳 true 代表正在跳轉 */
export function escapeInAppBrowser() {
  if (!IN_APP || sessionStorage.getItem("inapp-tried")) return false;
  sessionStorage.setItem("inapp-tried", "1");
  if (isLine && !new URLSearchParams(location.search).has("openExternalBrowser")) {
    // LINE 官方支援的參數：加上後會用手機預設瀏覽器開啟
    const url = new URL(location.href);
    url.searchParams.set("openExternalBrowser", "1");
    location.replace(url.href);
    return true;
  }
  if (isAndroid) {
    location.href = externalUrl();
    return true;
  }
  return false; // iOS App 不允許自動跳出，改顯示按鈕
}

/** 從外部瀏覽器開啟後，把 goto 參數還原成頁面位置 */
export function restoreGoto() {
  const url = new URL(location.href);
  const goto = url.searchParams.get("goto");
  if (!goto) return;
  url.searchParams.delete("goto");
  history.replaceState(null, "", url.pathname + url.search + "#" + goto);
}
