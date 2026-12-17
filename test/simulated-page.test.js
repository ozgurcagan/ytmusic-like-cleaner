// Loads the userscript into a simulated YouTube Music Likes page and checks its behaviour.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const src = fs.readFileSync(path.join(__dirname, '..', 'ytmusic-like-cleaner.user.js'), 'utf8');
const SONGS = [
  ['Кино - Группа крови', 'Кино'], ['Bohemian Rhapsody', 'Queen'], ['夜に駆ける', 'YOASOBI'],
  ['Şımarık', 'Tarkan'], ['Nhạc Trẻ Remix', 'Various'], ['Smooth Bolero', 'Ravel Orchestra'],
  ['Dynamite', 'BTS 방탄소년단'], ['Кукушка', 'Полина Гагарина'], ['Hello', 'Adele'], ['Ночь', 'Keep Band'],
];
const BASE = { scripts: ['Cyrillic'], words: '', exclude: '', artist: false, auto: false, speed: 'normal', limit: 0, autoAck: true };

async function page(cfg, { confirm = true, escAfter = 0 } = {}) {
  const dom = new JSDOM('<!doctype html><body></body>', { url: 'https://music.youtube.com/playlist?list=LM', runScripts: 'outside-only' });
  const w = dom.window; const st = w.setTimeout.bind(w);
  w.setTimeout = (f) => st(f, 0);                 // run delays instantly
  Object.defineProperty(w.HTMLElement.prototype, 'innerText', { get() { return this.textContent; } });
  w.Element.prototype.scrollIntoView = () => {};
  w.scrollTo = () => {};
  let loaded = 0;
  const loadMore = () => {                         // lazy-load 3 rows per scroll, like the real page
    for (let k = 0; k < 3 && loaded < SONGS.length; k++, loaded++) {
      const [t, a] = SONGS[loaded];
      const row = w.document.createElement('ytmusic-responsive-list-item-renderer');
      row.innerHTML = `<div class="title-column">${t}</div><div class="secondary-flex-columns">${a}</div>
        <ytmusic-like-button-renderer like-status="LIKE">
          <yt-button-shape id="button-shape-dislike"><button class="dislike"></button></yt-button-shape>
          <yt-button-shape id="button-shape-like"><button class="like" aria-pressed="true"></button></yt-button-shape>
        </ytmusic-like-button-renderer>`;
      row.querySelector('.dislike').onclick = () => { row.dataset.disliked = '1'; };
      row.querySelector('.like').onclick = () => row.querySelector('ytmusic-like-button-renderer').setAttribute('like-status', 'INDIFFERENT');
      w.document.body.append(row);
    }
  };
  w.scrollBy = loadMore; loadMore();
  let confirms = 0; w.confirm = () => { confirms++; return confirm; };
  if (escAfter) {
    let n = 0; const click = w.HTMLButtonElement.prototype.click;
    w.HTMLButtonElement.prototype.click = function () { click.call(this); if (++n >= escAfter) w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape' })); };
  }
  w.localStorage.setItem('qx-like-cleaner-v2', JSON.stringify({ ...BASE, ...cfg }));
  w.__QX_TEST__ = {};
  w.eval(src);
  const rows = () => [...w.document.querySelectorAll('ytmusic-responsive-list-item-renderer')];
  return {
    api: w.__QX_TEST__,
    get confirms() { return confirms; },
    unliked: () => rows().filter((r) => r.querySelector('ytmusic-like-button-renderer').getAttribute('like-status') !== 'LIKE').map((r) => r.querySelector('.title-column').textContent),
    disliked: () => rows().filter((r) => r.dataset.disliked).length,
  };
}

const cases = {
  async 'preview changes nothing'() {
    const p = await page({}); await p.api.preview(false);
    assert.strictEqual(p.api.state.scanned, 10); assert.strictEqual(p.api.state.matches.length, 3); assert.deepStrictEqual(p.unliked(), []);
  },
  async 'remove asks once and respects the never-touch list with artist matching'() {
    const p = await page({ exclude: 'keep', artist: true }); await p.api.preview(true);
    assert.strictEqual(p.confirms, 1); assert.strictEqual(p.disliked(), 0); assert.deepStrictEqual(p.unliked(), ['Кино - Группа крови', 'Кукушка']);
  },
  async 'declining the confirmation removes nothing'() {
    const p = await page({}, { confirm: false }); await p.api.preview(true);
    assert.deepStrictEqual(p.unliked(), []);
  },
  async 'auto mode does nothing unless enabled'() {
    const p = await page({ auto: false }); await p.api.autoRun();
    assert.strictEqual(p.api.state.scanned, 0); assert.deepStrictEqual(p.unliked(), []);
  },
  async 'auto mode removes matches by script, artist and keyword'() {
    const p = await page({ scripts: ['Kana', 'Hangul'], words: 'nhạc, bolero', artist: true, auto: true }); await p.api.autoRun();
    assert.strictEqual(p.disliked(), 0); assert.strictEqual(p.confirms, 0); assert.deepStrictEqual(p.unliked(), ['夜に駆ける', 'Nhạc Trẻ Remix', 'Smooth Bolero', 'Dynamite']);
  },
  async 'limit stops after N removals'() {
    const p = await page({ auto: true, limit: 2 }); await p.api.autoRun();
    assert.strictEqual(p.unliked().length, 2);
  },
  async 'Esc stops a running job'() {
    const p = await page({ auto: true }, { escAfter: 1 }); await p.api.autoRun();
    assert.strictEqual(p.unliked().length, 1);
  },
  async 'nothing selected does nothing'() {
    const p = await page({ scripts: [] }); await p.api.preview(true);
    assert.strictEqual(p.api.state.scanned, 0);
  },
};

(async () => {
  let failed = 0;
  for (const [name, fn] of Object.entries(cases)) {
    try { await fn(); console.log('ok   ', name); } catch (e) { failed++; console.log('FAIL ', name, '\n     ', e.message); }
  }
  console.log(failed ? `${failed} failed` : 'all passed');
  process.exit(failed ? 1 : 0);
})();
