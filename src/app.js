(function () {
  'use strict';
  var GS = window.GS || { base: '', rates: { USD: 1 } };
  var RATES = GS.rates || { USD: 1 };

  // ---------- storage (may be blocked) ----------
  function getPref(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function setPref(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }

  // ---------- currency ----------
  function guessCurrency() {
    var l = (navigator.language || 'en-US').toLowerCase();
    if (l === 'en-gb') return 'GBP';
    if (l === 'en-au') return 'AUD';
    if (l === 'en-ca' || l === 'fr-ca') return 'CAD';
    if (/^(fr|de|es|it|nl|pt-pt|fi|el|sk|sl|et|lv|lt|ga|mt)/.test(l) || l === 'en-ie') return 'EUR';
    return 'USD';
  }
  var cur = getPref('cur') || guessCurrency();
  if (!RATES[cur]) cur = 'USD';
  var nfCache = {};
  function fmt(v, c) {
    var whole = Math.abs(v - Math.round(v)) < 0.005;
    var key = c + (whole ? 0 : 2);
    if (!nfCache[key]) nfCache[key] = new Intl.NumberFormat('en-US', { style: 'currency', currency: c, minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 });
    return nfCache[key].format(v);
  }
  function convert(amount, from, to) { return amount / (RATES[from] || 1) * (RATES[to] || 1); }
  function usd(v) { return fmt(Math.round(convert(v, 'USD', cur) * 100) / 100, cur); }
  function applyCurrency(scope) {
    var els = (scope || document).querySelectorAll('[data-usd]');
    for (var i = 0; i < els.length; i++) els[i].textContent = usd(Number(els[i].getAttribute('data-usd')));
    var approx = (scope || document).querySelectorAll('.approx');
    for (var j = 0; j < approx.length; j++) {
      var row = approx[j].closest('td, .best-price');
      var nat = row && row.querySelector('[data-cur]');
      approx[j].hidden = !!(nat && nat.getAttribute('data-cur') === cur);
    }
  }
  var sel = document.getElementById('cur');
  if (sel) {
    sel.value = cur;
    sel.addEventListener('change', function () { cur = sel.value; setPref('cur', cur); applyCurrency(); });
  }
  applyCurrency();

  // ---------- search ----------
  // Every .search box (the header one, and the big one on the home page) searches the same product list.
  var index = null, loading = false, waiting = [];
  function norm(s) { return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function loadIndex(cb) {
    if (index) return cb();
    waiting.push(cb);
    if (loading) return;
    loading = true;
    fetch(GS.base + '/data/search.json').then(function (r) { return r.json(); }).then(function (d) {
      index = d.map(function (x) { return { t: x[0], s: x[1], p: x[2], n: norm(x[0]) }; });
      var w = waiting; waiting = [];
      w.forEach(function (f) { f(); });
    }).catch(function () { loading = false; waiting = []; });
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function setupSearch(box) {
    var q = box.querySelector('input[type=search]');
    var qres = box.querySelector('.q-res');
    if (!q || !qres) return;
    var active = -1;
    function run() {
      var terms = norm(q.value.trim()).split(/\s+/).filter(Boolean);
      if (!terms.length) { qres.hidden = true; return; }
      var hits = [];
      for (var i = 0; i < index.length && hits.length < 12; i++) {
        var it = index[i], ok = true;
        for (var j = 0; j < terms.length; j++) if (it.n.indexOf(terms[j]) < 0) { ok = false; break; }
        if (ok) hits.push(it);
      }
      active = -1;
      qres.innerHTML = hits.length ? hits.map(function (h) {
        return '<a href="' + GS.base + '/p/' + h.s + '/"><span>' + esc(h.t) + '</span><span class="q-price">' + usd(h.p) + '</span></a>';
      }).join('') : '<a>No product found</a>';
      qres.hidden = false;
    }
    q.addEventListener('focus', function () { loadIndex(function () {}); });
    q.addEventListener('input', function () { loadIndex(run); });
    q.addEventListener('keydown', function (e) {
      var links = qres.querySelectorAll('a[href]');
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        active = Math.max(0, Math.min(links.length - 1, active + (e.key === 'ArrowDown' ? 1 : -1)));
        for (var i = 0; i < links.length; i++) links[i].classList.toggle('on', i === active);
      } else if (e.key === 'Enter' && links.length) {
        e.preventDefault();
        location.href = links[Math.max(0, active)].href;
      } else if (e.key === 'Escape') { qres.hidden = true; }
    });
    // The home page box has a Search button: it opens the first result.
    if (box.tagName === 'FORM') box.addEventListener('submit', function (e) {
      e.preventDefault();
      loadIndex(function () {
        run();
        var first = qres.querySelector('a[href]');
        if (first) location.href = first.href; else q.focus();
      });
    });
    document.addEventListener('click', function (e) { if (!box.contains(e.target)) qres.hidden = true; });
  }
  var boxes = document.querySelectorAll('.search');
  for (var bi = 0; bi < boxes.length; bi++) setupSearch(boxes[bi]);

  // ---------- animated counters (home page) ----------
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function countUp(el) {
    var target = Number(el.getAttribute('data-count'));
    var start = null, dur = 1400;
    function step(ts) {
      if (start === null) start = ts;
      var t = Math.min(1, (ts - start) / dur);
      var eased = 1 - Math.pow(1 - t, 3);
      el.textContent = Math.round(target * eased).toLocaleString('en-US');
      if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  if (!reduceMotion) {
    var counters = document.querySelectorAll('[data-count]');
    for (var ci = 0; ci < counters.length; ci++) { counters[ci].textContent = '0'; countUp(counters[ci]); }
  }

  // ---------- photos behind the home title ----------
  // The first photo comes with the page. The others load once the page has loaded, then the photos fade into each
  // other every 6 seconds. Nothing more is loaded with reduced motion or the browser's data saver.
  var heroMedia = document.querySelector('.hero-media');
  var saveData = navigator.connection && navigator.connection.saveData;
  if (heroMedia && !reduceMotion && !saveData) {
    window.addEventListener('load', function () {
      var slides = heroMedia.querySelectorAll('img');
      for (var si = 1; si < slides.length; si++) {
        slides[si].srcset = slides[si].getAttribute('data-srcset');
        slides[si].src = slides[si].getAttribute('data-src');
      }
      var cur = 0;
      setInterval(function () {
        if (document.hidden) return;
        var next = (cur + 1) % slides.length;
        if (!slides[next].complete || !slides[next].naturalWidth) return;
        slides[cur].classList.remove('on');
        slides[next].classList.add('on');
        cur = next;
      }, 6000);
    });
  }

  // ---------- product page size & colour filter + preset-size handoff ----------
  function getSess(k) { try { return sessionStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function setSess(k, v) { try { if (v) sessionStorage.setItem(k, v); else sessionStorage.removeItem(k); } catch (e) { /* ignore */ } }

  var presetGrids = document.querySelectorAll('.grid[data-preset-size]');
  for (var pg = 0; pg < presetGrids.length; pg++) {
    presetGrids[pg].addEventListener('click', function (e) {
      if (e.target.closest('a.card')) setSess('gs_pref_size', this.getAttribute('data-preset-size') || '');
    });
  }

  var pdpTbody = document.getElementById('offers-tbody');
  var pdpFilters = document.querySelector('[data-pdp-filters]');
  if (pdpTbody) {
    var selSize = 'all', selColor = 'all';
    var bLabel = document.getElementById('best-label');
    var bPrice = document.getElementById('best-price');
    var bStore = document.getElementById('best-store');
    var bVariant = document.getElementById('best-variant');
    var bCta = document.getElementById('best-cta');
    var emptyTr = document.getElementById('offers-empty');

    function applyPdpFilters() {
      var rows = Array.prototype.slice.call(pdpTbody.querySelectorAll('tr[data-offer-row]'));
      var vis = 0;
      rows.forEach(function (r) {
        var inSt = r.getAttribute('data-instock') === '1';
        var curCode = r.getAttribute('data-store-cur') || 'USD';
        var rColors = (r.getAttribute('data-colors') || '').split(',').filter(Boolean);
        if (selColor !== 'all' && rColors.indexOf(selColor) < 0) {
          r.hidden = true; r.dataset.sortStk = '-1'; return;
        }
        var nat = Number(r.getAttribute('data-def-nat'));
        var uVal = Number(r.getAttribute('data-def-usd'));
        var cmp = Number(r.getAttribute('data-def-cmp') || '0');
        var url = r.getAttribute('data-def-url') || '';
        var szText = r.getAttribute('data-def-sizes') || '';
        var cLabel = r.getAttribute('data-def-color') || '';

        if (selSize !== 'all') {
          if (!inSt) { r.hidden = true; r.dataset.sortStk = '-1'; return; }
          var vars = [];
          try { vars = JSON.parse(r.getAttribute('data-variants') || '[]'); } catch (e) { vars = []; }
          var hits = vars.filter(function (v) { return v[0] === selSize || v[1] === selSize; });
          if (!hits.length) { r.hidden = true; r.dataset.sortStk = '-1'; return; }
          hits.sort(function (a, b) { return a[3] - b[3]; });
          var bestV = hits[0];
          nat = bestV[2]; uVal = bestV[3]; cmp = bestV[4] || 0; url = bestV[5] || url;
          var exactSzs = [];
          hits.forEach(function (hv) { if (hv[1] && exactSzs.indexOf(hv[1]) < 0) exactSzs.push(hv[1]); });
          szText = exactSzs.join(' · ') || selSize;
        }

        r.hidden = false;
        if (inSt) vis++;
        r.dataset.sortStk = inSt ? '1' : '0';
        r.dataset.sortUsd = String(uVal);
        r.dataset.actNat = String(nat);
        r.dataset.actUsd = String(uVal);
        r.dataset.actCmp = String(cmp);
        r.dataset.actUrl = url;
        r.dataset.actSz = szText;
        r.dataset.actCol = cLabel;

        var pCell = r.querySelector('[data-row-price]');
        if (pCell) {
          pCell.innerHTML = '<strong data-amt="' + nat + '" data-cur="' + esc(curCode) + '">' + fmt(nat, curCode) + '</strong>' +
            (cmp > nat ? ' <s data-amt="' + cmp + '" data-cur="' + esc(curCode) + '">' + fmt(cmp, curCode) + '</s>' : '') +
            '<span class="approx small"' + (curCode === cur ? ' hidden' : '') + '>≈ <span class="pr" data-usd="' + uVal + '">' + usd(uVal) + '</span></span>';
        }
        var zCell = r.querySelector('[data-row-sizes]');
        if (zCell) zCell.textContent = inSt ? (szText || '—') : 'Out of stock';
        var dBtn = r.querySelector('[data-row-deal]');
        if (dBtn) dBtn.href = url;
      });

      rows.sort(function (a, b) {
        return (Number(b.dataset.sortStk || 0) - Number(a.dataset.sortStk || 0)) || (Number(a.dataset.sortUsd || 999999) - Number(b.dataset.sortUsd || 999999));
      });
      rows.forEach(function (r) { pdpTbody.appendChild(r); });
      if (emptyTr) { emptyTr.hidden = vis > 0; pdpTbody.appendChild(emptyTr); }

      var win = null;
      rows.forEach(function (r) {
        r.classList.remove('best');
        var dBtn = r.querySelector('[data-row-deal]');
        if (!r.hidden && r.dataset.sortStk === '1' && !win) {
          r.classList.add('best');
          if (dBtn) dBtn.classList.remove('ghost');
          win = r;
        } else if (dBtn && r.getAttribute('data-instock') === '1') {
          dBtn.classList.add('ghost');
        }
      });

      if (win && bPrice && bStore && bCta && bLabel) {
        var sName = win.getAttribute('data-store-name') || 'Store';
        var sCur = win.getAttribute('data-store-cur') || 'USD';
        var wNat = Number(win.dataset.actNat);
        var wUsd = Number(win.dataset.actUsd);
        var wCmp = Number(win.dataset.actCmp || '0');
        bLabel.textContent = selSize !== 'all' || selColor !== 'all'
          ? 'Best price for selected filter (' + vis + (vis === 1 ? ' offer' : ' offers') + ')'
          : 'Best price today';
        bPrice.innerHTML = '<span data-amt="' + wNat + '" data-cur="' + esc(sCur) + '">' + fmt(wNat, sCur) + '</span> <span class="approx"' + (sCur === cur ? ' hidden' : '') + '>≈ <span class="pr" data-usd="' + wUsd + '">' + usd(wUsd) + '</span></span>';
        bStore.innerHTML = 'at <strong>' + esc(sName) + '</strong>' + (wCmp > wNat ? ' · was <span data-amt="' + wCmp + '" data-cur="' + esc(sCur) + '">' + fmt(wCmp, sCur) + '</span>' : '');
        bCta.href = win.dataset.actUrl;
        bCta.textContent = 'View deal at ' + sName;
        if (bVariant) {
          if (selSize !== 'all' || selColor !== 'all') {
            var parts = [win.dataset.actCol || '', selSize !== 'all' ? 'size ' + (win.dataset.actSz || selSize) : ''].filter(Boolean);
            bVariant.innerHTML = parts.length ? 'This price: <strong>' + esc(parts.join(' · ')) + '</strong>' : '';
            bVariant.hidden = !parts.length;
          } else {
            var dv = bVariant.getAttribute('data-def-variant') || '';
            bVariant.innerHTML = dv ? 'This price: ' + dv : '';
            bVariant.hidden = !dv;
          }
        }
      }
      applyCurrency(pdpTbody.closest('main') || document);
    }

    if (pdpFilters) {
      var szBtns = pdpFilters.querySelectorAll('[data-pdp-size]');
      var clBtns = pdpFilters.querySelectorAll('[data-pdp-color]');
      for (var sb = 0; sb < szBtns.length; sb++) {
        szBtns[sb].addEventListener('click', function () {
          selSize = this.getAttribute('data-pdp-size') || 'all';
          for (var k = 0; k < szBtns.length; k++) szBtns[k].classList.toggle('on', szBtns[k] === this);
          applyPdpFilters();
        });
      }
      for (var cb = 0; cb < clBtns.length; cb++) {
        clBtns[cb].addEventListener('click', function () {
          selColor = this.getAttribute('data-pdp-color') || 'all';
          for (var k = 0; k < clBtns.length; k++) clBtns[k].classList.toggle('on', clBtns[k] === this);
          applyPdpFilters();
        });
      }
    }
    var rstPdp = document.getElementById('pdp-reset');
    if (rstPdp) rstPdp.addEventListener('click', function () {
      selSize = 'all'; selColor = 'all';
      if (pdpFilters) {
        var allP = pdpFilters.querySelectorAll('[data-pdp-size],[data-pdp-color]');
        for (var k = 0; k < allP.length; k++) {
          var v = allP[k].getAttribute('data-pdp-size') || allP[k].getAttribute('data-pdp-color');
          allP[k].classList.toggle('on', v === 'all');
        }
      }
      applyPdpFilters();
    });

    var prefSz = getSess('gs_pref_size');
    if (prefSz) {
      setSess('gs_pref_size', '');
      var hitBtn = pdpFilters && pdpFilters.querySelector('[data-pdp-size="' + CSS.escape(prefSz) + '"]');
      if (hitBtn) hitBtn.click();
    }
  }

  // ---------- category browsing ----------
  var browse = document.getElementById('browse');
  if (!browse) return;
  var grid = document.getElementById('grid');
  var countEl = document.getElementById('count');
  var more = document.getElementById('more');
  var sortSel = document.getElementById('sort');
  var form = document.getElementById('filters');
  var range = form.querySelector('input[name=pmax]');
  var rangeOut = document.getElementById('pmax-out');
  var MAX = Number(browse.getAttribute('data-max'));
  var TYPE = browse.getAttribute('data-type') || '';
  var data = null, shown = 48, list = [];
  var COLORS = { white: '#f7f7f4', unbleached: '#e6d9bd', blue: '#2f6fd6', navy: '#1f2a52', black: '#141414', grey: '#8a8d91', green: '#3f7d4a', red: '#c23b3b', pink: '#e58bb0', purple: '#7b4bb7', yellow: '#e6c229', orange: '#e8892b', brown: '#7a4f2a', camo: 'linear-gradient(135deg,#556b2f 0 33%,#8b7d5a 33% 66%,#3b3a2a 66%)' };

  form.querySelector('.filters-toggle').addEventListener('click', function () {
    var open = form.classList.toggle('open');
    this.setAttribute('aria-expanded', String(open));
  });
  // Filter pills (<details>): one list open at a time, closed by a click elsewhere or Escape.
  var pills = form.querySelectorAll('details.facet');
  function closePills(except) { for (var i = 0; i < pills.length; i++) if (pills[i] !== except) pills[i].open = false; }
  form.addEventListener('toggle', function (e) { if (e.target.open) closePills(e.target); }, true);
  document.addEventListener('click', function (e) { if (!e.target.closest('details.facet')) closePills(null); });
  form.addEventListener('keydown', function (e) {
    var d = e.target.closest && e.target.closest('details.facet');
    if (e.key === 'Escape' && d && d.open) { d.open = false; d.querySelector('summary').focus(); }
  });
  // Each pill shows how many choices are ticked (or the price limit).
  function markPills(f) {
    for (var i = 0; i < pills.length; i++) {
      var d = pills[i], s = d.querySelector('summary');
      var v = d.getAttribute('data-facet') === 'pmax' ? (f.pmax < MAX ? usd(f.pmax) : '') : String(d.querySelectorAll('input:checked').length || '');
      if (v) s.setAttribute('data-n', v); else s.removeAttribute('data-n');
    }
  }

  // With a size filter, p.e is the offer shown: the cheapest in-stock offer that has one of the chosen sizes
  // (see sizeOffers in build.mjs). Without one, p.e is null and the card shows the product's best price.
  function price(p) { return p.e ? p.e.p : p.p; }
  function disc(p) { return p.e ? p.e.d : p.d; }
  function card(p) {
    var e = p.e, pr = price(p), d = disc(p);
    return '<a class="card" href="' + GS.base + '/p/' + p.s + '/"><div class="card-img">' +
      (p.i ? '<img src="' + esc(p.i) + '" alt="' + esc(p.b + ' ' + p.t) + '" loading="lazy" decoding="async" width="400" height="400">' : '') +
      (d >= 5 ? '<span class="badge sale">−' + d + '%</span>' : '') +
      (p.n > 1 ? '<span class="badge multi">' + p.n + ' stores</span>' : '<span class="badge multi single">1 store</span>') +
      '</div><div class="card-body"><div class="card-brand">' + esc(p.b) + (TYPE ? '<span> · ' + esc(TYPE) + '</span>' : '') + '</div><div class="card-title">' + esc(p.t) + '</div>' +
      '<div class="card-colors">' + p.c.slice(0, 6).map(function (c) { return '<span class="sw" style="background:' + COLORS[c] + '" title="' + c + '"></span>'; }).join('') + '</div>' +
      '<div class="card-price"><span class="from">from</span> <span class="pr" data-usd="' + pr + '">' + usd(pr) + '</span>' +
      (e && !e.own ? (e.cu > 0 ? ' <s data-usd="' + e.cu + '">' + usd(e.cu) + '</s>' : '') : (p.cp > 0 ? ' <s>' + fmt(p.cp, p.cc) + '</s>' : '')) +
      '</div><div class="card-store">at ' + esc(e ? e.st : p.st) +
      (e ? ' · <span class="in-size">in ' + esc(e.in.join(', ')) + '</span>' : (p.fz ? ' · <span class="few">' + esc(p.fz) + ' only</span>' : '')) + '</div></div></a>';
  }
  function sizeOffer(p, zs) {
    var e = null;
    zs.forEach(function (z) {
      if (p.z.indexOf(z) < 0) return;
      var o = p.zo && p.zo[z];
      var c = o ? { p: o[0], st: o[1], cu: o[2], d: o[2] > 0 ? Math.round((1 - o[0] / o[2]) * 100) : 0, own: false }
        : { p: p.p, st: p.st, d: p.d, own: true };
      if (!e || c.p < e.p) { e = c; e.in = [z]; } else if (c.p === e.p && c.st === e.st) e.in.push(z);
    });
    return e;
  }

  function readFilters() {
    var f = { pmax: Number(range.value), sale: false, multi: false, sets: {} };
    var boxes = form.querySelectorAll('input[type=checkbox]');
    for (var i = 0; i < boxes.length; i++) {
      var b = boxes[i];
      if (!b.checked) continue;
      if (b.name === 'sale') f.sale = true;
      else if (b.name === 'multi') f.multi = true;
      else (f.sets[b.name] = f.sets[b.name] || []).push(b.value);
    }
    return f;
  }
  function match(p, f) {
    if (price(p) > f.pmax && f.pmax < MAX) return false;
    // o1: one size left, not promoted as a deal, unless the visitor filters on sizes (then it may be their size)
    if (f.sale && (disc(p) < 5 || (p.o1 && !p.e))) return false;
    if (f.multi && p.n < 2) return false;
    var s = f.sets;
    if (s.a && s.a.indexOf(p.a) < 0) return false;
    if (s.b && s.b.indexOf(p.b) < 0) return false;
    if (s.z && !s.z.some(function (z) { return p.z.indexOf(z) >= 0; })) return false;
    if (s.c && !s.c.some(function (c) { return p.c.indexOf(c) >= 0; })) return false;
    if (s.w && s.w.indexOf(p.w) < 0) return false;
    if (s.v && s.v.indexOf(p.v) < 0) return false;
    if (s.y && s.y.indexOf(p.y) < 0) return false;
    if (s.x) { if (s.x.indexOf('l') >= 0 && !p.l) return false; if (s.x.indexOf('f') >= 0 && !p.f) return false; }
    return true;
  }
  var SORTS = {
    pop: function (a, b) { return b.sc - a.sc; },
    asc: function (a, b) { return price(a) - price(b); },
    desc: function (a, b) { return price(b) - price(a); },
    disc: function (a, b) { return disc(b) - disc(a) || b.sc - a.sc; },
  };
  function render() {
    grid.innerHTML = list.slice(0, shown).map(card).join('');
    countEl.textContent = list.length + (list.length === 1 ? ' product' : ' products');
    more.hidden = list.length <= shown;
  }
  function update(keepShown) {
    if (!data) return;
    var f = readFilters();
    rangeOut.textContent = f.pmax >= MAX ? 'Any' : usd(f.pmax);
    markPills(f);
    var zs = f.sets.z;
    data.forEach(function (p) { p.e = zs ? sizeOffer(p, zs) : null; });
    list = data.filter(function (p) { return match(p, f); }).sort(SORTS[sortSel.value] || SORTS.pop);
    if (!keepShown) shown = 48;
    render();
    syncUrl(f);
  }
  function syncUrl(f) {
    var params = new URLSearchParams();
    Object.keys(f.sets).forEach(function (k) { params.set(k, f.sets[k].join(',')); });
    if (f.sale) params.set('sale', '1');
    if (f.multi) params.set('multi', '1');
    if (f.pmax < MAX) params.set('pmax', String(f.pmax));
    if (sortSel.value !== 'pop') params.set('sort', sortSel.value);
    var qs = params.toString();
    history.replaceState(null, '', location.pathname + (qs ? '?' + qs : ''));
  }
  function restoreUrl() {
    var params = new URLSearchParams(location.search);
    var any = false;
    params.forEach(function (val, key) {
      if (key === 'pmax') { range.value = val; any = true; return; }
      if (key === 'sort') { sortSel.value = val; any = true; return; }
      val.split(',').forEach(function (v) {
        var box = form.querySelector('input[name="' + key + '"][value="' + CSS.escape(v) + '"]');
        if (box) { box.checked = true; any = true; }
      });
    });
    return any;
  }

  var hadParams = restoreUrl();
  fetch(browse.getAttribute('data-src')).then(function (r) { return r.json(); }).then(function (d) {
    data = d;
    if (hadParams) update(); else { list = data.slice().sort(SORTS.pop); }
    rangeOut.textContent = Number(range.value) >= MAX ? 'Any' : usd(Number(range.value));
  });
  grid.addEventListener('click', function (e) {
    if (!e.target.closest('a.card')) return;
    var checkedSz = form.querySelector('input[name="z"]:checked');
    setSess('gs_pref_size', checkedSz ? checkedSz.value : '');
  });
  form.addEventListener('change', function () { update(); });
  range.addEventListener('input', function () { update(); });
  sortSel.addEventListener('change', function () { update(); });
  more.addEventListener('click', function () {
    if (!data) return;
    if (!list.length) list = data.slice().sort(SORTS[sortSel.value] || SORTS.pop);
    shown += 48;
    render();
  });
  document.getElementById('reset').addEventListener('click', function () {
    var boxes = form.querySelectorAll('input[type=checkbox]');
    for (var i = 0; i < boxes.length; i++) boxes[i].checked = false;
    range.value = MAX;
    sortSel.value = 'pop';
    update();
  });
})();
