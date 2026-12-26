/* 全站交互。相册见 gallery.js，阅读设置和续读见 reading.js。 */
// key 用于避免连续重复，reply 是 Hana 的回应。
var GREET_POOL = {
  first: [
    {
      text: '啊，你好。随便看看吧。',
      reply: '我叫 Hana。一直坐这儿的。',
      mood: 'normal',
      key: 'first0',
    },
    {
      text: '第一次来啊。嗯……先看哪篇好呢。',
      reply: '要不先去看猫？在生活随笔里。',
      mood: 'curious',
      key: 'first1',
    },
  ],
  comeback: [
    {
      text: '好久不见。还是这个地址。',
      reply: '我没搬家，还是右下角。',
      mood: 'happy',
      key: 'comeback0',
    },
  ],
  milestone5: [
    {
      text: '又碰上了。',
      reply: '我好像认得你。',
      mood: 'happy',
      key: 'milestone50',
    },
  ],
  milestone10: [
    {
      text: '今天就不客气了，自己坐啊。',
      reply: '我坐这儿，你随意。',
      mood: 'shy',
      key: 'milestone100',
    },
  ],
  sameDay2: [
    {
      text: '咦，刚刚是不是见过。',
      reply: '我才刚站好。',
      mood: 'curious',
      key: 'sameDay20',
    },
  ],
  sameDay3Plus: [
    {
      text: '嗯，我也常常点开自己的博客。',
      reply: '你刷新一次，我就得重新站好。',
      mood: 'shy',
      key: 'sameDay3Plus0',
    },
    {
      text: '又绕回来了。 ( ´ ▽ ` )',
      reply: '这一页我挺熟。',
      mood: 'normal',
      key: 'sameDay3Plus1',
    },
  ],
  morning: [
    {
      text: '早。还有点没睡醒。',
      reply: '我的眼睛还没完全睁开。',
      mood: 'sleepy',
      key: 'morning0',
    },
  ],
  day: [
    {
      text: '今天从哪儿翻起呢。',
      reply: '我喜欢照片里那只猫。',
      mood: 'thinking',
      key: 'day0',
    },
    {
      text: '坐会儿吧。我把窗户开着。',
      reply: '右下角有点漏风。',
      mood: 'normal',
      key: 'day1',
    },
  ],
  evening: [
    {
      text: '傍晚好。这个说法是不是有点怪。',
      reply: '晚上好。练过了。',
      mood: 'shy',
      key: 'evening0',
    },
  ],
  night: [
    {
      text: '……你也没睡啊。',
      reply: '这个点居然还有人戳我。',
      mood: 'sleepy',
      key: 'night0',
    },
  ],
  spring: [
    {
      text: '春天一到，就有点坐不住。',
      reply: '我也想出去转转。',
      mood: 'happy',
      key: 'spring0',
    },
  ],
  summer: [
    {
      text: '夏天的傍晚可以再长一点。',
      reply: '我这里晒不到太阳。',
      mood: 'normal',
      key: 'summer0',
    },
  ],
  autumn: [
    {
      text: '又到了翻相册的季节。',
      reply: '我最喜欢九月那几张。',
      mood: 'happy',
      key: 'autumn0',
    },
  ],
  winter: [
    {
      text: '冬天到了。手打字有点慢。',
      reply: '还好我不用打字。',
      mood: 'normal',
      key: 'winter0',
    },
  ],
};

var GREET_STORAGE_KEY = 'blog_greet_v1';
var GREET_SESSION_KEY = 'greet-session-hana';

function pad2(n) {
  return n < 10 ? '0' + n : String(n);
}
function toDateStr(d) {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}
function diffDays(prevStr, currStr) {
  if (!prevStr || !currStr) return 0;
  var p = prevStr.split('-').map(Number);
  var c = currStr.split('-').map(Number);
  if (p.length !== 3 || c.length !== 3) return 0;
  var t1 = Date.UTC(p[0], p[1] - 1, p[2]);
  var t2 = Date.UTC(c[0], c[1] - 1, c[2]);
  return Math.round((t2 - t1) / 86400000);
}
function getTimeBucket(hour) {
  if (hour >= 5 && hour <= 9) return 'morning';
  if (hour >= 10 && hour <= 16) return 'day';
  if (hour >= 17 && hour <= 20) return 'evening';
  return 'night';
}
function getSeasonBucket(month1to12) {
  if (month1to12 >= 3 && month1to12 <= 5) return 'spring';
  if (month1to12 >= 6 && month1to12 <= 8) return 'summer';
  if (month1to12 >= 9 && month1to12 <= 11) return 'autumn';
  return 'winter';
}
function pickFromPool(arr, lastKey, rand) {
  var filtered =
    arr.length > 1
      ? arr.filter(function (x) {
          return x.key !== lastKey;
        })
      : arr;
  var idx = Math.floor(rand() * filtered.length);
  if (idx >= filtered.length) idx = filtered.length - 1;
  return filtered[idx];
}

