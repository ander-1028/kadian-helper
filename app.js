const $ = s => document.querySelector(s), main = $('#main');
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const search = makeSearch(DATA);
const dev = Object.fromEntries(DATA.D.map(d => [d.id, d])), ent = Object.fromEntries(DATA.E.map(e => [e.id, e]));
const ICON = {
  ac: '<rect x="2.5" y="5" width="19" height="8" rx="2"/><path d="M6 10h12M7 16.5c0 1.5-1 1.5-1 3M12 16.5c0 1.5-1 1.5-1 3M17 16.5c0 1.5-1 1.5-1 3"/>',
  wash: '<rect x="4" y="2.5" width="16" height="19" rx="2.5"/><circle cx="12" cy="13.5" r="5"/><path d="M7.5 13.5c1.5-1.3 3-1.3 4.500 0s3 1.300 4.500 0M7 5.800h3M16.500 5.800h.5"/>',
  fridge: '<rect x="5" y="2.500" width="14" height="19" rx="2"/><path d="M5 12h14M12 2.500V12M10 6v3M14 6v3M10.500 15h3"/>',
  ih: '<rect x="2.500" y="5" width="19" height="14" rx="2.500"/><circle cx="8" cy="11" r="3"/><circle cx="16" cy="11" r="3"/><path d="M9 16.500h6"/>',
  oven: '<rect x="2.500" y="5" width="19" height="14" rx="2"/><rect x="5" y="8" width="10" height="8" rx="1"/><path d="M5.500 13h9M18.300 9h.1M18.300 12h.1M18.300 15h.1"/>',
  micro: '<rect x="2.500" y="5.500" width="19" height="13" rx="2"/><path d="M15.500 5.500v13M5.500 10c1.200-1 2.300-1 3.500 0s2.300 1 3.500 0M5.500 14c1.200-1 2.300-1 3.500 0s2.300 1 3.500 0M18.500 9v.1M18.500 13v2"/>',
  vac: '<path d="M14 3h4l-5.500 15M4 21h11l-1.500-3H6.500zM18 3l1.500 5-4 1"/>',
  coffee: '<path d="M4 3h15v5H4zM4 8v13h15M4 21h16M14.500 8v2.500M9.500 14h7v2a3 3 0 0 1-3 3h-1a3 3 0 0 1-3-3z"/>',
};
const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[d.icon]}</svg>`;
let query = '';

/* ---------- 保養日期（只存在這支手機） ---------- */
const DAY = 864e5, BASE = new Date(2027, 0, 2); // 星期六，和 build.js 一致
let done = {};
try { done = JSON.parse(localStorage.getItem('done')) || {}; } catch { /* 壞掉的資料當作沒有紀錄 */ }
const save = () => { try { localStorage.setItem('done', JSON.stringify(done)); } catch { alert('這支手機現在不能儲存紀錄（可能開著無痕模式）。'); } };
const today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const fmt = d => `${d.getFullYear() === new Date().getFullYear() ? '' : d.getFullYear() + '/'}${d.getMonth() + 1}/${d.getDate()}`;
const every = t => [parseInt(t.every), t.every.slice(-1)];
function dueDate(t) {
  const last = done[t.id] && done[t.id].last;
  if (!last) return null;
  const d = parse(last), [n, u] = every(t);
  if (u === 'w') return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7 * n);
  const r = new Date(d.getFullYear(), d.getMonth() + n, 1);
  r.setDate(Math.min(d.getDate(), new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate()));
  return r;
}
const left = t => { const d = dueDate(t); return d ? Math.round((d - today()) / DAY) : null; };
const firstSat = (y, m) => { const d = new Date(y, m, 1); d.setDate(1 + (6 - d.getDay() + 7) % 7); return d; };
// 行事曆固定在星期六早上 10 點。挑出最接近到期日的那個檔案。
function calendar(t) {
  const [n, u] = every(t), now = today(), due = dueDate(t), from = due && due > now ? due : new Date(+now + DAY + 36e5 * 2);
  if (u === 'w') {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate()); d.setDate(d.getDate() + (6 - d.getDay()));
    return { d, k: Math.round((d - BASE) / DAY / 7) % n, rule: `FREQ=WEEKLY;INTERVAL=${n}` };
  }
  let d = firstSat(from.getFullYear(), from.getMonth());
  if (d <= now) d = firstSat(from.getFullYear(), from.getMonth() + 1);
  return { d, k: ((d.getFullYear() - 2027) * 12 + d.getMonth()) % n, rule: `FREQ=MONTHLY;INTERVAL=${n};BYDAY=1SA` };
}
function googleLink(t, c) {
  const p = iso(c.d).replace(/-/g, '');
  return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: '🔧 ' + t.zh, dates: `${p}T100000/${p}T103000`, ctz: 'Asia/Taipei', recur: 'RRULE:' + c.rule,
    details: location.href.split('#')[0] + '#/e/' + (t.e || t.id) });
}
const UNIT = { w: '週', m: '個月' };

/* ---------- 畫面 ---------- */
const row = (e, showDev = true) => `<li><a href="#/e/${e.id}">${showDev ? icon(dev[e.d]) : ''}<span class="txt">${esc(e.q)}<small>${esc(e.en)}</small></span>${e.codeLabel ? `<span class="led" aria-hidden="true">${esc(e.codeLabel)}</span>` : ''}</a></li>`;
const list = (es, s) => `<ul class="list">${es.map(e => row(e, s)).join('')}</ul>`;
const back = '<button class="back" data-back>‹ 返回</button>';
function callBox(d) {
  const b = d.tel.map(([n, t]) => `<a class="btn call" href="tel:${t.replace(/\D/g, '')}">打給${esc(d.brand)}（${esc(n)}）<span>${esc(t)}</span></a>`).join('');
  return b || `<a class="btn call" href="${d.web}" target="_blank" rel="noopener">開啟${esc(d.brand)}官網找客服</a><p class="meta">說明書沒有寫客服電話。</p>`;
}
function task(t) {
  const n = left(t), last = done[t.id] && done[t.id].last, c = calendar(t), [k, u] = every(t), isToday = last === iso(today());
  const state = n === null ? '<span>還沒有紀錄</span>' : n < 0 ? `<span class="due late">過期 ${-n} 天</span>` : n === 0 ? '<span class="due late">今天到期</span>' : `<span class="due">還有 ${n} 天</span>（${fmt(dueDate(t))}）`;
  return `<section class="task"><h3>${esc(t.zh)}</h3><p>${state}${last ? `，上次 ${fmt(parse(last))}` : ''}</p>
    <p>每 ${k} ${UNIT[u]}。${t.sug ? `這是建議，說明書${esc(t.src)}` : `說明書：${esc(t.src)}`}</p>
    <div class="row"><button class="btn ${isToday ? '' : 'main'}" data-done="${t.id}">${isToday ? '✓ 已記錄（取消）' : '今天做了'}</button>
    <a class="btn" href="cal/${t.id}-${c.k}.ics" target="_self">加到行事曆</a></div>
    <p>行事曆第一次提醒：${fmt(c.d)}（六）10:00。<a href="${esc(googleLink(t, c))}" target="_blank" rel="noopener">用 Google 日曆</a>　<a href="#/e/${t.e || t.id}">看做法</a></p></section>`;
}

const standalone = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches;
function installTip() {
  let hide; try { hide = localStorage.getItem('noTip'); } catch { /* 無痕模式 */ }
  if (standalone() || hide) return '';
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return `<div class="box install"><p><b>放到主畫面，像 App 一樣用</b>${ios ? '用 Safari 打開，按「分享」（有些手機要先按「⋯」），再選「加入主畫面」。' : '打開瀏覽器選單，選「加到主畫面」或「安裝應用程式」。'}</p><button data-tip aria-label="關閉提示">×</button></div>`;
}
function results() {
  const box = $('#out'); if (!box) return;
  if (!query.trim()) {
    const late = DATA.T.filter(t => left(t) !== null && left(t) <= 0).length;
    box.innerHTML = `${late ? `<p class="box warn"><a href="#/care">有 ${late} 項保養到期了，去看看</a></p>` : ''}
      <h2>選家電</h2><div class="grid">${DATA.D.map(d => `<a href="#/d/${d.id}">${icon(d)}${esc(d.zh)}</a>`).join('')}</div>
      ${installTip()}
      <h2>常見問題</h2>${list(['ac-app-pair', 'ac-notcold', 'ac-drip', 'wash-u11', 'wash-shake', 'fridge-noice', 'ih-dash', 'vac-block', 'coffee-noflow'].map(i => ent[i]))}`;
    return;
  }
  const r = search(query);
  box.innerHTML = r.length ? `<h2 role="status">找到 ${r.length} 個答案</h2>${list(r)}`
    : `<h2 role="status">找不到「${esc(query)}」</h2><p>試試看短一點的說法，例如「冷氣 漏水」、「U11」或「fridge noise」。也可以直接選家電：</p>
      <div class="grid">${DATA.D.map(d => `<a href="#/d/${d.id}">${icon(d)}${esc(d.zh)}</a>`).join('')}</div>`;
}
const PAGES = {
  '': () => {
    main.innerHTML = `<h1>哪裡壞了？</h1><div class="search"><input id="q" type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="搜尋問題" placeholder="例：冷氣不冷、U11、not cooling" value="${esc(query)}"><button data-clear aria-label="清除" ${query ? '' : 'hidden'}>×</button></div><div id="out"></div>`;
    results();
  },
  d: id => {
    const d = dev[id]; if (!d) return PAGES['']();
    const by = t => DATA.E.filter(e => e.d === id && e.t === t).sort((a, b) => (b.hot || 0) - (a.hot || 0));
    main.innerHTML = `${back}<h1>${esc(d.zh)}</h1><p class="meta">${esc(d.en)}｜${esc(d.brand)} ${esc(d.model)}</p>
      <h2>出問題了</h2>${list(by('fix'), false)}<h2>清潔保養</h2>${list(by('clean'), false)}${by('use').length ? `<h2>怎麼用</h2>${list(by('use'), false)}` : ''}<h2>叫修</h2>${callBox(d)}`;
  },
  e: id => {
    const e = ent[id]; if (!e) return PAGES['']();
    const d = dev[e.d], ts = DATA.T.filter(t => (t.e || t.id) === id);
    main.innerHTML = `${back}<div>${e.codeLabel ? `<span class="led big">${esc(e.codeLabel)}</span>` : ''}</div><h1>${esc(e.q)}</h1>
      ${e.w ? `<div class="box warn"><b>注意</b><p>${esc(e.w)}</p></div>` : ''}
      <ol class="steps ${e.s.length === 1 ? 'one' : ''}">${e.s.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
      ${e.n ? `<div class="box"><p>${esc(e.n)}</p></div>` : ''}
      ${ts.length ? `<h2>下次什麼時候做</h2>${ts.map(task).join('')}` : ''}
      ${e.call ? `<h2>還是不行就叫修</h2>${callBox(d)}` : ''}
      <p class="meta">${esc(e.en)}<br>來源：${esc(d.brand)} ${e.m === 'app' ? '雲端智慧控 App' : esc(d.model)} 說明書第 ${esc(e.p)} 頁。<br><a href="#/d/${d.id}">看${esc(d.zh)}的所有問題</a></p>`;
  },
  care: () => {
    const key = t => left(t) === null ? 1e4 : left(t);
    main.innerHTML = `<h1>保養時間</h1><p>做完就按「今天做了」，會算出下次的日期。紀錄只存在這支手機。</p>
      <p><a class="btn main" href="cal/all.ics" target="_self">全部加到行事曆（${DATA.T.length} 項）</a></p>
      <p class="meta">加到行事曆需要網路。提醒固定在星期六早上 10:00，加進去後可以自己改時間。</p>
      ${[...DATA.T].sort((a, b) => key(a) - key(b)).map(task).join('')}`;
  },
};
let moves = 0;
function route(keep) {
  const [p, id] = location.hash.replace(/^#\/?/, '').split('/'), page = PAGES[p] ? p : '';
  const y = scrollY;
  PAGES[page](id);
  const tab = page === 'care' ? 'care' : 'home';
  document.querySelectorAll('#tabs a').forEach(a => a.dataset.tab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  const late = DATA.T.filter(t => left(t) !== null && left(t) <= 0).length;
  $('#badge').hidden = !late; $('#badge').textContent = late;
  scrollTo(0, keep === true ? y : 0);
}
addEventListener('hashchange', () => { moves++; route(); main.focus({ preventScroll: true }); });
document.addEventListener('input', e => { if (e.target.id === 'q') { query = e.target.value; $('[data-clear]').hidden = !query; results(); } });
document.addEventListener('keydown', e => { if (e.target.id === 'q' && e.key === 'Enter') e.target.blur(); }); // 收起鍵盤
document.addEventListener('click', e => {
  const b = e.target.closest('button,#tabs a'); if (!b) return;
  if (b.dataset.tab === 'home') { query = ''; if (!location.hash.replace(/^#\/?/, '')) route(); }
  if ('back' in b.dataset) { if (moves) { moves -= 2; history.back(); } else location.hash = '#/'; }
  if ('clear' in b.dataset) { query = ''; $('#q').value = ''; b.hidden = true; results(); $('#q').focus(); }
  if ('tip' in b.dataset) { try { localStorage.setItem('noTip', 1); } catch { /* 無痕模式 */ } b.parentNode.remove(); }
  if (b.dataset.done) {
    const id = b.dataset.done, now = iso(today()), cur = done[id];
    if (cur && cur.last === now) { if (cur.prev) done[id] = { last: cur.prev }; else delete done[id]; }
    else done[id] = { last: now, prev: cur && cur.last };
    save(); route(true);
    const again = document.querySelector(`[data-done="${id}"]`); if (again) { again.focus({ preventScroll: true }); again.scrollIntoView({ block: 'nearest' }); }
  }
});
route();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
