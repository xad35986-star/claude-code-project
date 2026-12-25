#!/usr/bin/env python3
"""Piece kapi 匹斯咖啡 — 靜態網站建置程式

用法：python3 build.py
把 src/pages/*.html 套上共用的 <head>、頁首、頁尾，輸出到 dist/。
上線前請把 SITE_URL 改成正式網域（例如 https://www.你的網域.com），
會自動產生 canonical、Open Graph 網址與 sitemap.xml。
"""
import json, re, shutil, pathlib

SITE_URL = ""  # 例："https://www.example.com"（正式網域確定後填入）
ROOT = pathlib.Path(__file__).parent
SRC, DIST = ROOT / "src" / "pages", ROOT / "dist"

NAV = [("index.html", "home", "首頁"), ("about.html", "about", "品牌故事"), ("shop.html", "shop", "咖啡商品"),
       ("wholesale.html", "wholesale", "咖啡豆供應"), ("education.html", "education", "咖啡課程"),
       ("location.html", "location", "門市資訊"), ("contact.html", "contact", "聯絡我們")]

HEAD = """<!doctype html>
<html lang="zh-Hant-TW">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="claude:viewport-fit-sides" content="cover">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#f7f3ec">
{canonical}<meta property="og:type" content="website">
<meta property="og:site_name" content="Piece kapi 匹斯咖啡">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:locale" content="zh_TW">
{og_url}<link rel="icon" href="assets/img/mark-dog.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,500;12..96,600&family=Noto+Sans+TC:wght@300;400;500;700&display=swap">
<link rel="stylesheet" href="assets/css/style.css">
{ld}</head>
<body>
<a class="skip" href="#main">跳到主要內容</a>
<header class="site-header">
  <div class="wrap hdr">
    <a class="brand" href="index.html" aria-label="Piece kapi 匹斯咖啡 首頁"><img src="assets/img/logo-horizontal.svg" alt="Piece kapi 匹斯咖啡" width="132" height="43"></a>
    <div class="hdr-right">
      <a class="cart-link hdr-cart-m" href="cart.html" aria-label="購物車">購物車 <span class="cart-count">0</span></a>
      <button class="menu-btn" type="button" aria-expanded="false" aria-controls="site-nav">選單</button>
      <nav class="nav" id="site-nav" aria-label="主要導覽">
        <ul>
{nav}
        </ul>
        <a class="cart-link" href="cart.html">購物車 <span class="cart-count">0</span></a>
      </nav>
    </div>
  </div>
</header>
<main id="main">
"""

FOOT = """</main>
<footer class="site-footer">
  <div class="wrap">
    <div class="ft">
      <div>
        <img class="flogo" src="assets/img/logo-vertical.svg" alt="Piece kapi 匹斯咖啡" width="150" height="246" loading="lazy">
        <p class="ft-tag">Story / Piece of your day.</p>
      </div>
      <div>
        <h4>Shop</h4>
        <ul>
          <li><a href="shop.html#single-origin">精品咖啡熟豆</a></li>
          <li><a href="shop.html#blend">配方咖啡豆</a></li>
          <li><a href="shop.html#drip-bag">濾掛咖啡</a></li>
          <li><a href="shop.html#gift">禮盒商品</a></li>
        </ul>
      </div>
      <div>
        <h4>Piece kapi</h4>
        <ul>
          <li><a href="about.html">品牌故事</a></li>
          <li><a href="wholesale.html">咖啡豆供應</a></li>
          <li><a href="education.html">咖啡課程</a></li>
          <li><a href="location.html">門市資訊</a></li>
        </ul>
      </div>
      <div>
        <h4>Contact</h4>
        <ul>
          <li>LINE：<span data-store="line"></span></li>
          <li>Instagram：<span data-store="instagram"></span></li>
          <li>Facebook：<span data-store="facebook"></span></li>
          <li><a href="contact.html">商業合作聯絡</a></li>
        </ul>
      </div>
    </div>
    <div class="ft-bottom">
      <span>© <span class="en">Piece kapi</span> 匹斯咖啡．台南</span>
      <span class="en">Beans Come Alive</span>
    </div>
  </div>
</footer>
<script src="assets/js/site.js" defer></script>
</body>
</html>
"""

ORG_LD = {"@context": "https://schema.org", "@type": "CafeOrCoffeeShop", "name": "Piece kapi 匹斯咖啡",
          "alternateName": "匹斯咖啡", "slogan": "Story / Piece of your day.",
          "description": "台南精品咖啡烘焙品牌，提供精品熟豆、濾掛咖啡、外帶咖啡與商業咖啡豆供應。",
          "address": {"@type": "PostalAddress", "addressLocality": "台南市", "addressCountry": "TW"}}


def build():
    if DIST.exists():
        shutil.rmtree(DIST)
    DIST.mkdir()
    for d in ("assets", "data", "admin"):
        shutil.copytree(ROOT / d, DIST / d)
    for f in ("robots.txt", "netlify.toml", "_headers"):
        if (ROOT / f).exists():
            shutil.copy(ROOT / f, DIST / f)
    pages = []
    for src in sorted(SRC.glob("*.html")):
        raw = src.read_text(encoding="utf-8")
        m = re.match(r"<!--meta\s*(\{.*?\})\s*-->\s*", raw, re.S)
        meta = json.loads(m.group(1)) if m else {}
        body = raw[m.end():] if m else raw
        nav = "\n".join(
            '          <li><a href="%s"%s>%s</a></li>' % (href, ' aria-current="page"' if key == meta.get("nav") else "", label)
            for href, key, label in NAV)
        url = (SITE_URL.rstrip("/") + "/" + ("" if src.name == "index.html" else src.name)) if SITE_URL else ""
        ld = ""
        if src.name in ("index.html", "location.html"):
            d = dict(ORG_LD)
            if url:
                d["url"] = SITE_URL
            ld = '<script type="application/ld+json">%s</script>\n' % json.dumps(d, ensure_ascii=False)
        html = HEAD.format(title=meta.get("title", "Piece kapi 匹斯咖啡"), desc=meta.get("desc", ""), nav=nav,
                           canonical=('<link rel="canonical" href="%s">\n' % url) if url else "",
                           og_url=('<meta property="og:url" content="%s">\n' % url) if url else "", ld=ld) + body + FOOT
        (DIST / src.name).write_text(html, encoding="utf-8")
        if not meta.get("noindex"):
            pages.append(url)
    if SITE_URL:
        sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + \
             "".join("  <url><loc>%s</loc></url>\n" % u for u in pages) + "</urlset>\n"
        (DIST / "sitemap.xml").write_text(sm, encoding="utf-8")
        (DIST / "robots.txt").write_text("User-agent: *\nDisallow: /admin/\nSitemap: %s/sitemap.xml\n" % SITE_URL.rstrip("/"), encoding="utf-8")
    else:
        print("提醒：SITE_URL 尚未設定，略過 canonical 與 sitemap.xml。")
    # claude.ai 預覽用：主頁面不含 doctype/html/head/body 外框
    idx = (DIST / "index.html").read_text(encoding="utf-8")
    prev = re.sub(r"<!doctype html>\s*<html[^>]*>\s*<head>|</head>\s*<body>|</body>\s*</html>\s*$", "", idx)
    prev = prev.replace('<meta charset="utf-8">\n', "").replace('<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n', "")
    (ROOT / "preview-index.html").write_text(prev, encoding="utf-8")
    print("完成：dist/ 共 %d 頁" % len(list(DIST.glob("*.html"))))


if __name__ == "__main__":
    build()