/* 纯函数：供浏览器与 Node 单元测试共用 */
function computeGreeting(prevState, now, rand) {
  rand = rand || Math.random;
  now = now || new Date();
  var today = toDateStr(now);
  var hour = now.getHours();
  var timeBucket = getTimeBucket(hour);
  var seasonBucket = getSeasonBucket(now.getMonth() + 1);

  var st = {
    totalVisits: (prevState && prevState.totalVisits) || 0,
    todayDate: (prevState && prevState.todayDate) || '',
    todayCount: (prevState && prevState.todayCount) || 0,
    lastVisitDate: (prevState && prevState.lastVisitDate) || '',
    lastLineKey: (prevState && prevState.lastLineKey) || '',
    hit5: Boolean(prevState && prevState.hit5),
    hit10: Boolean(prevState && prevState.hit10),
  };

  var isFirst = st.totalVisits === 0;
  var gap = !isFirst && st.lastVisitDate ? diffDays(st.lastVisitDate, today) : 0;

  st.totalVisits += 1;
  if (st.todayDate === today) {
    st.todayCount += 1;
  } else {
    st.todayDate = today;
    st.todayCount = 1;
  }

  var bucket = '';
  var chosen = null;

  if (isFirst) {
    bucket = 'first';
    chosen = pickFromPool(GREET_POOL.first, st.lastLineKey, rand);
  } else if (gap >= 7) {
    bucket = 'comeback';
    chosen = pickFromPool(GREET_POOL.comeback, st.lastLineKey, rand);
  } else if (!st.hit10 && st.totalVisits >= 10) {
    bucket = 'milestone10';
    chosen = GREET_POOL.milestone10[0];
    st.hit10 = true;
  } else if (!st.hit5 && st.totalVisits >= 5) {
    bucket = 'milestone5';
    chosen = GREET_POOL.milestone5[0];
    st.hit5 = true;
  } else if (st.todayCount === 2) {
    bucket = 'sameDay2';
    chosen = pickFromPool(GREET_POOL.sameDay2, st.lastLineKey, rand);
  } else if (st.todayCount >= 3) {
    bucket = 'sameDay3Plus';
    chosen = pickFromPool(GREET_POOL.sameDay3Plus, st.lastLineKey, rand);
  } else {
    if (rand() < 0.3) {
      bucket = seasonBucket;
      chosen = pickFromPool(GREET_POOL[seasonBucket], st.lastLineKey, rand);
    } else {
      bucket = timeBucket;
      chosen = pickFromPool(GREET_POOL[timeBucket], st.lastLineKey, rand);
    }
  }

  // 深夜时分（21-04）柔和把表情压向 sleepy
  var mood = timeBucket === 'night' && bucket === 'sameDay3Plus' ? 'sleepy' : chosen.mood;

  st.lastVisitDate = today;
  st.lastLineKey = chosen.key;

  return {
    state: st,
    bucket: bucket,
    line: {
      key: chosen.key,
      text: chosen.text,
      mood: mood,
      reply: chosen.reply,
    },
  };
}

/* ============================================================
   公共：带退场动画的隐藏 & 剪贴板复制
   ============================================================ */
function exitThenHide(el, { after } = {}) {
  if (el.hidden || el.dataset.closing === '1') return;
  el.dataset.closing = '1';
  el.classList.add('closing');

  function done() {
    el.stopExit();
    el.stopExit = null;
    el.hidden = true;
    el.classList.remove('closing');
    delete el.dataset.closing;
    after?.();
  }
  function finish(e) {
    if (
      e.target === el &&
      !e.pseudoElement &&
      e.propertyName === 'opacity' &&
      +getComputedStyle(el).opacity === 0
    )
      done();
  }
  const timer = setTimeout(done, 190);
  el.stopExit = () => {
    clearTimeout(timer);
    el.removeEventListener('transitionend', finish);
  };
  if (reducedMotion()) return done();
  el.addEventListener('transitionend', finish);
}
// 搜索和灯箱共用。每次按键时重新查找，排除已折叠的信息卡和不可用按钮。
function trapTabKey(container) {
  container.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const controls = [
      ...container.querySelectorAll('button:not(:disabled),input:not(:disabled),a[href]'),
    ].filter(el => el.getClientRects().length);
    if (!controls.length) return;
    const first = controls[0],
      last = controls[controls.length - 1];
    if (e.shiftKey ? document.activeElement === first : document.activeElement === last) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  });
}
function reducedMotion() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function cancelExit(el) {
  el.stopExit?.();
  el.classList.remove('closing');
  delete el.dataset.closing;
}

