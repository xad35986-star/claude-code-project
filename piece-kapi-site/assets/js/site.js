/* Piece kapi 匹斯咖啡 — site script
   商品與門市資料來自 data/products.json、data/store.json（可在 /admin 後台修改）。
   購物車存在瀏覽器 localStorage；訂購單與表單透過 Netlify Forms 送進後台。 */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var NT = function (n) { return '$' + Number(n).toLocaleString('en-US'); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var PENDING = '<span class="pending">待提供</span>';

  /* ---------- storage ---------- */
  var mem = {};
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return mem[k] || d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { mem[k] = v; } }
  };

  /* ---------- data ---------- */
  var dataP = null, storeP = null;
  function getData() { return dataP || (dataP = fetch('data/products.json').then(function (r) { return r.json(); })); }
  function getStore() { return storeP || (storeP = fetch('data/store.json').then(function (r) { return r.json(); }).catch(function () { return {}; })); }
  function byId(data, id) { for (var i = 0; i < data.products.length; i++) if (data.products[i].id === id) return data.products[i]; return null; }
  function catName(data, id) { for (var i = 0; i < data.categories.length; i++) if (data.categories[i].id === id) return data.categories[i].name; return ''; }

  /* ---------- cart ---------- */
  var CART = 'pk-cart-v1';
  function cart() { return store.get(CART, []); }
  function saveCart(c) { store.set(CART, c); updateCount(); }
  function addToCart(id, qty) {
    var c = cart(), f = null;
    c.forEach(function (l) { if (l.id === id) f = l; });
    if (f) f.qty = Math.min(99, f.qty + qty); else c.push({ id: id, qty: qty });
    saveCart(c);
  }
  function updateCount() {
    var n = cart().reduce(function (s, l) { return s + l.qty; }, 0);
    $$('.cart-count').forEach(function (el) { el.textContent = n; });
  }
  function totals(data, c) {
    var sub = 0, eligQty = 0, eligSub = 0, promo = data.promo || { tiers: [], categories: [] };
    var lines = c.map(function (l) {
      var p = byId(data, l.id); if (!p) return null;
      var amt = p.price * l.qty; sub += amt;
      if (promo.categories.indexOf(p.category) > -1) { eligQty += l.qty; eligSub += amt; }
      return { p: p, qty: l.qty, amt: amt };
    }).filter(Boolean);
    var rate = 1;
    (promo.tiers || []).slice().sort(function (a, b) { return b.min_qty - a.min_qty; }).some(function (t) { if (eligQty >= t.min_qty) { rate = t.rate; return true; } return false; });
    var disc = Math.round(eligSub * (1 - rate));
    return { lines: lines, sub: sub, disc: disc, rate: rate, eligQty: eligQty, total: sub - disc };
  }

  /* ---------- toast ---------- */
  var toastT;
  function toast(html) {
    var t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.innerHTML = html; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, 2800);
  }

  /* ---------- shared renderers ---------- */
  function photo(p, ratio, note) {
    var img = p && p.image ? '<img src="' + esc(p.image) + '" alt="' + esc(p.name) + '" loading="lazy">' : '';
    return '<div class="ph ' + (ratio || 'r-4-5') + '">' + img + '<span class="ph-note"><b>Photo</b>' + esc(note || ('商品照片｜' + (p ? p.name : ''))) + '</span></div>';
  }
  function card(p) {
    var flv = (p.flavors || []).join('・');
    var origin = p.category === 'blend' ? '配方豆' + (p.roast ? '・' + p.roast : '') : p.origin;
    return '<a class="card" href="product.html#' + esc(p.id) + '">' +
      '<div style="position:relative">' + photo(p, 'r-4-5') + (p.note ? '<span class="tag" style="position:absolute;top:14px;left:50%;transform:translateX(-50%);z-index:2;background:var(--paper);font-size:.7rem;letter-spacing:.12em;padding:2px 10px;white-space:nowrap">' + esc(p.note.length > 10 ? p.note.slice(0, 10) + '…' : p.note) + '</span>' : '') + '</div>' +
      '<div class="meta"><span class="origin">' + esc(origin) + '</span><span class="code">' + esc(p.code) + '</span></div>' +
      '<h3>' + esc(p.name) + '</h3>' +
      (flv ? '<p class="flv">' + esc(flv) + '</p>' : '<p class="flv">' + esc(p.process) + '</p>') +
      '<p class="price en">' + NT(p.price) + '<small>／' + esc(p.unit) + '</small></p></a>';
  }

  /* ---------- home: featured + menu board ---------- */
  function renderFeatured(data) {
    var el = $('[data-featured]'); if (!el) return;
    el.innerHTML = data.products.filter(function (p) { return p.featured && p.available !== false; }).slice(0, 4).map(card).join('');
  }
  function renderMenuBoard(data) {
    var el = $('[data-menu-board]'); if (!el) return;
    var groups = [['單品', 'Single Origin'], ['精選', 'Special Lots'], ['特調', 'House Blends'], ['台灣', 'Taiwan']];
    el.innerHTML = groups.map(function (g) {
      var items = data.products.filter(function (p) { return p.series === g[0] && p.available !== false; });
      if (!items.length) return '';
      return '<div class="menu-group"><h3>' + g[0] + (g[0] === '特調' ? '配方' : '') + ' <small>' + g[1] + '</small></h3><ul>' + items.map(function (p) {
        var lead = p.category === 'blend' ? (p.roast || '') : p.origin;
        return '<li><a class="menu-row" href="product.html#' + esc(p.id) + '"><span class="mc">' + esc(p.code) + '</span><span class="mn"><small>' + esc(lead) + '</small>' + esc(p.name) + '</span><span class="mp">' + NT(p.price) + '</span><span class="mf">' + esc(p.process) + '｜' + esc((p.flavors || []).join(' ')) + '</span></a></li>';
      }).join('') + '</ul></div>';
    }).join('');
    $$('[data-month]').forEach(function (m) { m.textContent = data.month_label; });
    $$('[data-promo]').forEach(function (m) { m.textContent = data.promo ? data.promo.label : ''; });
  }

  /* ---------- shop ---------- */
  function renderShop(data) {
    var grid = $('[data-shop]'); if (!grid) return;
    var tabs = $('[data-tabs]'), q = $('#shop-q'), sort = $('#shop-sort'), count = $('[data-count]');
    var state = { cat: (location.hash || '').replace('#', '') || 'all', q: '', sort: 'default' };
    var ids = data.categories.map(function (c) { return c.id; });
    if (state.cat !== 'all' && ids.indexOf(state.cat) < 0) state.cat = 'all';
    tabs.innerHTML = '<button class="tab" type="button" data-cat="all">全部</button>' + data.categories.map(function (c) { return '<button class="tab" type="button" data-cat="' + c.id + '">' + esc(c.name) + '</button>'; }).join('');
    function draw() {
      $$('.tab', tabs).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.cat === state.cat ? 'true' : 'false'); });
      var kw = state.q.trim().toLowerCase();
      var list = data.products.filter(function (p) {
        if (p.available === false) return false;
        if (state.cat !== 'all' && p.category !== state.cat) return false;
        if (!kw) return true;
        return [p.code, p.name, p.origin, p.process, p.roast, p.series, p.name_en, (p.flavors || []).join(' ')].join(' ').toLowerCase().indexOf(kw) > -1;
      });
      if (state.sort === 'asc') list.sort(function (a, b) { return a.price - b.price; });
      if (state.sort === 'desc') list.sort(function (a, b) { return b.price - a.price; });
      count.textContent = '共 ' + list.length + ' 項商品';
      if (!list.length) { grid.innerHTML = '<p class="empty">找不到符合「' + esc(state.q) + '」的商品，試試產地、處理法或風味，例如「衣索比亞」「日曬」「莓果」。</p>'; return; }
      if (state.sort === 'default' && !kw) {
        var html = '';
        data.categories.forEach(function (c) {
          if (state.cat !== 'all' && state.cat !== c.id) return;
          var items = list.filter(function (p) { return p.category === c.id; });
          if (!items.length) return;
          html += '<div class="series-head"><h2>' + esc(c.name) + '</h2><span class="label">' + esc(c.en) + '</span></div><div class="grid-products">' + items.map(card).join('') + '</div>';
        });
        grid.innerHTML = html;
      } else grid.innerHTML = '<div class="grid-products">' + list.map(card).join('') + '</div>';
    }
    tabs.addEventListener('click', function (e) { var b = e.target.closest('.tab'); if (!b) return; state.cat = b.dataset.cat; try { history.replaceState(null, '', state.cat === 'all' ? location.pathname : '#' + state.cat); } catch (x) {} draw(); });
    q.addEventListener('input', function () { state.q = q.value; draw(); });
    sort.addEventListener('change', function () { state.sort = sort.value; draw(); });
    draw();
  }

  /* ---------- product detail ---------- */
  function renderProduct(data) {
    var el = $('[data-product]'); if (!el) return;
    function draw() {
      var id = decodeURIComponent((location.hash || '').replace('#', ''));
      var p = byId(data, id);
      if (!p) { el.innerHTML = '<div class="empty"><p>找不到這項商品，可能已經下架。</p><p style="margin-top:16px"><a class="link-arrow" href="shop.html">回到商店</a></p></div>'; return; }
      document.title = p.name + '｜Piece kapi 匹斯咖啡';
      var spec = [['產地', p.origin], ['處理法', p.category === 'blend' ? '' : p.process], ['烘焙度', p.roast], ['類別', catName(data, p.category)], ['規格', p.unit === '1/2 lb' ? '半磅（1/2 lb，約 227g）' : '每' + p.unit], ['備註', p.note]]
        .filter(function (r) { return r[1]; }).map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + esc(r[1]) + '</dd>'; }).join('');
      var related = data.products.filter(function (x) { return x.id !== p.id && x.category === p.category && x.available !== false; }).slice(0, 3);
      var promoOK = data.promo && data.promo.categories.indexOf(p.category) > -1;
      el.innerHTML =
        '<p class="crumbs"><a href="shop.html">商店</a> ／ <a href="shop.html#' + p.category + '">' + esc(catName(data, p.category)) + '</a> ／ ' + esc(p.code) + '</p>' +
        '<div class="pdp"><div>' + photo(p, 'r-4-5') + '</div><div class="pdp-info">' +
        '<span class="label">' + esc(p.series) + ' ' + esc(p.code) + '</span>' +
        '<div><h1>' + esc(p.name) + '</h1>' + (p.name_en ? '<p class="en-name">' + esc(p.name_en) + '</p>' : '') + '</div>' +
        '<p class="pprice">' + NT(p.price) + '<small>／' + esc(p.unit) + '</small></p>' +
        ((p.flavors || []).length ? '<div><p class="label-zh" style="margin-bottom:10px">風味描述</p><div class="flavor-big">' + p.flavors.map(function (f) { return '<span>' + esc(f) + '</span>'; }).join('') + '</div></div>' : '') +
        '<dl class="spec">' + spec + '</dl>' +
        '<div class="buy"><div class="qty"><button type="button" data-dq="-1" aria-label="減少數量">−</button><input id="pdp-qty" type="number" min="1" max="99" value="1" aria-label="數量"><button type="button" data-dq="1" aria-label="增加數量">+</button></div><button class="btn" type="button" data-add="' + esc(p.id) + '">加入購物車</button></div>' +
        (promoOK ? '<p class="form-note">' + esc(data.promo.label) + '（熟豆與配方豆合併計算）</p>' : '') + (S.shipping_note ? '<p class="form-note">' + esc(S.shipping_note) + '</p>' : '') +
        '</div></div>' +
        (related.length ? '<section class="section tight" style="border-top:1px solid var(--line)"><div class="sec-head"><span class="label">You may also like</span><h2>同類商品</h2></div><div class="grid-products three">' + related.map(card).join('') + '</div></section>' : '');
      var qty = $('#pdp-qty');
      $$('[data-dq]', el).forEach(function (b) { b.addEventListener('click', function () { qty.value = Math.max(1, Math.min(99, (parseInt(qty.value, 10) || 1) + parseInt(b.dataset.dq, 10))); }); });
      $('[data-add]', el).addEventListener('click', function () { var n = Math.max(1, Math.min(99, parseInt(qty.value, 10) || 1)); addToCart(p.id, n); toast('已加入購物車：' + esc(p.name) + ' × ' + n + '<a href="cart.html">前往結帳</a>'); });
      var ld = $('#ld-product'); if (!ld) { ld = document.createElement('script'); ld.type = 'application/ld+json'; ld.id = 'ld-product'; document.head.appendChild(ld); }
      ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Product', name: p.name, sku: p.code, brand: { '@type': 'Brand', name: 'Piece kapi 匹斯咖啡' }, description: [p.origin, p.process, (p.flavors || []).join('、')].filter(Boolean).join('｜'), offers: { '@type': 'Offer', priceCurrency: 'TWD', price: p.price, availability: 'https://schema.org/InStock' } });
      window.scrollTo(0, 0);
    }
    window.addEventListener('hashchange', draw);
    draw();
  }

  /* ---------- cart page ---------- */
  var S = {};
  function renderCart(data) {
    var el = $('[data-cart]'); if (!el) return;
    var sumEl = $('[data-summary]'), formWrap = $('[data-order-wrap]');
    function draw() {
      var t = totals(data, cart());
      if (!t.lines.length) {
        el.innerHTML = '<div class="empty"><p>購物車是空的。</p><p style="margin-top:20px"><a class="btn" href="shop.html">逛逛咖啡豆</a></p></div>';
        sumEl.hidden = true; formWrap.hidden = true; return;
      }
      sumEl.hidden = false; formWrap.hidden = false;
      el.innerHTML = '<div class="cart-lines">' + t.lines.map(function (l) {
        return '<div class="line" data-id="' + esc(l.p.id) + '">' + photo(l.p, 'r-1-1', l.p.code) +
          '<div><h3><a href="product.html#' + esc(l.p.id) + '" style="text-decoration:none">' + esc(l.p.name) + '</a></h3><p class="lmeta">' + esc(l.p.code) + '・' + NT(l.p.price) + '／' + esc(l.p.unit) + '</p></div>' +
          '<div class="lright"><span class="en">' + NT(l.amt) + '</span><div class="qty"><button type="button" data-q="-1" aria-label="減少">−</button><input type="number" min="1" max="99" value="' + l.qty + '" aria-label="數量"><button type="button" data-q="1" aria-label="增加">+</button></div><button class="rm" type="button" data-rm>移除</button></div></div>';
      }).join('') + '</div>';
      var nextTier = '';
      if (data.promo && t.eligQty > 0) {
        var tiers = data.promo.tiers.slice().sort(function (a, b) { return a.min_qty - b.min_qty; });
        for (var i = 0; i < tiers.length; i++) if (t.eligQty < tiers[i].min_qty) { nextTier = '再加 ' + (tiers[i].min_qty - t.eligQty) + ' 件咖啡豆即享 ' + Math.round(tiers[i].rate * 100) / 10 + ' 折'; break; }
      }
      sumEl.innerHTML = '<h2 style="font-size:1.1rem;font-weight:500;letter-spacing:.1em">訂單摘要</h2>' +
        '<div class="sum-row"><span>商品小計</span><span class="en">' + NT(t.sub) + '</span></div>' +
        (t.disc ? '<div class="sum-row disc"><span>多件優惠（' + Math.round(t.rate * 100) / 10 + ' 折）</span><span class="en">−' + NT(t.disc) + '</span></div>' : '') +
        shipRow(t) +
        '<div class="sum-row total"><span>合計</span><span class="en">' + NT(t.total) + '</span></div>' +
        (nextTier ? '<p class="form-note">' + nextTier + '</p>' : '') +
        '<p class="form-note">' + esc(data.promo ? data.promo.label : '') + '（熟豆與配方豆合併計算）</p>' +
        '<a class="btn" href="#order">前往下單</a>';
      buildLine(t);
    }
    function shipRow(t) {
      var th = S.free_shipping_threshold || 0;
      if (!th) return '<div class="sum-row"><span>運費</span><span>由 LINE 專人告知</span></div>';
      if (t.total >= th) return '<div class="sum-row disc"><span>運費</span><span>免運費</span></div>';
      return '<div class="sum-row"><span>運費</span><span>由 LINE 專人告知</span></div><p class="form-note">再買 ' + NT(th - t.total) + ' 即享免運（滿 ' + NT(th) + ' 免運費）</p>';
    }
    function buildLine(t) {
      var opts = $('[data-ship-opts]');
      if (!opts) return;
      if (!opts.children.length) {
        opts.innerHTML = (S.shipping_methods || []).map(function (m, i) { return '<label class="choice"><input type="radio" name="ship" value="' + esc(m) + '"' + (i === 0 ? ' checked' : '') + '> ' + esc(m) + '</label>'; }).join('');
        opts.addEventListener('change', function () { buildLine(totals(data, cart())); });
        $('#o-note').addEventListener('input', function () { buildLine(totals(data, cart())); });
      }
      var ship = $('input[name=ship]:checked'), note = $('#o-note'), th = S.free_shipping_threshold || 0;
      var txt = '您好，我想從官網訂購：\n' + t.lines.map(function (l) { return l.p.code + ' ' + l.p.name + '（' + l.p.unit + '）× ' + l.qty + ' = ' + NT(l.amt); }).join('\n') +
        '\n\n商品小計 ' + NT(t.sub) + (t.disc ? '\n多件優惠 −' + NT(t.disc) : '') + '\n合計 ' + NT(t.total) +
        (th ? (t.total >= th ? '（已達免運）' : '（未滿 ' + NT(th) + '，請告知運費）') : '') +
        (ship ? '\n配送方式：' + ship.value : '') + (note && note.value.trim() ? '\n備註：' + note.value.trim() : '');
      $('#line-text').value = txt;
      var id = S.line_id || '';
      $('#line-go').href = id ? 'https://line.me/R/oaMessage/' + encodeURIComponent(id) + '/?' + encodeURIComponent(txt) : (S.line_url || '#');
    }
    el.addEventListener('click', function (e) {
      var line = e.target.closest('.line'); if (!line) return;
      var c = cart(), id = line.dataset.id;
      if (e.target.closest('[data-rm]')) c = c.filter(function (l) { return l.id !== id; });
      var qb = e.target.closest('[data-q]');
      if (qb) c.forEach(function (l) { if (l.id === id) l.qty = Math.max(1, Math.min(99, l.qty + parseInt(qb.dataset.q, 10))); });
      saveCart(c); draw();
    });
    el.addEventListener('change', function (e) {
      if (e.target.tagName !== 'INPUT') return;
      var id = e.target.closest('.line').dataset.id, c = cart();
      c.forEach(function (l) { if (l.id === id) l.qty = Math.max(1, Math.min(99, parseInt(e.target.value, 10) || 1)); });
      saveCart(c); draw();
    });
    var copyBtn = $('#line-copy');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      var ta = $('#line-text'), st = $('#line-order .form-status');
      var ok = function () { st.className = 'form-status ok full'; st.textContent = '已複製訂單內容，請到官方 LINE ' + (S.line_id || '') + ' 貼上傳送。'; };
      var fb = function () { ta.classList.remove('sr-only'); ta.removeAttribute('aria-hidden'); ta.style.cssText = 'grid-column:1/-1;width:100%;min-height:180px;font:inherit;padding:12px;border:1px solid var(--line)'; ta.select(); st.className = 'form-status err full'; st.textContent = '無法自動複製，訂單內容已選取，請手動複製。'; };
      try { navigator.clipboard.writeText(ta.value).then(ok, fb); } catch (e) { fb(); }
    });
    draw();
  }

  /* ---------- store info ---------- */
  function renderStore(s) {
    function val(v, link) { if (!v) return PENDING; return link ? '<a href="' + esc(link) + '" target="_blank" rel="noopener">' + esc(v) + '</a>' : esc(v); }
    $$('[data-store]').forEach(function (el) {
      var k = el.dataset.store;
      if (k === 'address') el.innerHTML = s.address ? esc(s.address) : PENDING;
      if (k === 'phone') el.innerHTML = val(s.phone);
      if (k === 'email') el.innerHTML = val(s.email, s.email ? 'mailto:' + s.email : '');
      if (k === 'hours') el.innerHTML = s.hours && s.hours.length ? s.hours.map(function (h) { return '<div style="display:flex;justify-content:space-between;gap:16px"><span>' + esc(h.days) + '</span><span class="en">' + esc(h.time) + '</span></div>'; }).join('') + (s.hours_note ? '<p class="form-note" style="margin-top:6px">' + esc(s.hours_note) + '</p>' : '') : PENDING;
      if (k === 'line') el.innerHTML = s.line_url ? '<a href="' + esc(s.line_url) + '" target="_blank" rel="noopener">' + esc(s.line_id || '加入官方 LINE') + '</a>' : PENDING;
      if (k === 'instagram') el.innerHTML = s.instagram_url ? '<a href="' + esc(s.instagram_url) + '" target="_blank" rel="noopener">Instagram</a>' : PENDING;
      if (k === 'facebook') el.innerHTML = s.facebook_url ? '<a href="' + esc(s.facebook_url) + '" target="_blank" rel="noopener">Facebook</a>' : PENDING;
      if (k === 'map') { if (s.google_maps_url) { el.href = s.google_maps_url; el.removeAttribute('aria-disabled'); } else { el.removeAttribute('href'); el.setAttribute('aria-disabled', 'true'); el.innerHTML = '地圖連結待提供'; el.style.opacity = '.5'; } }
    });
    $$('[data-social]').forEach(function (el) {
      var k = el.dataset.social, url = s[k + '_url'];
      if (url) { el.href = url; } else { el.removeAttribute('href'); el.insertAdjacentHTML('beforeend', ' ' + PENDING); }
    });
    $$('[data-ship-note]').forEach(function (el) { el.textContent = s.shipping_note || ''; });
    $$('[data-cal]').forEach(function (el) { renderCal(el, s.closed_days || {}); });
  }
  function renderCal(el, closed) {
    var keys = Object.keys(closed).sort(); if (!keys.length) { el.innerHTML = '<p class="muted">本月公休日待公告</p>'; return; }
    var now = new Date(), cur = now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2);
    var key = keys.indexOf(cur) > -1 ? cur : keys[keys.length - 1];
    var y = +key.slice(0, 4), m = +key.slice(5, 7), first = new Date(y, m - 1, 1).getDay(), days = new Date(y, m, 0).getDate();
    var lead = (first + 6) % 7, off = closed[key] || [];
    var names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var h = '<div class="cal-h"><b>' + names[m - 1] + ' ' + y + '</b><span class="cal-legend"><i></i>公休日</span></div><div class="cal-g">';
    ['一', '二', '三', '四', '五', '六', '日'].forEach(function (d) { h += '<span class="dow">' + d + '</span>'; });
    for (var i = 0; i < lead; i++) h += '<span></span>';
    for (var d = 1; d <= days; d++) {
      var isOff = off.indexOf(d) > -1, isToday = key === cur && d === now.getDate();
      h += '<span class="d' + (isOff ? ' off' : '') + (isToday ? ' today' : '') + '"' + (isOff ? ' aria-label="' + m + ' 月 ' + d + ' 日公休"' : '') + '>' + d + '</span>';
    }
    el.innerHTML = h + '</div>';
  }

  /* ---------- forms (Netlify Forms) ---------- */
  function initForms() {
    $$('form[data-netlify]').forEach(function (f) {
      var status = $('.form-status', f);
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!f.checkValidity()) { f.reportValidity(); return; }
        if (f.id === 'order-form' && !cart().length) { status.className = 'form-status err'; status.textContent = '購物車是空的，請先選購商品。'; return; }
        var btn = $('button[type=submit]', f); btn.disabled = true;
        var body = new URLSearchParams(new FormData(f)).toString();
        fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body })
          .then(function (r) { if (!r.ok) throw new Error(r.status); })
          .then(function () {
            status.className = 'form-status ok';
            status.textContent = f.dataset.success || '已收到你的資料，我們會盡快與你聯絡。';
            f.reset();
            if (f.id === 'order-form') document.dispatchEvent(new Event('pk:order-sent'));
          })
          .catch(function () {
            status.className = 'form-status err';
            status.textContent = '目前無法送出。如果你正在看預覽版，網站部署到 Netlify 後表單才會開始運作；正式網站遇到這個訊息，請改用官方 LINE 聯絡我們。';
          })
          .then(function () { btn.disabled = false; });
      });
    });
  }

  /* ---------- header ---------- */
  function initHeader() {
    var h = $('.site-header'), btn = $('.menu-btn'), nav = $('#site-nav');
    var onScroll = function () { if (h) h.classList.toggle('scrolled', window.scrollY > 8); };
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
    if (btn && nav) btn.addEventListener('click', function () { var o = nav.classList.toggle('open'); btn.setAttribute('aria-expanded', o ? 'true' : 'false'); btn.textContent = o ? '關閉' : '選單'; });
    $$('img[data-photo]').forEach(function (img) { img.addEventListener('error', function () { img.remove(); }); if (img.complete && !img.naturalWidth) img.remove(); });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initHeader(); updateCount(); initForms();
    getStore().then(renderStore);
    if ($('[data-featured],[data-menu-board],[data-shop],[data-product],[data-cart]')) {
      Promise.all([getData(), getStore()]).then(function (r) { var d = r[0]; S = r[1] || {}; renderFeatured(d); renderMenuBoard(d); renderShop(d); renderProduct(d); renderCart(d); })
        .catch(function () { $$('[data-featured],[data-menu-board],[data-shop],[data-product],[data-cart]').forEach(function (el) { el.innerHTML = '<p class="empty">商品資料暫時無法載入，請重新整理頁面。</p>'; }); });
    }
  });
})();
