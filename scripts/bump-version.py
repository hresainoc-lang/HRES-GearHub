#!/usr/bin/env python3
"""更新 index.html 的版本號，讓瀏覽器每次更新後都抓最新檔案（避免快取到舊版）。
同時處理借用平台（根目錄）與積木程式練習（scratch/），內容沒變的網站不會更新版本號。
用法：python3 scripts/bump-version.py   （每次修改 js/css 後、commit 前執行）"""
import json, pathlib, re, subprocess, time

repo = pathlib.Path(__file__).resolve().parent.parent
v = time.strftime("%Y%m%d%H%M%S")


def changed(paths):
    out = subprocess.run(["git", "status", "--porcelain", "--", *paths], cwd=repo, capture_output=True, text=True, check=True)
    return bool(out.stdout.strip())


def bump(root, css):
    files = sorted(p.relative_to(root).as_posix() for p in (root / "js").rglob("*.js"))
    imap = {"imports": {f"./{f}": f"./{f}?v={v}" for f in files}}
    block = (
        "<!-- VERSION:BEGIN（由 scripts/bump-version.py 自動產生，請勿手動修改） -->\n"
        f'  <script type="importmap">{json.dumps(imap, ensure_ascii=False)}</script>\n'
        f'  <link rel="stylesheet" href="{css}?v={v}">\n'
        f'  <script type="module" src="js/app.js?v={v}"></script>\n'
        "  <!-- VERSION:END -->"
    )
    html = (root / "index.html").read_text(encoding="utf-8")
    html, n = re.subn(r"<!-- VERSION:BEGIN.*?<!-- VERSION:END -->", lambda _: block, html, flags=re.S)
    assert n == 1, f"{root / 'index.html'} 找不到 VERSION 標記"
    (root / "index.html").write_text(html, encoding="utf-8")


for folder, css in (("", "css/style.css"), ("scratch", "css/app.css")):
    root = repo / folder
    if changed([str(root / "js"), str(root / "css")]):
        bump(root, css)
        print("version", v, folder or "(借用平台)")