function copyText(text, onDone) {
  function ok() {
    if (onDone) onDone(true);
  }
  function fail() {
    if (onDone) onDone(false);
  }
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(ok, fallback);
  } else {
    fallback();
  }
  function fallback() {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:-9999px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      var done = document.execCommand('copy');
      document.body.removeChild(ta);
      done ? ok() : fail();
    } catch (e) {
      fail();
    }
  }
}

// 首页问候先初始化，等 Hana 就绪再交给她。
var mascotBus = {
  api: null,
  greeting: null,
};

/* ---------- 安静问候（首页与关于页，会话内保持同一句） ---------- */
function initGreeting() {
  'use strict';
  var hero = document.getElementById('hero-quote');
  var el = hero || document.getElementById('about-quote');

  var sessionGreet = null;
  try {
    var rawSess = sessionStorage.getItem(GREET_SESSION_KEY);
    if (rawSess) sessionGreet = JSON.parse(rawSess);
  } catch (e) {}

  if (!sessionGreet || !sessionGreet.text) {
    var prev = null;
    try {
      var rawLocal = localStorage.getItem(GREET_STORAGE_KEY);
      if (rawLocal) prev = JSON.parse(rawLocal);
    } catch (e) {}

    var res = computeGreeting(prev, new Date(), Math.random);
    sessionGreet = res.line;

    try {
      localStorage.setItem(GREET_STORAGE_KEY, JSON.stringify(res.state));
    } catch (e) {}
    try {
      sessionStorage.setItem(GREET_SESSION_KEY, JSON.stringify(sessionGreet));
    } catch (e) {}
  }

  mascotBus.greeting = sessionGreet;

  if (el && sessionGreet && sessionGreet.text) {
    el.textContent = sessionGreet.text;
  }

  if (mascotBus.api && mascotBus.api.syncGreeting) {
    mascotBus.api.syncGreeting(sessionGreet);
  }
}

