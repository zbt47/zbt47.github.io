document.addEventListener('DOMContentLoaded', () => {
  const q = s => document.querySelector(s),
    all = s => Array.from(document.querySelectorAll(s));
  function get(k, d) {
    try {
      return JSON.parse(localStorage.getItem(k)) ?? d;
    } catch {
      return d;
    }
  }
  function set(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  }
  // 评论区和页面专属互动也会在非文章页面初始化。
  const comments = q('#comment-loader');
  if (comments) {
    const load = () => {
      const script = document.createElement('script');
      for (const attr of comments.content.querySelector('script').attributes)
        script.setAttribute(attr.name, attr.value);
      script.dataset.theme = document.documentElement.dataset.theme || 'preferred_color_scheme';
      comments.replaceWith(script);
    };
    if (!window.IntersectionObserver || new URLSearchParams(location.search).has('giscus')) load();
    else {
      const watcher = new IntersectionObserver(
        entries => {
          if (entries.some(e => e.isIntersecting)) {
            watcher.disconnect();
            load();
          }
        },
        { rootMargin: '600px 0px' }
      );
      watcher.observe(comments.parentElement);
    }
  }
  const note = q('#album-note');
  if (note) {
    const lines = [
      note.textContent,
      '挑照片比拍照片慢多了。',
      '有些照片，过阵子再看才喜欢。',
      'Hana 问我怎么没拍到她。她在屏幕这边啊。',
      '有时候，出门的理由是好好走走。走两步就停下来拍照了。',
      '差点删掉的，后来反倒多看了几眼。',
    ];
    const day = new Date().toLocaleDateString('sv-SE');
    let state = get('hana-album-lines', {});
    if (state.day !== day || !lines[state.index]) {
      const order = Array.isArray(state.order) ? state.order.filter(i => lines[i]) : [];
      if (!order.length) {
        const pool = lines.map((_, i) => i);
        while (pool.length) order.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
        if (order[0] === state.index) order.push(order.shift());
      }
      state = { day, index: order.shift(), order };
      set('hana-album-lines', state);
    }
    note.textContent = lines[state.index];
  }
  const room = q('#room-line');
  if (room) {
    const seen = get('hana-room-seen', false);
    if (seen) {
      q('.room h1').textContent = '啊，是你。';
      room.textContent = '这回不用躲了。你都知道路了。';
    }
    set('hana-room-seen', true);
    const drawer = q('.room details');
    let opened = false;
    const reply = (m, text) => {
      if (q('#search-overlay')?.hidden && !document.hidden && q('#crab'))
        mascotBus.api?.react(m, text, 3100, 'tap');
    };
    const arrival = setTimeout(() => {
      if (!seen && !opened && q('#crab-bubble')?.hidden && !q('.room details[open]'))
        reply('surprised', '等一下，抽屉还没收好。');
    }, 600);
    drawer.addEventListener('toggle', () => {
      if (!drawer.open || opened) return;
      opened = true;
      clearTimeout(arrival);
      reply('shy', seen ? '你怎么又翻到这张了。' : '……偏偏先看了这张。');
    });
    q('#mascot-btn')?.addEventListener('click', () => clearTimeout(arrival), { once: true });
  }
  const pet = q('#crab'),
    recall = q('#recall');
  if (recall) {
    function check() {
      try {
        recall.hidden = sessionStorage.getItem('crab-away') !== '1';
      } catch {}
    }
    check();
    addEventListener('pageshow', check);
    pet?.addEventListener('dblclick', check);
    recall.onclick = () => {
      try {
        sessionStorage.removeItem('crab-away');
        sessionStorage.setItem('hana-back', '1');
      } catch {}
      location.reload();
    };
  }
  try {
    if (sessionStorage.getItem('hana-back')) {
      sessionStorage.removeItem('hana-back');
      mascotBus.api?.react('peek', '又怎么了。', 2300, 'tap');
    }
    if (q('.e404')) {
      const key = 'miss:' + location.pathname,
        n = Number(sessionStorage.getItem(key) || 0);
      sessionStorage.setItem(key, n + 1);
      if (n) {
        q('.e404-text').textContent = n === 1 ? '刚才你走之后，我又找了一遍。' : '……你是不是在试什么？';
        mascotBus.api?.glance(n === 1 ? 'thinking' : 'peek');
      }
    }
  } catch {}
  if (pet && !matchMedia('(prefers-reduced-motion:reduce)').matches && Math.random() < 0.18)
    setTimeout(() => {
      if (!document.hidden && pet.dataset.mood === 'normal' && q('#crab-bubble')?.hidden)
        pet
          .querySelector('button')
          .animate(
            [{ transform: 'none' }, { transform: 'translateX(-4px) rotate(-5deg)' }, { transform: 'none' }],
            { duration: 620, easing: 'ease-in-out' }
          );
    }, 12500);
  const p = q('.with-toc article .prose'),
    bar = q('.read-progress');
  const books = () => {
    const rows = get('hana-book', []);
    return Array.isArray(rows) ? rows.filter(r => r && Date.now() - r.time < 30 * 86400000) : [];
  };
  // 初始化时只读取一次。保存时重新读取，以保留其他标签页的进度。
  const savedBooks = books();
  const path = location.pathname,
    mark = savedBooks.find(r => r.path === path);
  for (const a of all('.post-card'))
    if (savedBooks.some(r => r.path === a.pathname)) {
      const label = document.createElement('span');
      label.textContent = '上次读到一半';
      a.querySelector('.meta-row').append(label);
    }
  if (!p) {
    bar.hidden = true;
    return;
  }
  // 以下仅用于文章。
  const dialog = q('#reader'),
    remember = q('#remember'),
    heads = all('article .prose h2, article .prose h3');
  const links = all('#toc a');
  if (links.length) {
    const h = document.createElement('h2');
    h.textContent = '目录';
    q('#chapters').append(h);
    links.forEach((a, i) => {
      const b = a.cloneNode(true);
      b.removeAttribute('aria-current');
      b.classList.remove('active');
      b.onclick = e => {
        e.preventDefault();
        dialog.close();
        history.replaceState(null, '', b.hash);
        heads[i].scrollIntoView();
      };
      q('#chapters').append(b);
    });
  }
  q('#read-tools').onclick = () => {
    const current = Math.max(0, heads.filter(h => h.getBoundingClientRect().top <= 100).length - 1);
    all('#chapters a').forEach((a, i) => {
      a.classList.toggle('here', i === current);
      if (i === current) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
    dialog.showModal();
    dialog.scrollTop = 0;
    if (current > 3) q('#chapters .here')?.scrollIntoView({ block: 'center' });
  };
  dialog.onclick = e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      dialog.close();
  };
  let touch;
  dialog.ontouchstart = e => {
    touch = dialog.scrollTop <= 0 && e.touches.length === 1 ? e.touches[0] : null;
  };
  dialog.ontouchcancel = () => {
    touch = null;
  };
  dialog.ontouchend = e => {
    const start = touch,
      end = e.changedTouches[0];
    touch = null;
    if (
      start &&
      dialog.scrollTop <= 0 &&
      end.clientY - start.clientY > Math.max(85, 1.5 * Math.abs(end.clientX - start.clientX))
    )
      dialog.close();
  };
  function keep(fn) {
    const el = [...p.children].find(el => el.getBoundingClientRect().bottom > 90);
    const top = el?.getBoundingClientRect().top;
    fn();
    if (el) scrollBy({ top: el.getBoundingClientRect().top - top, behavior: 'instant' });
    update();
  }
  function size(v) {
    p.style.fontSize = v + 'rem';
    all('#sizes button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.size === v)));
  }
  size(get('hana-size', '1'));
  all('#sizes button').forEach(
    b =>
      (b.onclick = () =>
        keep(() => {
          size(b.dataset.size);
          set('hana-size', b.dataset.size);
        }))
  );
  function focus(on) {
    dialog.close();
    keep(() => {
      document.body.classList.toggle('reading', on);
      q('#unfocus').hidden = !on;
    });
    q(on ? '#unfocus' : '#read-tools').focus({ preventScroll: true });
  }
  q('#focus-mode').onclick = () => focus(true);
  q('#unfocus').onclick = () => focus(false);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && document.body.classList.contains('reading') && q('#search-overlay').hidden)
      focus(false);
  });
  remember.checked = get('hana-memory', true);
  const resume = q('#resume');
  let moved = false,
    done = false,
    pending = false,
    ratio = 0,
    start = Date.now(),
    timer;
  function erase() {
    set('hana-book', []);
    resume.hidden = true;
    moved = false;
    q('#erase').textContent = '已清除';
  }
  q('#erase').onclick = erase;
  remember.onchange = () => {
    set('hana-memory', remember.checked);
    if (!remember.checked) erase();
  };
  function section(h) {
    const top = (h || p).getBoundingClientRect().top;
    const next = h ? heads[heads.indexOf(h) + 1] : heads[0];
    return [top, (next || p).getBoundingClientRect()[next ? 'top' : 'bottom'] - top];
  }
  if (mark && remember.checked) {
    const b = document.createElement('button');
    b.textContent = '上次读到' + (mark.name ? '「' + mark.name + '」' : '这里') + '　继续 →';
    resume.hidden = false;
    resume.append(b);
    b.onclick = () => {
      const h = heads.find(h => h.id === mark.id),
        [top, len] = section(h);
      scrollBy({
        top:
          top + (h || !mark.id ? len * mark.offset : mark.ratio * (p.offsetHeight - innerHeight + 80)) - 80,
        behavior: 'instant',
      });
    };
  }
  function save() {
    if (
      !moved ||
      !remember.checked ||
      !get('hana-memory', true) ||
      (!mark && Date.now() - start < 8000) ||
      ratio < 0.045 ||
      done
    )
      return;
    const others = books().filter(r => r.path !== path);
    if (ratio >= 0.995) {
      done = true;
      set('hana-book', others);
      resume.hidden = true;
      document.dispatchEvent(new Event('finished-reading'));
      return;
    }
    const h = heads.filter(h => h.getBoundingClientRect().top <= 80).at(-1);
    const [top, len] = section(h);
    set(
      'hana-book',
      [
        {
          path,
          id: h?.id,
          name: h?.textContent.replace(/#$/, '').slice(0, 26),
          ratio,
          time: Date.now(),
          offset: Math.max(0, Math.min(1, (80 - top) / (len || 1))),
        },
        ...others,
      ].slice(0, 8)
    );
  }
  function update() {
    pending = false;
    const r = p.getBoundingClientRect(),
      span = r.height - innerHeight + 80;
    document.body.classList.toggle('in-text', r.top < innerHeight - 28 && r.bottom > innerHeight - 98);
    bar.hidden = span < 120;
    ratio = bar.hidden ? 0 : Math.min(1, Math.max(0, (80 - r.top) / span));
    bar.style.transform = 'scaleX(' + ratio + ')';
  }
  addEventListener(
    'scroll',
    () => {
      moved = true;
      if (!pending) {
        pending = true;
        requestAnimationFrame(update);
      }
      clearTimeout(timer);
      timer = setTimeout(save, mark ? 450 : Math.max(450, 8100 - Date.now() + start));
    },
    { passive: true }
  );
  addEventListener('resize', update);
  new ResizeObserver(update).observe(p);
  update();
  addEventListener('pagehide', () => {
    update();
    save();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) save();
  });
});
