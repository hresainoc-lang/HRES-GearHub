#!/usr/bin/env python3
"""更新 index.html 的版本號，讓瀏覽器每次更新後都抓最新檔案（避免快取到舊版）。
用法：python3 scripts/bump-version.py   （每次修改 js/css 後、commit 前執行）"""
import json, pathlib, re, time

root = pathlib.Path(__file__).resolve().parent.parent
v = time.strftime("%Y%m%d%H%M%S")
files = sorted(p.relative_to(root).as_posix() for p in (root / "js").rglob("*.js"))
imap = {"imports": {f"./{f}": f"./{f}?v={v}" for f in files}}
block = (
    "<!-- VERSION:BEGIN（由 scripts/bump-version.py 自動產生，請勿手動修改） -->\n"
    f'  <script type="importmap">{json.dumps(imap, ensure_ascii=False)}</script>\n'
    f'  <link rel="stylesheet" href="css/style.css?v={v}">\n'
    f'  <script type="module" src="js/app.js?v={v}"></script>\n'
    "  <!-- VERSION:END -->"
)
html = (root / "index.html").read_text(encoding="utf-8")
html, n = re.subn(r"<!-- VERSION:BEGIN.*?<!-- VERSION:END -->", block, html, flags=re.S)
assert n == 1, "index.html 找不到 VERSION 標記"
(root / "index.html").write_text(html, encoding="utf-8")
print("version", v)