function initThemeAndNavigation() {
  'use strict';

  /* ---------- 主题切换（localStorage 永久记忆，同步 theme-color 与 Giscus） ---------- */
  var root = document.documentElement;

  function applyTheme(mode) {
    root.setAttribute('data-theme', mode);
    var meta = document.getElementById('meta-theme-color');
    if (meta) {
      var color = mode === 'dark' ? meta.dataset.dark : meta.dataset.light;
      if (color) meta.setAttribute('content', color);
    }
    var giscus = document.querySelector('iframe.giscus-frame');
    if (giscus && giscus.contentWindow) {
      giscus.contentWindow.postMessage({ giscus: { setConfig: { theme: mode } } }, 'https://giscus.app');
    }
  }

  function currentPref() {
    var saved = null;
    try {
      saved = localStorage.getItem('theme');
    } catch (e) {}
    if (saved) return saved;
    return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  applyTheme(currentPref());

  let pendingTheme,
    activeTransition,
    sequence = 0;
  var btn = document.getElementById('theme-toggle');
  if (btn)
    btn.addEventListener('click', function (e) {
      const id = ++sequence;
      var next = (pendingTheme || root.getAttribute('data-theme')) === 'dark' ? 'light' : 'dark';
      activeTransition?.skipTransition();
      pendingTheme = next;
      try {
        localStorage.setItem('theme', next);
      } catch (err) {}

      function notifyMascotTheme() {
        if (!mascotBus.api) return;
        mascotBus.api.glance(next === 'dark' ? 'sleepy' : 'happy');
      }

      if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        pendingTheme = null;
        root.classList.remove('vt-lock');
        applyTheme(next);
        notifyMascotTheme();
        return;
      }
      var x = e.clientX || innerWidth - 40,
        y = e.clientY || 32;
      var r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      root.classList.add('vt-lock');
      var vt = (activeTransition = document.startViewTransition(function () {
        if (id === sequence) applyTheme(next);
      }));
      vt.finished.then(function () {
        if (id !== sequence) return;
        pendingTheme = activeTransition = null;
        root.classList.remove('vt-lock');
        notifyMascotTheme();
      });
      vt.ready.then(
        function () {
          if (id !== sequence) return;
          document.documentElement.animate(
            {
              clipPath: [
                'circle(0px at ' + x + 'px ' + y + 'px)',
                'circle(' + r + 'px at ' + x + 'px ' + y + 'px)',
              ],
            },
            {
              duration: 360,
              easing: 'cubic-bezier(.2,0,0,1)',
              pseudoElement: '::view-transition-new(root)',
            }
          );
        },
        () => {}
      );
    });

  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function (e) {
    var saved = null;
    try {
      saved = localStorage.getItem('theme');
    } catch (err) {}
    if (!saved) applyTheme(e.matches ? 'dark' : 'light');
  });

  /* ---------- 移动端菜单 ---------- */
  var mt = document.getElementById('menu-toggle');
  var nav = document.querySelector('.top-nav');
  var topBarEl = document.querySelector('.top-bar');
  if (mt && nav) {
    var setNav = function (open) {
      nav.classList.toggle('open', open);
      mt.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (topBarEl) topBarEl.classList.toggle('menu-open', open);
    };
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && nav.classList.contains('open')) {
        setNav(false);
        mt.focus();
      }
    });
    for (const id of ['search-open','read-tools']) {
      document.getElementById(id)?.addEventListener('click', () => setNav(false));
    }
    matchMedia('(max-width:720px)').addEventListener('change', () => setNav(false));
    mt.addEventListener('click', function () {
      setNav(!nav.classList.contains('open'));
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) setNav(false);
    });
    document.addEventListener('click', function (e) {
      if (nav.classList.contains('open') && !e.target.closest('.top-bar')) setNav(false);
    });
  }

  /* ---------- 目录生成 + 滚动高亮 ---------- */
  var tocPanel = document.getElementById('toc');
  var article = document.querySelector('.prose');
  if (tocPanel && article) {
    var heads = article.querySelectorAll('h2, h3');
    if (heads.length < 2) {
      tocPanel.closest('.toc-panel')?.remove();
      article.closest('main')?.classList.add('no-outline');
    } else {
      var links = [];
      heads.forEach(function (h, i) {
        if (!h.id) h.id = 'sec-' + i;
        var a = document.createElement('a');
        a.href = '#' + h.id;
        a.textContent = h.textContent;
        a.dataset.level = h.tagName === 'H3' ? '3' : '2';
        tocPanel.appendChild(a);
        links.push(a);
      });

      var indicator = document.createElement('span');
      indicator.className = 'toc-indicator';
      tocPanel.appendChild(indicator);

      var hasPositioned = false;
      function activate(id, instant) {
        var target = null;
        links.forEach(function (l) {
          var isActive = l.getAttribute('href') === '#' + id;
          l.classList.toggle('active', isActive);
          if (isActive) l.setAttribute('aria-current', 'location');
          else l.removeAttribute('aria-current');
          if (isActive) target = l;
        });
        if (!target) return;
        var skipTravel =
          instant || !hasPositioned || Math.abs(target.offsetTop - (indicator.lastY || 0)) > 180;
        indicator.lastY = target.offsetTop;
        if (skipTravel) tocPanel.classList.add('toc-no-anim');
        indicator.style.height = target.offsetHeight + 'px';
        indicator.style.transform = 'translateY(' + target.offsetTop + 'px)';
        indicator.style.opacity = '1';
        const pane = tocPanel.parentElement;
        const top = target.getBoundingClientRect().top - pane.getBoundingClientRect().top;
        if (top < 8 || top + target.offsetHeight > pane.clientHeight - 8) {
          pane.scrollTop += top - (pane.clientHeight - target.offsetHeight) / 2;
        }
        if (skipTravel) {
          void indicator.offsetWidth;
          tocPanel.classList.remove('toc-no-anim');
        }
        hasPositioned = true;
      }
      // 快速滚动时每帧只定位一次。点击远处章节直接就位。
      let queued = false,
        previous = -1;
      function followHeading(force) {
        if (!tocPanel.offsetWidth) {
          previous = -1;
          return;
        }
        let lo = 0,
          hi = heads.length;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (heads[mid].getBoundingClientRect().top <= 104) lo = mid + 1;
          else hi = mid;
        }
        const index = Math.max(0, lo - 1);
        if (previous !== index || force) activate(heads[index].id, force);
        previous = index;
      }
      addEventListener(
        'scroll',
        () => {
          if (queued) return;
          queued = true;
          requestAnimationFrame(() => {
            queued = false;
            followHeading(false);
          });
        },
        { passive: true }
      );
      new ResizeObserver(() => followHeading(true)).observe(tocPanel);
      tocPanel.addEventListener('click', e => {
        const a = e.target.closest('a');
        if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
        previous = links.indexOf(a);
        activate(a.getAttribute('href').slice(1), true);
      });
      followHeading(true);
    }
  }
}

