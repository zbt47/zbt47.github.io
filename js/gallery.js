/* 每个起点对应一行的结束位置（不含）。从末尾向前计算，
   让行高贴近目标，同时尽量避免单张成行或拆散同月照片。 */
function chooseRowEnds(list, width, gap, goal) {
  const n = list.length,
    cost = Array(n + 1).fill(Infinity),
    next = [];
  cost[n] = 0;
  for (let i = n - 1; i >= 0; i--) {
    let sum = 0;
    for (let j = i; j < n && j < i + (width < 540 ? 3 : 5); j++) {
      sum += list[j].ratio;
      const height = (width - gap * (j - i)) / sum;
      const split = j + 1 < n && list[j].month === list[j + 1].month;
      const score =
        cost[j + 1] + Math.log(height / goal) ** 2 + (i === j && n > 1 ? 0.36 : 0) + (split ? 0.035 : 0);
      if (score < cost[i]) {
        cost[i] = score;
        next[i] = j + 1;
      }
    }
  }

  return next;
}

if (typeof module !== 'undefined' && module.exports) module.exports = { chooseRowEnds };
if (typeof document !== 'undefined')
  document.addEventListener('DOMContentLoaded', function () {
    'use strict';
    var wall = document.getElementById('photo-wall');
    if (!wall) return;

    const lb = document.getElementById('lightbox');
    const lbImg = document.getElementById('lb-img');
    const lbTitle = document.getElementById('lb-title');
    const lbMeta = document.getElementById('lb-meta');
    const lbCounter = document.getElementById('lb-counter');
    let current = 0;
    let lastFocused = null;
    const lbCloseBtn = document.getElementById('lb-close');

    const pet = document.getElementById('crab');
    if (pet) document.querySelector('.gallery-container .post-header')?.append(pet);
    const filters = document.getElementById('gallery-filters');
    // 在每个年份内比较候选行高，选择总偏差较小的分行方式。
    let lastWidth = 0,
      lastHeight = 0;
    function layoutGallery() {
      const width = wall.clientWidth;
      if (!width) return;
      lastWidth = width;
      lastHeight = innerHeight;
      const focus = document.activeElement;
      const photos = [...wall.querySelectorAll('.photo-item')].sort(
        (a, b) => a.dataset.month.localeCompare(b.dataset.month) || a.dataset.index - b.dataset.index
      );
      const groups = new Map(),
        out = document.createDocumentFragment();
      for (const el of photos) {
        if (el.classList.contains('filtered-out')) {
          out.append(el);
          continue;
        }
        const year = el.dataset.month.slice(0, 4) || '未注明日期';
        if (!groups.has(year)) groups.set(year, []);
        const img = el.querySelector('img');
        const r = +img.getAttribute('width') / +img.getAttribute('height') || 1;
        el.ratio = Math.max(0.68, Math.min(2, r));
        el.style.setProperty('--ratio', el.ratio);
        groups.get(year).push(el);
      }
      const gap = parseFloat(getComputedStyle(wall).columnGap) || 10;
      const goal = Math.min(
        width * 0.49,
        Math.max(260, Math.min(450, width * 0.25 + 95, Math.max(width * 0.32, innerHeight * 0.47)))
      );
      for (const [year, list] of groups) {
        const title = document.createElement('h2');
        title.className = 'album-year';
        title.textContent = year;
        const count = document.createElement('small');
        count.textContent = list.length + ' 张';
        title.append(count);
        out.append(title);
        const n = list.length;
        const next = chooseRowEnds(
          list.map(item => ({ ratio: item.ratio, month: item.dataset.month })),
          width,
          gap,
          goal
        );
        for (let i = 0; i < n; i = next[i]) {
          const row = document.createElement('div');
          row.className = 'album-row';
          if (next[i] === i + 1)
            row.style.setProperty(
              '--solo-width',
              'min(100%, calc(clamp(300px,54svh,540px) * ' + list[i].ratio + '))'
            );
          for (let k = i; k < next[i]; k++) {
            const item = list[k],
              m = item.dataset.month;
            const cell = document.createElement('div');
            cell.className = 'album-cell';
            cell.style.flexGrow = item.ratio;
            if (m && (!k || m !== list[k - 1].dataset.month)) cell.dataset.label = Number(m.slice(5)) + ' 月';
            cell.append(item);
            row.append(cell);
          }
          out.append(row);
        }
      }
      wall.replaceChildren(out);
      if (focus?.matches('.photo-item:not(.filtered-out)')) focus.focus({ preventScroll: true });
    }
    let queued = false;
    function requestLayout() {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        const w = wall.clientWidth;
        if (w !== lastWidth || (w > 540 && lastHeight !== innerHeight)) layoutGallery();
      });
    }
    addEventListener('resize', requestLayout, { passive: true });
    new ResizeObserver(requestLayout).observe(wall);
    wall.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.target.click();
      }
    });
    const panel = document.querySelector('#info'),
      inspect = document.querySelector('#inspect'),
      flip = document.querySelector('#flip'),
      copy = document.querySelector('#photo-link');
    let photo,
      idle,
      rev = false,
      restoring = false;
    let lastWake = 0;
    let keyboardActive = false;
    function wake(event) {
      if (event?.type === 'keydown') keyboardActive = true;
      if (event?.type === 'pointerdown' || event?.type === 'pointermove') keyboardActive = false;
      const now = performance.now();
      if (event?.type === 'pointermove' && now - lastWake < 180 && !lb.classList.contains('idle')) return;
      lastWake = now;
      lb.classList.remove('idle');
      clearTimeout(idle);
      idle = setTimeout(() => {
        if (!keyboardActive && panel.hidden && !lb.hidden) lb.classList.add('idle');
      }, 3200);
    }
    function detail() {
      panel.querySelector('h2').textContent = photo.title || '照片信息';
      panel.querySelector('small').textContent = photo.meta;
      panel.querySelector('p').textContent = rev ? photo.reverse : photo.story;
      flip.hidden = !photo.reverse;
      flip.textContent = rev ? '回到正面' : '看看背面';
    }
    function syncPhoto(img, start) {
      lb.style.setProperty('--photo-ratio', +img.getAttribute('width') / +img.getAttribute('height') || 1);
      photo = img.dataset;
      rev = false;
      const wasFlipping = document.activeElement === flip;
      detail();
      if (wasFlipping && flip.hidden) document.querySelector('#fold').focus({ preventScroll: true });
      wake();
      copy.textContent = '复制链接';
      if (!restoring)
        history[start ? 'pushState' : 'replaceState'](
          { hanaPhoto: start || !!history.state?.hanaPhoto },
          '',
          '#photo=' + encodeURIComponent(photo.file)
        );
    }
    // 从分享链接或浏览器历史恢复时，不再写入历史记录。
    function follow() {
      const key = new URLSearchParams(location.hash.slice(1)).get('photo');
      if (!key) {
        if (!lb.hidden) endPhoto();
        return;
      }
      let i = visibleItems().findIndex(el => el.querySelector('img').dataset.file === key);
      if (i < 0) {
        filters?.querySelector('[data-tag="*"]').click();
        i = visibleItems().findIndex(el => el.querySelector('img').dataset.file === key);
      }
      if (i >= 0) {
        restoring = true;
        show(i);
        restoring = false;
      }
    }
    addEventListener('popstate', follow);
    queueMicrotask(() => {
      follow();
      for (let type of ['pointermove', 'pointerdown', 'keydown', 'focusin']) lb.addEventListener(type, wake);
    });
    // 缩略图和预览保持等比；直达链接或屏外照片只淡入。
    function photoTransform(a, b) {
      const x = a.left - b.left + (a.width - b.width) / 2,
        y = a.top - b.top + (a.height - b.height) / 2;
      return (
        'translate(' + x + 'px,' + y + 'px) scale(' + Math.min(a.width / b.width, a.height / b.height) + ')'
      );
    }
    function visibleRect(el) {
      const r = el?.getBoundingClientRect();
      return r?.width && r.height && r.bottom > 0 && r.top < innerHeight ? r : null;
    }
    const caption = lb.querySelector('.lb-stage figcaption');
    let fitAnimations = [], release;
    function stopFit() {
      for (const motion of fitAnimations) motion.cancel();
      fitAnimations = [];
      release?.();
      release = null;
    }
    addEventListener('resize', stopFit);
    inspect.onclick = () => {
      const opening = panel.hidden;
      const from = opening ? caption : panel, to = opening ? panel : caption;
      const a = lbImg.getBoundingClientRect();
      const rect = from.getBoundingClientRect();
      const opacity = Number(getComputedStyle(from).opacity);
      slide?.cancel();
      stopFit();
      panel.hidden = !opening;
      inspect.setAttribute('aria-expanded', String(opening));
      wake();
      if (opening) document.querySelector('#fold').focus({ preventScroll: true });
      const b = lbImg.getBoundingClientRect();
      if (reducedMotion() || !a.width || !b.width || !a.height || !b.height) return;

      // 离场文字暂留在原位，不再占用新布局的空间。
      const original = from.style.cssText;
      from.inert = true;
      from.style.cssText += ';display:block!important;position:fixed;inset:auto;margin:0;max-width:none;max-height:none;transition:none;z-index:5;';
      Object.assign(from.style, {
        left: rect.left + 'px', top: rect.top + 'px',
        width: rect.width + 'px', height: rect.height + 'px',
      });
      release = () => {
        from.style.cssText = original;
        from.inert = false;
      };
      const exit = from.animate([{ opacity }, { opacity: 0, transform: 'translateY(5px)' }],
        { duration: 105, easing: 'ease-out', fill: 'forwards' });
      exit.onfinish = () => {
        if (!fitAnimations.includes(exit)) return;
        release();
        release = null;
        exit.cancel();
      };
      const move = lbImg.animate([{ transform: photoTransform(a, b) }, { transform: 'none' }],
        { delay: 95, duration: 290, easing: 'cubic-bezier(.2,0,0,1)', fill: 'backwards' });
      const side = opening && getComputedStyle(panel).gridColumnStart === '2';
      const enter = to.animate([
        { opacity: 0, transform: side ? 'translateX(12px)' : 'translateY(8px)' },
        { opacity: 1, transform: 'none' },
      ], { delay: opening ? 205 : 275, duration: opening ? 190 : 150,
        easing: 'cubic-bezier(.2,0,0,1)', fill: 'backwards' });
      fitAnimations = [exit, move, enter];
    };
    document.querySelector('#fold').onclick = () => {
      inspect.click();
      inspect.focus();
    };
    flip.onclick = () => {
      rev = !rev;
      detail();
    };
    copy.onclick = () =>
      copyText(location.href, ok => (copy.textContent = ok ? '已复制' : '请复制地址栏链接'));

    if (filters) {
      filters.addEventListener('click', function (e) {
        var chip = e.target.closest('.filter-chip');
        if (!chip || chip.classList.contains('active')) return;
        filters.querySelectorAll('.filter-chip').forEach(function (c) {
          c.classList.remove('active');
          c.setAttribute('aria-pressed', 'false');
        });
        chip.classList.add('active');
        chip.setAttribute('aria-pressed', 'true');
        const positions = new Map();
        if (!reducedMotion())
          for (const item of visibleItems()) {
            const rect = item.getBoundingClientRect();
            if (rect.bottom > 0 && rect.top < innerHeight) positions.set(item, rect);
          }
        var tag = chip.dataset.tag;
        wall.querySelectorAll('.photo-item').forEach(function (item) {
          item.classList.toggle('filtered-out', tag !== '*' && item.dataset.tag !== tag);
        });
        layoutGallery();
        if (!reducedMotion()) {
          const targets = visibleItems().map(item => [
            item,
            item.getBoundingClientRect(),
            item.parentElement.getBoundingClientRect(),
          ]);
          for (const [item, to, cell] of targets) {
            if (to.bottom <= 0 || to.top >= innerHeight || !to.width || !to.height) continue;
            const from = positions.get(item);
            const move = from && Math.abs(from.top - to.top) < innerHeight * 0.75;
            const sx = move ? from.width / to.width : 1,
              sy = move ? from.height / to.height : 1;
            const dx = move ? from.left - to.left + (sx - 1) * (cell.width / 2 + cell.left - to.left) : 0;
            const dy = move ? from.top - to.top + (sy - 1) * (cell.height / 2 + cell.top - to.top) : 0;
            const start = move
              ? { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + sx + ',' + sy + ')' }
              : { opacity: 0.45, transform: 'translateY(8px)' };
            item.parentElement.animate([start, { opacity: 1, transform: 'none' }], {
              duration: move ? 350 : 240,
              easing: 'cubic-bezier(.2,0,0,1)',
              composite: 'replace',
            });
          }
        }
      });
    }

    layoutGallery();
    function visibleItems() {
      return [].slice.call(wall.querySelectorAll('.photo-item:not(.filtered-out)'));
    }
    let largeTimer,
      slide,
      requestId = 0,
      leaving = false;
    function show(i, dir) {
      if (leaving || (dir && lb.dataset.closing)) return;
      stopFit();
      slide?.cancel();
      const id = ++requestId;
      var items = visibleItems();
      if (!items.length) return;
      current = (i + items.length) % items.length;
      var img = items[current].querySelector('img');
      const preview = img.currentSrc || img.src;
      lbImg.src = preview;
      lbImg.width = Number(img.getAttribute('width')) || img.naturalWidth || 1600;
      lbImg.height = Number(img.getAttribute('height')) || img.naturalHeight || 1067;
      var large = img.dataset.large;
      clearTimeout(largeTimer);
      if (large && large !== preview) {
        const loadLarge = () => {
          var pre = new Image();
          pre.src = large;
          pre.decode().then(
            () => {
              if (id === requestId && !lb.hidden) lbImg.src = large;
            },
            () => {}
          );
        };
        if (dir) largeTimer = setTimeout(loadLarge, 110);
        else loadLarge();
      }
      lbImg.alt = img.alt;
      lbTitle.textContent = img.dataset.title;
      lbMeta.textContent = img.dataset.meta;
      lbCounter.textContent = current + 1 + ' / ' + items.length;
      var wasHidden = lb.hidden;
      if (wasHidden) keyboardActive = !restoring && items[current].matches(':focus-visible');
      lastFocused = items[current];
      syncPhoto(img, wasHidden);
      cancelExit(lb);
      lb.hidden = false;
      document.body.style.overflow = 'hidden';
      if (wasHidden && lbCloseBtn) lbCloseBtn.focus();
      if (wasHidden && !restoring && !reducedMotion()) {
        const a = visibleRect(lastFocused),
          b = visibleRect(lbImg);
        if (a && b)
          slide = lbImg.animate([{ transform: photoTransform(a, b) }, { transform: 'none' }], {
            duration: 365,
            easing: 'cubic-bezier(.2,0,0,1)',
          });
      }
      if (dir && !reducedMotion()) {
        slide = lbImg.animate(
          [
            { opacity: 0.68, transform: 'translateX(' + dir * 18 + 'px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 225, easing: 'cubic-bezier(.2,0,0,1)' }
        );
      }
    }
    function close() {
      if (leaving || lb.dataset.closing) return;
      if (history.state?.hanaPhoto) {
        leaving = true;
        history.back();
        return;
      }
      history.replaceState(null, '', location.pathname + location.search);
      endPhoto();
    }
    function endPhoto() {
      if (lb.hidden || lb.dataset.closing) return;
      leaving = false;
      requestId++;
      clearTimeout(idle);
      clearTimeout(largeTimer);
      if (!reducedMotion() && panel.hidden) {
        const start = visibleRect(lbImg),
          to = visibleRect(lastFocused);
        slide?.cancel();
        stopFit();
        const base = visibleRect(lbImg);
        if (start && to && base)
          slide = lbImg.animate(
            [{ transform: photoTransform(start, base) }, { transform: photoTransform(to, base) }],
            { duration: 145, easing: 'cubic-bezier(.4,0,.7,1)', fill: 'forwards' }
          );
      }
      exitThenHide(lb, {
        after: function () {
          document.body.style.overflow = '';
          slide?.cancel();
          stopFit();
          panel.hidden = true;
          inspect.setAttribute('aria-expanded', 'false');
          if (lastFocused && lastFocused.focus) lastFocused.focus({ preventScroll: true });
          lastFocused = null;
        },
      });
    }

    wall.addEventListener('click', function (e) {
      var item = e.target.closest('.photo-item');
      if (!item) return;
      show(visibleItems().indexOf(item));
    });
    lbCloseBtn.addEventListener('click', close);
    document.getElementById('lb-prev').addEventListener('click', function () {
      show(current - 1, -1);
    });
    document.getElementById('lb-next').addEventListener('click', function () {
      show(current + 1, 1);
    });
    lb.addEventListener('click', function (e) {
      if (e.target === lb) close();
    });
    trapTabKey(lb);
    document.addEventListener('keydown', function (e) {
      if (lb.hidden) return;
      if (e.key === 'Escape' && !panel.hidden) {
        inspect.click();
        inspect.focus();
        return;
      }
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') show(current - 1, -1);
      if (e.key === 'ArrowRight') show(current + 1, 1);
    });

    var touchX = null,
      touchY;
    lb.addEventListener('touchcancel', () => (touchX = null));
    lb.addEventListener(
      'touchstart',
      function (e) {
        touchX = null;
        if (
          e.touches.length === 1 &&
          (panel.hidden || e.target === lbImg) &&
          !e.target.closest('button') &&
          (window.visualViewport?.scale || 1) <= 1
        ) {
          touchX = e.touches[0].clientX;
          touchY = e.touches[0].clientY;
        }
      },
      { passive: true }
    );
    lb.addEventListener(
      'touchend',
      function (e) {
        if (touchX === null || e.touches.length) return;
        var dx = e.changedTouches[0].clientX - touchX;
        if (Math.abs(dx) > Math.max(46, 1.5 * Math.abs(e.changedTouches[0].clientY - touchY)))
          show(current + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
        touchX = null;
      },
      { passive: true }
    );
  });
