#!/usr/bin/env python3
"""簡易版豆單：python3 build.py
讀取同資料夾的 products.json，產生單一檔案 index.html（可直接上傳任何主機）。
換月份或改價格：修改同資料夾的 products.json 後重新執行。"""
import json, pathlib, urllib.parse
HERE = pathlib.Path(__file__).parent
SITE = HERE
t = (HERE / "template.html").read_text(encoding="utf-8")
data = json.loads((HERE / "products.json").read_text(encoding="utf-8"))
keep = ["id", "code", "category", "series", "origin", "name", "name_en", "process", "roast", "flavors", "price", "unit", "note", "bundle", "drip", "available"]
data = {"month_label": data["month_label"], "products": [{k: p[k] for k in keep if k in p} for p in data["products"]]}
logo = (SITE / "assets/logo-horizontal.svg").read_text(encoding="utf-8")
fav = urllib.parse.quote((SITE / "assets/mark-dog.svg").read_text(encoding="utf-8"))
body = t.replace("{{data}}", json.dumps(data, ensure_ascii=False)).replace("{{logo}}", logo).replace("{{favicon}}", fav)
(HERE / "preview.html").write_text(body, encoding="utf-8")
full = ('<!doctype html>\n<html lang="zh-Hant-TW">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n')
head_end = body.index("</style>") + len("</style>")
full += body[:head_end] + "\n</head>\n<body>\n" + body[head_end:] + "\n</body>\n</html>\n"
(HERE / "index.html").write_text(full, encoding="utf-8")
print("完成：index.html", len(full), "bytes")