/* ---------- 全站搜索 ---------- */
function initSearch() {
  'use strict';
  var overlay = document.getElementById('search-overlay');
  var openBtn = document.getElementById('search-open');
  if (!overlay || !openBtn) return;

  const viewport = window.visualViewport;
  function sizeSearch() {
    if (!viewport || overlay.hidden) return;
    overlay.style.setProperty('--search-height', viewport.height + 'px');
    overlay.style.setProperty('--search-y', viewport.offsetTop + 'px');
  }
  viewport?.addEventListener('resize', sizeSearch);
  viewport?.addEventListener('scroll', sizeSearch);
  var input = document.getElementById('search-input');
  var resultBox = document.getElementById('search-results');
  var index = null,
    failed = false;
  const hitStatus = document.getElementById('hits');
  function failure() {
    resultBox.innerHTML = '<div class="r-empty">搜索暂时用不了。<a href="/archives/">去归档看看</a></div>';
    hitStatus.textContent = '搜索暂时不可用';
  }
  overlay.addEventListener('keydown', e => {
    if (e.isComposing || e.keyCode === 229) return;
    const links = Array.from(resultBox.querySelectorAll('a'));
    if (!links.length) return;
    const i = links.indexOf(document.activeElement);
    if (e.key === 'Enter' && e.target === input) {
      e.preventDefault();
      links[0].click();
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next =
        i < 0 ? (e.key === 'ArrowDown' ? 0 : links.length - 1) : i + (e.key === 'ArrowDown' ? 1 : -1);
      (links[next] || input).focus();
    }
  });

  var lastFocused = null;

  let fetching = false;
  function open(e) {
    // 快捷键也要收起菜单，避免搜索关闭后焦点回到隐藏的导航链接。
    const expanded = document.querySelector('#menu-toggle[aria-expanded="true"]');
    if (expanded) {
      expanded.click();
      if (document.activeElement.closest('.top-nav')) expanded.focus();
    }
    cancelExit(overlay);
    if (overlay.hidden) lastFocused = document.activeElement;
    overlay.hidden = false;
    sizeSearch();
    openBtn.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    if (mascotBus.api) mascotBus.api.holdMood('thinking');

    var trigger = (e && e.currentTarget) || openBtn;
    var panel = overlay.querySelector('.search-panel');
    if (panel && trigger) {
      var tRect = trigger.getBoundingClientRect();
      var pRect = panel.getBoundingClientRect();
      panel.style.transformOrigin =
        tRect.left + tRect.width / 2 - pRect.left + 'px ' + (tRect.top + tRect.height / 2 - pRect.top) + 'px';
    }
    input.focus();
    if (!index && !fetching) {
      fetching = true;
      var idxUrl = document.body.dataset.search || '/search.json';
      failed = false;
      fetch(idxUrl)
        .then(function (r) {
          if (!r.ok) throw Error();
          return r.json();
        })
        .then(function (d) {
          index = Array.isArray(d) ? d : [];
          if (input.value.trim()) input.dispatchEvent(new Event('input'));
        })
        .catch(function () {
          failed = true;
          if (!overlay.hidden) failure();
        })
        .finally(() => (fetching = false));
    }
  }

  function close() {
    exitThenHide(overlay, {
      after: function () {
        document.body.style.overflow = '';
        openBtn.setAttribute('aria-expanded', 'false');
        if (mascotBus.api) mascotBus.api.releaseMood();
        input.value = '';
        resultBox.innerHTML = '';
        hitStatus.textContent = '';
        if (lastFocused && lastFocused.focus) lastFocused.focus();
        lastFocused = null;
      },
    });
  }

  openBtn.addEventListener('click', open);
  var e404Btn = document.getElementById('e404-search');
  if (e404Btn) e404Btn.addEventListener('click', open);
  document.getElementById('search-close').addEventListener('click', close);
  overlay.addEventListener('click', function (e) {
    if (e.target === overlay) close();
  });

  trapTabKey(overlay);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && e.keyCode !== 229 && !e.isComposing && !overlay.hidden) close();
    var active = document.activeElement;
    if (e.isComposing || e.keyCode === 229 || document.querySelector('dialog[open],#lightbox:not([hidden])'))
      return;
    if (overlay.dataset.closing && e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      open();
      return;
    }
    if (
      !e.ctrlKey &&
      !e.altKey &&
      !e.metaKey &&
      e.key === '/' &&
      !document.body.classList.contains('reading') &&
      overlay.hidden &&
      !(active && (/INPUT|TEXTAREA|SELECT/.test(active.tagName) || active.isContentEditable))
    ) {
      e.preventDefault();
      open();
    }
  });

  function esc(s) {
    return s.replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  input.addEventListener('input', function () {
    var q = input.value.trim().toLowerCase();
    resultBox.innerHTML = '';
    hitStatus.textContent = '';
    if (failed) return failure();
    if (!q || !index) {
      if (!q) mascotBus.api?.holdMood('thinking');
      return;
    }
    var hits = [];
    for (var i = 0; i < index.length && hits.length < 8; i++) {
      var item = index[i];
      var title = (item.title || '').toLowerCase();
      var text = (item.content || '').replace(/<[^>]+>/g, '');
      var pos = text.toLowerCase().indexOf(q);
      if (title.indexOf(q) > -1 || pos > -1) hits.push({ item: item, text: text, pos: pos });
    }
    if (q === 'hana' || q === '作者') {
      const a = document.createElement('a');
      a.href = q === 'hana' ? '/backstage/' : '/about-me/';
      a.textContent = q === 'hana' ? 'Hana · 在右下角。偶尔不在。' : '关于我';
      resultBox.append(a);
      if (q === 'hana') mascotBus.api?.holdMood('shy');
    } else mascotBus.api?.holdMood('thinking');
    hitStatus.textContent = '找到 ' + (hits.length + resultBox.children.length) + ' 项';
    if (!hits.length && !resultBox.children.length) {
      resultBox.innerHTML =
        '<div class="r-empty">没有找到「' + esc(input.value.trim()) + '」相关的内容</div>';
      return;
    }
    hits.forEach(function (h) {
      var a = document.createElement('a');
      a.href = h.item.url;
      var rawTitle = h.item.title || '无标题';
      var re = new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig');
      var titleEl = document.createElement('div');
      titleEl.className = 'r-title';
      rawTitle.split(re).forEach(function (part, idx) {
        if (!part) return;
        if (idx % 2 === 1) {
          var mk = document.createElement('mark');
          mk.textContent = part;
          titleEl.appendChild(mk);
        } else {
          titleEl.appendChild(document.createTextNode(part));
        }
      });
      var snippetEl = document.createElement('div');
      snippetEl.className = 'r-snippet';
      const excerpt =
        h.pos > -1 ? h.text.substring(Math.max(0, h.pos - 30), h.pos + 60) : h.text.substring(0, 90);
      snippetEl.textContent = excerpt
        .replace(/^\s*#{1,6}\s+/gm, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      a.appendChild(titleEl);
      a.appendChild(snippetEl);
      resultBox.insertBefore(a, resultBox.querySelector('a[href="/backstage/"],a[href="/about-me/"]'));
    });
  });
}

/* ---------- 顶栏滚动感知 / 代码块增强 / 表格滚动 / 标题锚点 ---------- */
function initArticleTools() {
  'use strict';
  var topBar = document.querySelector('.top-bar');
  if (topBar) {
    let previous = -1;
    var sync = function () {
      const t = Math.min(1, Math.max(0, scrollY / 56));
      if (t === previous) return;
      previous = t;
      topBar.style.setProperty('--bar-progress', String(t * t * (3 - 2 * t)));
    };
    addEventListener('scroll', sync, { passive: true });
    sync();
  }

  document.querySelectorAll('.prose figure.highlight, .prose > pre').forEach(function (block) {
    var lang = '';
    (block.className || '').split(/\s+/).forEach(function (c) {
      if (c && c !== 'highlight' && c !== 'hljs' && c !== 'plaintext') lang = lang || c;
    });
    var wrap = document.createElement('div');
    wrap.className = 'code-wrap';
    block.parentNode.insertBefore(wrap, block);
    wrap.appendChild(block);
    if (lang) {
      var tag = document.createElement('span');
      tag.className = 'code-lang';
      tag.textContent = lang;
      wrap.appendChild(tag);
    }
    var btn = document.createElement('button');
    btn.className = 'code-copy';
    btn.type = 'button';
    btn.textContent = '复制';
    btn.addEventListener('click', function () {
      var code = block.querySelector('.code') || block;
      copyText(code.innerText.replace(/\n+$/, '\n'), function (ok) {
        btn.textContent = ok ? '已复制' : '复制失败';
        btn.classList.toggle('done', ok);
        if (ok && mascotBus.api) mascotBus.api.onCopy();
        setTimeout(function () {
          btn.textContent = '复制';
          btn.classList.remove('done');
        }, 1600);
      });
    });
    wrap.appendChild(btn);
  });

  /* 表格横向滚动容器：宽表格在窄屏上只滚自身，不撑破正文列 */
  document.querySelectorAll('.prose table').forEach(function (tbl) {
    if (tbl.closest('figure.highlight') || tbl.parentElement.classList.contains('table-wrap')) return;
    var wrap = document.createElement('div');
    wrap.className = 'table-wrap';
    tbl.parentNode.insertBefore(wrap, tbl);
    wrap.appendChild(tbl);
  });

  document.querySelectorAll('.prose h2[id], .prose h3[id]').forEach(function (h) {
    var a = document.createElement('a');
    a.className = 'anchor';
    a.href = '#' + h.id;
    a.textContent = '#';
    a.setAttribute('aria-label', '复制本节链接');
    a.addEventListener('click', function (e) {
      e.preventDefault();
      history.replaceState(null, '', '#' + h.id);
      copyText(location.href, function (ok) {
        if (!ok) return;
        a.classList.add('done');
        setTimeout(function () {
          a.classList.remove('done');
        }, 1200);
      });
    });
    h.appendChild(a);
  });
}

/* ---------- Hana（8 种表情 + 安静第四面墙） ---------- */
function initHana() {
  'use strict';
  var mascot = document.getElementById('crab');
  var trigger = document.getElementById('mascot-btn') || mascot;
  if (!mascot) return;

  var dismissed = false;
  try {
    dismissed = sessionStorage.getItem('crab-away') === '1';
  } catch (e) {}
  if (dismissed) {
    mascot.remove();
    return;
  }

  var bubble = document.getElementById('crab-bubble');
  var mainEl = document.getElementById('main');
  var pageMood = mainEl ? mainEl.dataset.mascotMood : '';

  var baseMood = pageMood === 'curious' ? 'normal' : pageMood || 'normal';
  var heldMood = null;
  var bubbleTimer = null;
  var lastBubbleAt = 0,
    greetingReply,
    usedReply = false;
  var lastCopyReactAt = 0;

  var lastTapIdx = -1;

  var tapLines = [
    ['嗯？', 'curious'],
    ['我叫 Hana。后面那个 a 也要念。', 'shy'],
    ['往下滑吧，我跟得上。', 'happy'],
    ['我没挡住字吧？双击我就让开。', 'peek'],
    ['有点困。就一点。', 'sleepy'],
    ['刚才那阵风，把我往左挪了一点。', 'thinking'],
  ];
  var copyLines = [
    ['这段我也想留着。', 'happy'],
    ['我没偷看。', 'shy'],
  ];

  let glanceTimer;
  function setMood(m) {
    clearTimeout(glanceTimer);
    if (dismissed) return;
    mascot.setAttribute('data-mood', m || 'normal');
  }

  function applyRestMood() {
    setMood(heldMood || baseMood);
  }

  function showBubble(text, mood, duration, source) {
    if (dismissed || !bubble || !text || document.body.classList.contains('reading')) return;
    var now = Date.now();
    // 非手动触发的冒泡带 90s 冷却，避免多个事件抢气泡
    if (
      source !== 'tap' &&
      source !== 'dismiss' &&
      document.querySelector('#lightbox:not([hidden]),dialog[open]')
    )
      return;
    if (source !== 'tap' && source !== 'dismiss' && (heldMood || now - lastBubbleAt < 90000)) {
      return;
    }
    lastBubbleAt = now;
    if (!bubble.hidden && !reducedMotion() && bubble.textContent !== text) {
      bubble.replyMotion?.cancel();
      bubble.replyMotion = bubble.animate([{ translate: '0 3px' }, { translate: 'none' }], {
        duration: 205,
        easing: 'cubic-bezier(.2,0,0,1)',
      });
    }
    bubble.textContent = text;
    setMood(mood || baseMood);
    cancelExit(bubble);
    bubble.hidden = false;
    clearTimeout(bubbleTimer);
    if (duration > 0) {
      bubbleTimer = setTimeout(function () {
        exitThenHide(bubble, { after: applyRestMood });
      }, duration);
    }
  }

  function syncGreeting(g) {
    if (dismissed || !g) return;
    greetingReply = g.reply;
    if (!pageMood && g.mood && document.querySelector('#hero-quote')) {
      mascotBus.api?.glance(g.mood);
      return;
    }
    applyRestMood();
  }

  function onCopyReact() {
    if (dismissed) return;
    var now = Date.now();
    if (now - lastCopyReactAt < 90000 || Math.random() > 0.24) return;
    lastCopyReactAt = now;
    var pick = copyLines[Math.floor(Math.random() * copyLines.length)];
    showBubble(pick[0], pick[1], 2400, 'copy');
  }

  mascotBus.api = {
    syncGreeting: syncGreeting,
    react: function (mood, text, dur, src) {
      showBubble(text, mood, dur || 2400, src || 'auto');
    },
    holdMood: function (m) {
      if (dismissed) return;
      heldMood = m;
      setMood(m);
    },
    releaseMood: function () {
      heldMood = null;
      applyRestMood();
    },
    glance(m) {
      if (!dismissed && !heldMood && bubble.hidden) {
        setMood(m);
        glanceTimer = setTimeout(() => {
          if (bubble.hidden) applyRestMood();
        }, 950);
      }
    },
    onCopy: onCopyReact,
  };

  if (mascotBus.greeting) {
    syncGreeting(mascotBus.greeting);
  } else {
    applyRestMood();
  }

  trigger.addEventListener('mouseenter', function () {
    if (dismissed || heldMood || !bubble.hidden) return;
    if (baseMood === 'sleepy') return;
    setMood('happy');
  });
  trigger.addEventListener('mouseleave', function () {
    if (dismissed || !bubble.hidden) return;
    applyRestMood();
  });

  trigger.addEventListener('click', function (e) {
    if (dismissed || e.detail > 1) return;
    const rect = document.querySelector('#hero-quote')?.getBoundingClientRect();
    if (!usedReply && greetingReply && rect && rect.top > 55 && rect.bottom < innerHeight) {
      usedReply = true;
      showBubble(greetingReply, 'happy', 3200, 'tap');
      return;
    }
    var i;
    do {
      i = Math.floor(Math.random() * tapLines.length);
    } while (tapLines.length > 1 && lastTapIdx > -1 && i === lastTapIdx);
    lastTapIdx = i;
    showBubble(tapLines[i][0], tapLines[i][1], 2600, 'tap');
  });

  trigger.addEventListener('dblclick', function () {
    if (dismissed) return;
    showBubble('好吧。', 'surprised', 0, 'dismiss');
    dismissed = true;
    mascot.classList.add('runaway');
    try {
      sessionStorage.setItem('crab-away', '1');
    } catch (e) {}
    setTimeout(
      function () {
        mascot.remove();
      },
      reducedMotion() ? 0 : 700
    );
  });

  const original = document.title;
  let away,
    back,
    once = false;
  document.addEventListener('visibilitychange', () => {
    clearTimeout(away);
    clearTimeout(back);
    const changed = document.title !== original;
    document.title = original;
    if (dismissed || document.body.classList.contains('reading')) return;
    if (document.hidden && !once && Math.random() < 0.25) {
      away = setTimeout(() => {
        if (document.hidden) {
          document.title = '先放这儿。';
          once = true;
        }
      }, 15000);
    } else if (!document.hidden && changed) {
      document.title = '刚才看到哪儿了。';
      back = setTimeout(() => (document.title = original), 1450);
    }
  });
  /* 第四面墙 #3：原生复制感知（不篡改剪贴板，不阻止默认行为） */
  document.addEventListener('copy', function () {
    onCopyReact();
  });

  document.addEventListener(
    'finished-reading',
    () => {
      if (Math.random() < 0.22) showBubble('我也看到最后一行了。', 'happy', 2400, 'scroll');
    },
    { once: true }
  );
}

/* ---------- 次第浮现编排 ---------- */
function initReveal() {
  'use strict';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  if (document.body.dataset.reveal === 'off') return;
  var items = document.querySelectorAll(
    '.hero, .about-intro, .post-card, .photo-item, .archive-list li, .archive-year'
  );
  if (!items.length) return;

  var batch = 0,
    lastTime = 0;
  var io = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var now = performance.now();
        if (now - lastTime > 350) batch = 0;
        lastTime = now;
        en.target.style.setProperty('--stagger', Math.min(batch++ * 26, 104) + 'ms');
        en.target.classList.add('revealed');
        setTimeout(() => en.target.style.removeProperty('--stagger'), 470);
        io.unobserve(en.target);
      });
    },
    { threshold: 0.06 }
  );

  items.forEach(function (el) {
    io.observe(el);
  });
}

