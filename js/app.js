(function () {
  var rawCfg = window.BLOG_CONFIG || { root: '/', search: { path: '/search.json' } };
  var isPreview = location.pathname === '/blog-preview' || location.pathname.indexOf('/blog-preview/') === 0;
  var cfg = {
    root: isPreview ? '/blog-preview/' : (rawCfg.root || '/'),
    search: {
      path: isPreview ? '/blog-preview/search.json' : ((rawCfg.search && rawCfg.search.path) || '/search.json'),
      per_page: (rawCfg.search && rawCfg.search.per_page) || 20,
    },
  };

  // 1. Theme Toggle
  var themeBtn = document.getElementById('ap-theme-btn');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
      var next = cur === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('wawa_blog_theme', next); } catch (e) {}
    });
  }

  // 2. Mobile Menu Drawer
  var mobToggle = document.getElementById('ap-mobile-toggle');
  var mobDrawer = document.getElementById('ap-mobile-drawer');
  if (mobToggle && mobDrawer) {
    mobToggle.addEventListener('click', function () {
      mobDrawer.classList.toggle('open');
    });
  }

  // 3. Reading Progress & Back-to-Top
  var progressBar = document.getElementById('reading-progress');
  var topBtn = document.getElementById('ap-top-btn');
  function onScroll() {
    var doc = document.documentElement;
    var y = window.pageYOffset || doc.scrollTop || 0;
    var max = (doc.scrollHeight || 0) - window.innerHeight;
    if (progressBar) {
      progressBar.style.width = (max > 0 ? Math.min(100, Math.max(0, (y / max) * 100)) : 0).toFixed(1) + '%';
    }
    if (topBtn) {
      topBtn.classList.toggle('show', y > 360);
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  if (topBtn) {
    topBtn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // 4. Font Size Controls on Article Page
  var prose = document.getElementById('ap-prose');
  var fDec = document.getElementById('ap-font-dec');
  var fInc = document.getElementById('ap-font-inc');
  if (prose && fDec && fInc) {
    var fontSize = 17;
    try {
      var savedFs = Number(localStorage.getItem('wawa_blog_fs'));
      if (savedFs >= 14 && savedFs <= 22) { fontSize = savedFs; prose.style.fontSize = fontSize + 'px'; }
    } catch (e) {}
    fDec.addEventListener('click', function () {
      fontSize = Math.max(14, fontSize - 1);
      prose.style.fontSize = fontSize + 'px';
      try { localStorage.setItem('wawa_blog_fs', String(fontSize)); } catch (e) {}
    });
    fInc.addEventListener('click', function () {
      fontSize = Math.min(22, fontSize + 1);
      prose.style.fontSize = fontSize + 'px';
      try { localStorage.setItem('wawa_blog_fs', String(fontSize)); } catch (e) {}
    });
  }

  // 5. One-Click Code Copy Buttons
  if (prose) {
    var blocks = prose.querySelectorAll('figure.highlight, pre');
    blocks.forEach(function (blk) {
      if (blk.tagName === 'PRE' && blk.closest('figure.highlight')) return;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ap-copy-btn';
      btn.textContent = '复制';
      btn.addEventListener('click', function () {
        var codeEl = blk.querySelector('td.code pre') || blk.querySelector('code') || blk;
        var text = codeEl ? codeEl.innerText : '';
        var done = function () {
          btn.textContent = '已复制';
          setTimeout(function () { btn.textContent = '复制'; }, 1600);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done).catch(done);
        } else {
          var ta = document.createElement('textarea');
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
          done();
        }
      });
      blk.appendChild(btn);
    });

    // Image Click Lightbox
    var lightbox = document.getElementById('ap-lightbox');
    var lightboxImg = document.getElementById('ap-lightbox-img');
    if (lightbox && lightboxImg) {
      prose.querySelectorAll('img').forEach(function (img) {
        img.addEventListener('click', function () {
          lightboxImg.src = img.currentSrc || img.src;
          lightbox.classList.add('open');
        });
      });
      lightbox.addEventListener('click', function () {
        lightbox.classList.remove('open');
      });
    }
  }

  // 6. Sticky TOC Scrollspy
  var tocBox = document.getElementById('ap-toc');
  if (tocBox && prose) {
    var tocLinks = Array.prototype.slice.call(tocBox.querySelectorAll('a[href^="#"]'));
    var headings = tocLinks.map(function (a) {
      var id = decodeURIComponent(a.getAttribute('href').slice(1));
      return { link: a, el: document.getElementById(id) };
    }).filter(function (x) { return Boolean(x.el); });

    if (headings.length) {
      window.addEventListener('scroll', function () {
        var active = headings[0];
        for (var i = 0; i < headings.length; i++) {
          if (headings[i].el.getBoundingClientRect().top <= 110) active = headings[i];
        }
        headings.forEach(function (h) { h.link.classList.toggle('active', h === active); });
      }, { passive: true });
    }
  }

  // 7. Reward Toggle
  var rewardBtn = document.getElementById('ap-reward-toggle');
  var rewardQrs = document.getElementById('ap-reward-qrs');
  if (rewardBtn && rewardQrs) {
    rewardBtn.addEventListener('click', function () {
      rewardQrs.style.display = rewardQrs.style.display === 'none' ? 'flex' : 'none';
    });
  }

  // 8. Apple Spotlight Zero-Dependency Local Full-Text Search
  var modal = document.getElementById('ap-search-modal');
  var input = document.getElementById('ap-search-input');
  var closeBtn = document.getElementById('ap-search-close');
  var filtersBox = document.getElementById('ap-search-filters');
  var statsBox = document.getElementById('ap-search-stats');
  var hitsBox = document.getElementById('ap-search-hits');

  var searchIndex = null;
  var loadingIdx = false;
  var activeCat = '';
  var activeIdx = -1;

  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function escRe(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  function hi(text, terms) {
    var safe = esc(text);
    if (!terms.length) return safe;
    return safe.replace(new RegExp('(' + terms.map(escRe).join('|') + ')', 'gi'), '<mark>$1</mark>');
  }
  function snippet(content, terms) {
    if (!content) return '';
    if (!terms.length) return esc(content.slice(0, 110)) + (content.length > 110 ? '…' : '');
    var low = content.toLowerCase();
    var pos = -1;
    for (var i = 0; i < terms.length; i++) {
      var k = low.indexOf(terms[i].toLowerCase());
      if (k !== -1 && (pos === -1 || k < pos)) pos = k;
    }
    var st = pos > 30 ? pos - 30 : 0;
    var sl = (st > 0 ? '…' : '') + content.slice(st, st + 130) + (st + 130 < content.length ? '…' : '');
    return hi(sl, terms);
  }

  function renderFilters() {
    if (!searchIndex || !filtersBox) return;
    var cats = searchIndex.categories || [];
    var html = '<button type="button" class="ap-sf-chip' + (activeCat === '' ? ' active' : '') + '" data-cat="">全部 (' + (searchIndex.total || 0) + ')</button>';
    cats.forEach(function (c) {
      html += '<button type="button" class="ap-sf-chip' + (activeCat === c.name ? ' active' : '') + '" data-cat="' + esc(c.name) + '">' + esc(c.name) + ' (' + c.count + ')</button>';
    });
    filtersBox.innerHTML = html;
    filtersBox.querySelectorAll('.ap-sf-chip').forEach(function (b) {
      b.addEventListener('click', function () {
        activeCat = b.getAttribute('data-cat') || '';
        renderFilters();
        runSearch();
        input.focus();
      });
    });
  }

  function runSearch() {
    if (!searchIndex) return;
    var t0 = Date.now();
    var raw = (input.value || '').trim();
    var terms = raw ? raw.split(/\s+/).filter(Boolean) : [];
    var matched = [];
    (searchIndex.posts || []).forEach(function (p) {
      if (activeCat && (!p.categories || p.categories.indexOf(activeCat) === -1)) return;
      if (!terms.length) { matched.push({ p: p, s: 1 }); return; }
      var tl = (p.title || '').toLowerCase();
      var gl = (p.tags || []).join(' ').toLowerCase();
      var cl = (p.categories || []).join(' ').toLowerCase();
      var bl = (p.content || '').toLowerCase();
      var score = 0;
      for (var i = 0; i < terms.length; i++) {
        var tk = terms[i].toLowerCase();
        var sc = 0;
        if (tl.indexOf(tk) !== -1) sc += 12;
        if (gl.indexOf(tk) !== -1) sc += 7;
        if (cl.indexOf(tk) !== -1) sc += 6;
        if (bl.indexOf(tk) !== -1) sc += 3;
        if (sc === 0) return;
        score += sc;
      }
      matched.push({ p: p, s: score });
    });
    if (terms.length) matched.sort(function (a, b) { return b.s - a.s; });

    var ms = Math.max(1, Date.now() - t0);
    statsBox.textContent = terms.length || activeCat
      ? '找到 ' + matched.length + ' 篇结果（' + ms + ' ms）'
      : '全部共 ' + matched.length + ' 篇文章 · 输入关键词即时全文检索';

    activeIdx = -1;
    if (!matched.length) {
      hitsBox.innerHTML = '<div class="ap-empty-hits">未找到与「' + esc(raw || activeCat) + '」相关的文章</div>';
      return;
    }

    var root = (cfg.root || '/').replace(/\/?$/, '/');
    hitsBox.innerHTML = matched.slice(0, 30).map(function (m) {
      var item = m.p;
      var meta = [item.date].concat(item.categories || []).concat((item.tags || []).map(function (t) { return '#' + t; })).filter(Boolean).join(' · ');
      var href = root + String(item.path || '').replace(/^\/+/, '');
      return '<a class="ap-hit" href="' + href + '">' +
        '<div class="ap-hit-meta">' + esc(meta) + '</div>' +
        '<div class="ap-hit-title">' + hi(item.title, terms) + '</div>' +
        '<p class="ap-hit-snippet">' + snippet(item.content || item.excerpt, terms) + '</p>' +
        '</a>';
    }).join('');
  }

  function openSearch() {
    if (!modal) return;
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
    if (!searchIndex && !loadingIdx) {
      loadingIdx = true;
      statsBox.textContent = '正在加载全站索引…';
      fetch((cfg.search && cfg.search.path) || '/search.json')
        .then(function (r) { return r.json(); })
        .then(function (d) { searchIndex = d; loadingIdx = false; renderFilters(); runSearch(); })
        .catch(function () { loadingIdx = false; statsBox.textContent = '搜索索引加载失败，请刷新重试'; });
    } else if (searchIndex) {
      renderFilters();
      runSearch();
    }
    setTimeout(function () { if (input) { input.focus(); input.select(); } }, 30);
  }

  function closeSearch() {
    if (!modal) return;
    modal.classList.remove('open');
    document.body.style.overflow = '';
  }

  document.querySelectorAll('[data-open-search]').forEach(function (el) {
    el.addEventListener('click', openSearch);
  });
  if (closeBtn) closeBtn.addEventListener('click', closeSearch);
  if (modal) modal.addEventListener('click', function (e) { if (e.target === modal) closeSearch(); });
  if (input) {
    input.addEventListener('input', runSearch);
    input.addEventListener('keydown', function (e) {
      var items = hitsBox.querySelectorAll('.ap-hit');
      if (e.key === 'ArrowDown' && items.length) {
        e.preventDefault();
        activeIdx = (activeIdx + 1) % items.length;
        items.forEach(function (it, idx) { it.classList.toggle('active', idx === activeIdx); });
        items[activeIdx].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'ArrowUp' && items.length) {
        e.preventDefault();
        activeIdx = (activeIdx - 1 + items.length) % items.length;
        items.forEach(function (it, idx) { it.classList.toggle('active', idx === activeIdx); });
        items[activeIdx].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter' && activeIdx >= 0 && items[activeIdx]) {
        e.preventDefault();
        items[activeIdx].click();
      }
    });
  }

  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      closeSearch();
      var lb = document.getElementById('ap-lightbox');
      if (lb) lb.classList.remove('open');
      return;
    }
    var tag = e.target && e.target.tagName;
    var typing = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target && e.target.isContentEditable);
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openSearch();
    } else if (!typing && e.key === '/') {
      e.preventDefault();
      openSearch();
    }
  });
})();
