// ==UserScript==
// @name         YouTube Music Like Cleaner
// @namespace    https://github.com/ozgurcagan/ytmusic-like-cleaner
// @homepageURL  https://github.com/ozgurcagan/ytmusic-like-cleaner
// @supportURL   https://github.com/ozgurcagan/ytmusic-like-cleaner/issues
// @downloadURL  https://github.com/ozgurcagan/ytmusic-like-cleaner/raw/main/ytmusic-like-cleaner.user.js
// @updateURL    https://github.com/ozgurcagan/ytmusic-like-cleaner/raw/main/ytmusic-like-cleaner.user.js
// @version      2.1.0
// @description  Beğenilen şarkılar listeni seçtiğin yazı sistemlerine, kelimelere ya da sanatçılara göre tarar; önizler ya da istersen otomatik temizler. / Scan your YouTube Music likes by script, keyword or artist; preview, or clean automatically if you choose.
// @author       ozgurcagan
// @license      MIT
// @match        https://music.youtube.com/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(() => {
  'use strict';

  // Yazı sistemleri (Unicode Script). Varsayılan: hiçbiri seçili değil.
  const SCRIPTS = {
    Arabic: { tr: 'Arap', en: 'Arabic', re: /\p{Script=Arabic}/u },
    Cyrillic: { tr: 'Kiril', en: 'Cyrillic', re: /\p{Script=Cyrillic}/u },
    Devanagari: { tr: 'Devanagari', en: 'Devanagari', re: /\p{Script=Devanagari}/u },
    Han: { tr: 'Çince (Han)', en: 'Chinese (Han)', re: /\p{Script=Han}/u },
    Kana: { tr: 'Japonca (Kana)', en: 'Japanese (Kana)', re: /[\p{Script=Hiragana}\p{Script=Katakana}]/u },
    Hangul: { tr: 'Korece', en: 'Korean', re: /\p{Script=Hangul}/u },
    Thai: { tr: 'Tay', en: 'Thai', re: /\p{Script=Thai}/u },
    Greek: { tr: 'Yunan', en: 'Greek', re: /\p{Script=Greek}/u },
    Hebrew: { tr: 'İbrani', en: 'Hebrew', re: /\p{Script=Hebrew}/u },
  };

  const LIKES_URL = 'https://music.youtube.com/playlist?list=LM';
  const STORE_KEY = 'qx-like-cleaner-v2';
  const SPEEDS = { slow: 2500, normal: 1200 };   // iki kaldırma arası bekleme (ms)
  const MAX_EMPTY_SCROLLS = 6;                     // liste bitti sayılmadan önce boş kaydırma sayısı
  const DEFAULTS = { scripts: [], words: '', exclude: '', artist: false, auto: false, speed: 'normal', limit: 0, collapsed: false, autoAck: false };

  const lang = (navigator.language || 'en').toLowerCase().startsWith('tr') ? 'tr' : 'en';
  const T = {
    tr: {
      title: 'Beğeni Temizleyici', scripts: 'Yazı sistemleri', words: 'Aranacak kelimeler (virgülle)', exclude: 'Asla dokunma (virgülle)',
      artist: 'Sanatçı adına da bak', auto: 'Otomatik mod (onay sormadan kaldırır)', speed: 'Hız', slow: 'Yavaş', normal: 'Normal',
      limit: 'En fazla (0 = sınırsız)', scan: 'Önizle', remove: 'Eşleşenleri kaldır', start: 'Otomatik başlat', stop: 'Durdur',
      found: 'Eşleşen', scanned: 'Taranan', removed: 'Kaldırılan', confirm: (n) => `${n} şarkının beğenisi kaldırılacak. Devam edilsin mi?`,
      autoWarn: 'Otomatik mod, eşleşen şarkıların beğenisini sormadan kaldırır. Önce Önizle ile ayarlarını denemen önerilir. Açılsın mı?',
      none: 'Önce bir yazı sistemi ya da kelime seç.', done: 'Bitti.', copy: 'Listeyi kopyala', csv: 'CSV indir', copied: 'Panoya kopyalandı.',
      open: 'Beğenilenleri aç', notLikes: 'Bu sayfa beğenilen şarkılar listesi değil.', limitHit: 'Sınıra ulaşıldı.', top: 'Başa dön',
    },
    en: {
      title: 'Like Cleaner', scripts: 'Scripts', words: 'Keywords (comma-separated)', exclude: 'Never touch (comma-separated)',
      artist: 'Also check artist name', auto: 'Auto mode (removes without asking)', speed: 'Speed', slow: 'Slow', normal: 'Normal',
      limit: 'At most (0 = no limit)', scan: 'Preview', remove: 'Remove matches', start: 'Start auto', stop: 'Stop',
      found: 'Matches', scanned: 'Scanned', removed: 'Removed', confirm: (n) => `Remove your like from ${n} songs?`,
      autoWarn: 'Auto mode removes likes from matching songs without asking. Try your settings with Preview first. Turn it on?',
      none: 'Pick a script or a keyword first.', done: 'Done.', copy: 'Copy list', csv: 'Download CSV', copied: 'Copied to clipboard.',
      open: 'Open liked songs', notLikes: 'This page is not your liked songs list.', limitHit: 'Limit reached.', top: 'Back to top',
    },
  }[lang];

  const state = { running: false, matches: [], removed: [], scanned: 0 };
  const load = () => { try { return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(STORE_KEY)) || {}) }; } catch { return { ...DEFAULTS }; } };
  const save = (cfg) => localStorage.setItem(STORE_KEY, JSON.stringify(cfg));
  const patch = (p) => save({ ...load(), ...p });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const splitList = (s) => s.split(',').map((w) => w.trim().toLocaleLowerCase()).filter(Boolean);
  const onLikesPage = () => location.hostname === 'music.youtube.com' && /[?&]list=LM(&|$)/.test(location.search);

  // Eşleştirici: yazı sistemi YA DA kelime eşleşirse ve "asla dokunma" listesine takılmazsa true.
  const matcher = (cfg) => {
    const res = cfg.scripts.filter((k) => SCRIPTS[k]).map((k) => SCRIPTS[k].re);
    const words = splitList(cfg.words);
    const excl = splitList(cfg.exclude);
    if (!res.length && !words.length) return null;
    return (title, artist) => {
      const text = (cfg.artist ? `${title} ${artist}` : title);
      const low = text.toLocaleLowerCase();
      const all = `${title} ${artist}`.toLocaleLowerCase();
      if (excl.some((w) => all.includes(w))) return false;
      return res.some((re) => re.test(text)) || words.some((w) => low.includes(w));
    };
  };

  const el = (tag, props = {}, kids = []) => { const e = Object.assign(document.createElement(tag), props); kids.forEach((k) => e.append(k)); return e; };
  const setStatus = (t) => { const s = document.getElementById('qx-lc-status'); if (s) s.textContent = t; };
  const progress = () => setStatus(`${T.scanned}: ${state.scanned} · ${T.found}: ${state.matches.length} · ${T.removed}: ${state.removed.length}`);

  const rowInfo = (item) => ({
    title: item.querySelector('.title-column, .title')?.innerText?.trim() || '',
    artist: item.querySelector('.secondary-flex-columns')?.innerText?.trim().replace(/\s+/g, ' ') || '',
  });
  const likeRenderer = (item) => item.querySelector('ytmusic-like-button-renderer');
  const isLiked = (item) => likeRenderer(item)?.getAttribute('like-status') === 'LIKE';
  // Yalnız "beğen" düğmesi; "beğenme" düğmesine asla basılmaz.
  const likeButton = (item) => {
    const r = likeRenderer(item);
    return r?.querySelector('#button-shape-like button, button[aria-pressed="true"]') || null;
  };

  const unlike = async (m, delay) => {
    if (!isLiked(m.item)) return false;
    const b = likeButton(m.item);
    if (!b) return false;
    m.item.scrollIntoView({ block: 'center' });
    b.click();
    state.removed.push(m);
    m.item.style.outline = '2px solid #c0392b';
    progress();
    await sleep(delay);
    return true;
  };

  // Listeyi sonuna kadar kendisi kaydırarak tarar. onMatch verilirse her eşleşmede çağrılır (otomatik mod).
  const crawl = async (match, onMatch) => {
    const seen = new WeakSet(); let empty = 0;
    window.scrollTo(0, 0);
    while (state.running && empty < MAX_EMPTY_SCROLLS) {
      const items = [...document.querySelectorAll('ytmusic-responsive-list-item-renderer')].filter((i) => !seen.has(i));
      if (!items.length) { empty++; window.scrollBy(0, 1600); await sleep(1500); continue; }
      empty = 0;
      for (const item of items) {
        if (!state.running) break;
        seen.add(item); state.scanned++;
        const { title, artist } = rowInfo(item);
        if (title && isLiked(item) && match(title, artist)) {
          const m = { item, title, artist };
          state.matches.push(m);
          item.style.outline = '2px solid #e0a000';
          if (onMatch && !(await onMatch(m))) { state.running = false; break; }
        }
      }
      progress();
      items[items.length - 1]?.scrollIntoView({ block: 'end' });
      window.scrollBy(0, 800); await sleep(900);
    }
  };

  const begin = () => {
    if (state.running) return null;
    const cfg = load();
    const match = matcher(cfg);
    if (!match) { setStatus(T.none); return null; }
    if (!onLikesPage()) { setStatus(T.notLikes); return null; }
    document.querySelectorAll('ytmusic-responsive-list-item-renderer').forEach((i) => { i.style.outline = ''; });
    Object.assign(state, { running: true, matches: [], removed: [], scanned: 0 });
    return { cfg, match, delay: SPEEDS[cfg.speed] || SPEEDS.normal, limit: Math.max(0, +cfg.limit || 0) };
  };
  const finish = (extra = '') => { state.running = false; setStatus(`${T.done} ${extra}${T.scanned}: ${state.scanned} · ${T.found}: ${state.matches.length} · ${T.removed}: ${state.removed.length}`); };

  // Önizle: yalnız işaretler. remove=true ise sonunda bir kez onay sorar.
  const preview = async (remove) => {
    const run = begin(); if (!run) return;
    await crawl(run.match);
    if (remove && state.running && state.matches.length && window.confirm(T.confirm(run.limit ? Math.min(run.limit, state.matches.length) : state.matches.length))) {
      for (const m of state.matches) {
        if (!state.running) break;
        if (run.limit && state.removed.length >= run.limit) { finish(T.limitHit + ' '); return; }
        await unlike(m, run.delay);
      }
    }
    finish();
  };

  // Otomatik: tararken eşleşeni hemen kaldırır. Yalnız ayarlarda açıkça seçilmişse çalışır.
  const autoRun = async () => {
    if (!load().auto) return;
    const run = begin(); if (!run) return;
    let hit = false;
    await crawl(run.match, async (m) => {
      if (run.limit && state.removed.length >= run.limit) { hit = true; return false; }
      await unlike(m, run.delay);
      return true;
    });
    finish(hit ? T.limitHit + ' ' : '');
  };

  const rows = () => (state.removed.length ? state.removed : state.matches);
  async function copyList() {
    const text = rows().map((m) => (m.artist ? `${m.title} — ${m.artist}` : m.title)).join('\n');
    try { await navigator.clipboard.writeText(text); setStatus(T.copied); } catch { setStatus(text.slice(0, 200)); }
  }
  function downloadCsv() {
    const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
    const body = ['title,artist,removed', ...rows().map((m) => [q(m.title), q(m.artist), state.removed.includes(m) ? 'yes' : 'no'].join(','))].join('\n');
    const a = el('a', { href: URL.createObjectURL(new Blob(['\ufeff' + body], { type: 'text/csv' })), download: 'liked-songs-matches.csv' });
    document.body.append(a); a.click(); a.remove();
  }

  const buildUI = () => {
    if (document.getElementById('qx-lc')) return;
    const cfg = load();
    const box = el('div', { id: 'qx-lc' });
    box.style.cssText = 'position:fixed;top:72px;right:16px;width:310px;max-height:80vh;overflow:auto;z-index:9999;background:#111;color:#eee;border:1px solid #444;border-radius:10px;padding:12px;font:13px/1.4 system-ui,sans-serif';
    const body = el('div'); body.style.display = cfg.collapsed ? 'none' : '';
    const head = el('div', {}, [el('strong', { textContent: T.title })]); head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;cursor:pointer';
    const tog = el('span', { textContent: cfg.collapsed ? '▸' : '▾' }); head.append(tog);
    head.onclick = () => { const c = !load().collapsed; patch({ collapsed: c }); body.style.display = c ? 'none' : ''; tog.textContent = c ? '▸' : '▾'; };

    const list = el('div'); list.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:2px;margin:6px 0';
    Object.entries(SCRIPTS).forEach(([key, s]) => {
      const cb = el('input', { type: 'checkbox', checked: cfg.scripts.includes(key) });
      cb.onchange = () => { const c = load(); patch({ scripts: cb.checked ? [...new Set([...c.scripts, key])] : c.scripts.filter((x) => x !== key) }); };
      list.append(el('label', {}, [cb, ' ' + s[lang]]));
    });
    const input = (key, ph) => { const i = el('input', { type: 'text', value: cfg[key], placeholder: ph, title: ph }); i.style.cssText = 'width:100%;box-sizing:border-box;margin-bottom:6px'; i.onchange = () => patch({ [key]: i.value }); return i; };
    const check = (key, label, guard) => {
      const cb = el('input', { type: 'checkbox', checked: !!cfg[key] });
      cb.onchange = () => { if (cb.checked && guard && !guard()) { cb.checked = false; return; } patch({ [key]: cb.checked }); syncAuto(); };
      return el('label', { style: 'display:block;margin:2px 0' }, [cb, ' ' + label]);
    };
    const autoGuard = () => { if (load().autoAck) return true; const ok = window.confirm(T.autoWarn); if (ok) patch({ autoAck: true }); return ok; };

    const speed = el('select'); ['normal', 'slow'].forEach((v) => speed.append(el('option', { value: v, textContent: T[v], selected: cfg.speed === v })));
    speed.onchange = () => patch({ speed: speed.value });
    const limit = el('input', { type: 'number', min: 0, value: cfg.limit }); limit.style.width = '70px'; limit.onchange = () => patch({ limit: Math.max(0, +limit.value || 0) });

    const status = el('div', { id: 'qx-lc-status', textContent: onLikesPage() ? '' : T.notLikes }); status.style.margin = '6px 0';
    const btn = (label, fn) => { const b = el('button', { textContent: label }); b.style.cssText = 'margin:2px 4px 2px 0;padding:6px 8px;cursor:pointer'; b.onclick = fn; return b; };
    const startBtn = btn(T.start, autoRun); startBtn.style.background = '#7a1d12'; startBtn.style.color = '#fff';
    const syncAuto = () => { startBtn.style.display = load().auto ? '' : 'none'; };

    body.append(
      el('div', { textContent: T.scripts }), list,
      input('words', T.words), input('exclude', T.exclude),
      check('artist', T.artist), check('auto', T.auto, autoGuard),
      el('div', {}, [T.speed + ': ', speed, '  ' + T.limit + ': ', limit]),
      el('div', { style: 'margin-top:6px' }, [btn(T.scan, () => preview(false)), btn(T.remove, () => preview(true)), startBtn, btn(T.stop, () => { state.running = false; })]),
      el('div', {}, [btn(T.copy, copyList), btn(T.csv, downloadCsv), btn(T.open, () => { location.href = LIKES_URL; }), btn(T.top, () => window.scrollTo(0, 0))]),
      status,
    );
    syncAuto();
    box.append(head, body);
    document.body.append(box);
  };

  // Esc her zaman durdurur.
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && state.running) { state.running = false; setStatus(T.stop + '.'); } });

  const wait = setInterval(() => { if (document.body) { clearInterval(wait); buildUI(); } }, 500);

  // Test için dışa açılan yardımcılar (tarayıcıda etkisizdir).
  if (typeof globalThis.__QX_TEST__ === 'object') Object.assign(globalThis.__QX_TEST__, { matcher, preview, autoRun, state, load, save, likeButton });
})();