/* ---------- 点击复制 + 模糊剧透 ---------- */
function initCopyAndSpoilers() {
  'use strict';
  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    var original = btn.innerHTML;
    var timer = null;
    btn.addEventListener('click', function () {
      copyText(btn.dataset.copy, function (ok) {
        btn.innerHTML = ok ? '已复制 ✓' : '复制失败，请手动选取';
        btn.classList.toggle('done', ok);
        if (ok && mascotBus.api) mascotBus.api.onCopy();
        clearTimeout(timer);
        timer = setTimeout(function () {
          btn.innerHTML = original;
          btn.classList.remove('done');
        }, 1500);
      });
    });
  });

  document.querySelectorAll('.spoiler').forEach(function (s) {
    if (!s.hasAttribute('tabindex')) s.setAttribute('tabindex', '0');
    var toggle = function () {
      s.classList.toggle('revealed');
    };
    s.addEventListener('click', toggle);
    s.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggle();
      }
    });
  });
}

// 分开注册，单个模块初始化失败时不影响后续模块。
if (typeof document !== 'undefined') {
  for (const init of [
    initGreeting,
    initThemeAndNavigation,
    initSearch,
    initArticleTools,
    initHana,
    initReveal,
    initCopyAndSpoilers,
  ])
    document.addEventListener('DOMContentLoaded', init);
}

/* Node 环境导出纯函数，供本地单元测试直接调用 */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    GREET_POOL: GREET_POOL,
    computeGreeting: computeGreeting,
    getTimeBucket: getTimeBucket,
    getSeasonBucket: getSeasonBucket,
  };
}
