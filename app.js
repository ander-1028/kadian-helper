// 新版裝好時重新載入，避免新舊檔案混在一起
if ('serviceWorker' in navigator) {
  if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => location.reload());
  navigator.serviceWorker.register('sw.js').catch(() => {});
  // 主畫面的 App 從背景回來不會重新載入，所以每次回到畫面都檢查一次新版
  document.addEventListener('visibilitychange', () => { if (!document.hidden) navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {}); });
}
if (!document.querySelector('#app')) location.reload(); // 從第一版升級
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const dev = Object.fromEntries(DATA.D.map(d => [d.id, d])), ent = Object.fromEntries(DATA.E.map(e => [e.id, e]));
/* ---------- 保養日期（只存在這支手機） ---------- */
const DAY = 864e5;
let done = {};
try { done = JSON.parse(localStorage.getItem('done')) || {}; } catch { /* 壞掉的資料當作沒有紀錄 */ }
const save = () => { try { localStorage.setItem('done', JSON.stringify(done)); } catch { alert('這支手機現在不能儲存紀錄（可能開著無痕模式）。'); } };
const today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const fmt = d => `${d.getFullYear() === new Date().getFullYear() ? '' : d.getFullYear() + '/'}${d.getMonth() + 1}/${d.getDate()}`;
function dueDate(t) {
  const last = done[t.id] && done[t.id].last;
  if (!last) return null;
  return addEvery(parse(last), t);
}
const left = t => { const d = dueDate(t); return d ? Math.round((d - today()) / DAY) : null; };
// 沒有紀錄就從今天起算一個週期；已經過期就從明天開始
function calendar(t) {
  const now = today(), due = dueDate(t) || addEvery(now, t);
  return slot(due > now ? due : addDays(now, 1), t);
}
function googleLink(t, c) {
  const p = iso(c.d).replace(/-/g, '');
  return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: '🔧 ' + t.zh, dates: `${p}T100000/${p}T103000`, ctz: 'Asia/Taipei', recur: 'RRULE:' + c.rule,
    details: location.href.split('#')[0] + '#/e/' + (t.e || t.id) });
}
const UNIT = { w: '週', m: '個月' };

/* ---------- 畫面 ---------- */
// 首頁的牆：[家電, x, y, 寬, 高, 名字的 x, 名字的 y]
const WALL = [['ac', 14, 2, 190, 60, 109, 86], ['micro', 232, 6, 112, 66, 288, 97], ['fridge', 14, 116, 112, 220, 70, 361], ['oven', 150, 132, 98, 66, 199, 223], ['coffee', 267, 118, 78, 80, 306, 223],
  ['ih', 172, 237, 150, 52, 247, 361], ['wash', 40, 374, 104, 111, 92, 510], ['vac', 228, 371, 75, 114, 266, 510]];
const scene = () => `<svg class="scene" viewBox="0 0 360 518" role="group" aria-label="選家電">
  <path class="shelf" d="M222 74h132M142 200h212M2 338h356M2 487h356"/><path d="M142 288h212v12H142zM150 300h196v36H150zM248 300v36M238 312v10M258 312v10"/>
  ${WALL.map(([id, x, y, w, h, tx, ty]) => `<a href="#/d/${id}"><rect class="hit" x="${x - 6}" y="${y - 4}" width="${w + 12}" height="${ty - y + 12}"/><use href="#${id}" x="${x}" y="${y}" width="${w}" height="${h}"/><text x="${tx}" y="${ty}">${dev[id].zh}</text></a>`).join('')}</svg>`;
const head = (d, title, sub, cls = '') => `<header class="${cls}"><div><div class="txt"><button class="back" data-back>返回</button>${title}${sub || ''}</div>${d ? `<svg viewBox="${$('#' + d.id).getAttribute('viewBox')}" preserveAspectRatio="xMaxYMax" aria-hidden="true"><use href="#${d.id}"/></svg>` : ''}</div></header>`;
const list = es => `<ul class="list">${es.map(e => `<li><a href="#/e/${e.id}">${esc(e.q)}</a></li>`).join('')}</ul>`;
function callBox(d) {
  return d.tel.map(([n, t]) => `<a class="call" href="tel:${t.replace(/\D/g, '')}"><span>打給${esc(d.brand)}<br>${esc(n)}</span><span class="num">${esc(t)}</span></a>`).join('')
    || `<a class="call" href="${d.web}" target="_blank" rel="noopener">開啟${esc(d.brand)}官網找客服</a><p class="meta">說明書沒有寫客服電話。</p>`;
}
function taskBody(t, link) {
  const last = done[t.id] && done[t.id].last, c = calendar(t), [k, u] = everyOf(t), isToday = last === iso(today()), due = dueDate(t);
  return `<div class="body"><p>${last ? `上次 ${fmt(parse(last))}，下次 ${fmt(due)}。` : '還沒有紀錄。做完按「今天做了」，就會算出下次的日期。'}</p>
    <p>每 ${k} ${UNIT[u]}做一次。${t.sug ? `這是建議，說明書${esc(t.src)}。` : `說明書寫：${esc(t.src)}。`}</p>
    <div class="row"><button class="btn ${isToday ? '' : 'main'}" data-done="${t.id}">${isToday ? '取消今天的紀錄' : '今天做了'}</button><a class="btn" href="cal/${t.id}-${c.k}.ics" target="_self">加到行事曆</a></div>
    <p>行事曆第一次提醒是 ${fmt(c.d)}（六）早上 10:00。<a href="${esc(googleLink(t, c))}" target="_blank" rel="noopener">改用 Google 日曆</a></p>${link ? `<p><a href="#/e/${t.e || t.id}">看步驟</a></p>` : ''}</div>`;
}
function dueTag(t) {
  const n = left(t);
  return n === null ? `<span class="due">每 ${everyOf(t)[0]} ${UNIT[everyOf(t)[1]]}</span>` : n < 0 ? `<span class="due over">過期 ${-n} 天</span>` : n === 0 ? '<span class="due over">今天</span>' : `<span class="due">還有 ${n} 天</span>`;
}
const standalone = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches;
function installTip() {
  let hide; try { hide = localStorage.getItem('noTip'); } catch { /* 無痕模式 */ }
  if (standalone() || hide) return '';
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return `<div class="tip"><p>${ios ? '放到主畫面：用 Safari 打開，按「分享」，再選「加入主畫面」。' : '放到主畫面：打開瀏覽器選單，選「加到主畫面」。'}</p><button data-tip>知道了</button></div>`;
}
const allNo = () => Math.min(weekNo(saturday(today())), WEEKS - 1);
const lateCount = () => DATA.T.filter(t => left(t) !== null && left(t) <= 0).length;
const updateBox = '<div class="update"><button class="btn" data-update>檢查更新</button><p role="status"></p></div>';
async function checkUpdate(btn) {
  const say = s => { btn.nextElementSibling.textContent = s; };
  btn.disabled = true; say('檢查中…');
  try {
    const r = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if (!r) return location.reload();
    await fetch('sw.js', { cache: 'no-store' }); // 沒網路時在這裡就會出錯，不會誤報「最新版」
    await r.update();
    const w = r.installing || r.waiting;
    // 有新版：裝好後 controllerchange 會自動重新載入
    if (w) { say('正在換成新版…'); w.addEventListener('statechange', () => { if (w.state === 'redundant') { say('更新失敗，請再試一次。'); btn.disabled = false; } }); return; }
    say(`已經是最新版（${((await caches.keys())[0] || '').slice(0, 4)}）`);
  } catch { say('連不上網路，等一下再試。'); }
  btn.disabled = false;
}
/* ---------- 新增家電（雲端部分在 server/） ---------- */
const CLOUD = 'https://socmagaawlkkgnalfiaz.supabase.co/functions/v1/appliance';
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* 無痕模式 */ } return null; };
const SAY = { password: '密碼不對，請再試一次。', wait: '密碼錯太多次了，請一小時後再試。', unset: '家庭密碼還沒設定好。', file: '檔案沒有傳成功，請再試一次。', input: '資料有缺，請檢查一下。' };
const GONE = '連不上，請確認有網路再試一次。';
async function cloud(body) {
  let r;
  try { r = await fetch(CLOUD, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch { throw new Error(GONE); }
  const j = await r.json().catch(() => ({}));
  if (r.ok) return j;
  if (j.error === 'password') store('pw', null);
  throw new Error(SAY[j.error] || '雲端出了問題，請等一下再試。');
}
let waiting = [];
try { waiting = JSON.parse(store('waiting')) || []; } catch { /* 壞掉就重抓 */ }
const waitingBoxes = () => waiting.map(w => `<div class="wait"><b>${esc(w.name)}</b><span>新增中…</span></div>`).join('');
function loadWaiting() {
  return cloud({ do: 'list' }).then(l => {
    waiting = l; store('waiting', JSON.stringify(l));
    if ($('#waiting')) $('#waiting').innerHTML = waitingBoxes();
  }).catch(() => {}); // 沒網路就先顯示上次的
}
const pwField = (name = '家庭密碼') => store('pw') ? '' : `<label>${name}<input name="pw" type="password" autocomplete="current-password" required></label>`;
const canPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
async function sendManual(form, say) {
  const file = form.pdf.files[0], name = form.product.value.trim(), pw = form.pw ? form.pw.value : store('pw');
  if (!name) throw new Error('請填產品名稱。');
  if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') throw new Error('手冊要是 PDF 檔。');
  if (file.size > 50 * 1024 * 1024) throw new Error('檔案太大，上限是 50 MB。');
  say('上傳中，請不要關掉…');
  const { id, url } = await cloud({ do: 'start', pw, name });
  store('pw', pw);
  let r;
  try { r = await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'application/pdf' }, body: file }); } catch { throw new Error(GONE); }
  if (!r.ok) throw new Error(SAY.file);
  await cloud({ do: 'finish', pw, id });
  await loadWaiting();
  location.hash = '#/';
}
async function changePw(form, say) {
  const pw = form.pw ? form.pw.value : store('pw'), next = form.next.value;
  if (next !== form.again.value) throw new Error('兩次新密碼不一樣。');
  await cloud({ do: 'setpw', pw, next });
  store('pw', next);
  form.next.value = form.again.value = '';
  if (form.pw) form.pw.closest('label').remove();
  say('改好了。請把新密碼告訴家人。');
}
async function allowPush(form, say) {
  const pw = form.pw ? form.pw.value : store('pw');
  // iPhone 規定按下去就要馬上問，所以先問再連線
  if (await Notification.requestPermission() !== 'granted') throw new Error('通知沒有打開。請到 iPhone「設定」的「通知」，找到「家電幫手」打開。');
  say('設定中…');
  const { key } = await cloud({ do: 'key', pw });
  store('pw', pw);
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  await cloud({ do: 'subscribe', pw, sub: sub.toJSON() });
  say('好了。有人新增家電時，這支手機會收到通知。');
}
const TAB = [['fix', '壞了'], ['clean', '清潔'], ['use', '怎麼用']];
const WARN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 21h20zM12 10v5M12 18v.1"/></svg>';
const PAGES = {
  '': () => {
    const n = lateCount();
    return `<main id="main" tabindex="-1"><h1>哪一台有問題？</h1>${n ? `<a class="late" href="#/care">有 ${n} 項保養到期了</a>` : ''}${scene()}<div id="waiting">${waitingBoxes()}</div><a class="btn add" href="#/add">新增家電</a>${installTip()}${updateBox}</main>`;
  },
  d: (id, tab = 'fix') => {
    const d = dev[id]; if (!d) return PAGES['']();
    const of = t => DATA.E.filter(e => e.d === id && e.t === t).sort((a, b) => (b.hot || 0) - (a.hot || 0));
    const es = of(tab), codes = tab === 'fix' ? DATA.E.filter(e => e.d === id && e.codeLabel) : [], app = es.filter(e => e.m === 'app'), rest = es.filter(e => e.m !== 'app' && !e.codeLabel);
    return head(d, `<h1>${esc(d.zh)}</h1>`, `<p>${esc(d.brand)} ${esc(d.model)}</p>`, 'device') + `<main id="main" tabindex="-1">
      <nav class="seg" aria-label="分類">${TAB.filter(([t]) => of(t).length).map(([t, n]) => `<a href="#/d/${id}/${t}" data-swap ${t === tab ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav>
      ${codes.length ? `<h2>螢幕上有代碼</h2><div class="codes">${codes.map(e => `<a class="led" href="#/e/${e.id}" aria-label="${esc(e.q)}">${esc(e.codeLabel)}</a>`).join('')}</div><h2>沒有代碼</h2>` : ''}${list(rest)}
      ${app.length ? `<h2>手機 App</h2>${list(app)}` : ''}${tab === 'fix' ? `<h2>叫修</h2>${callBox(d)}` : ''}</main>`;
  },
  e: id => {
    const e = ent[id]; if (!e) return PAGES['']();
    const d = dev[e.d], ts = DATA.T.filter(t => (t.e || t.id) === id);
    return head(d, `<h1>${esc(e.q)}</h1>`) + `<main id="main" tabindex="-1">
      ${e.w ? `<div class="warn">${WARN}<p>${esc(e.w)}</p></div>` : ''}
      <ol class="steps ${e.s.length === 1 ? 'one' : ''}">${e.s.map(s => `<li><span>${esc(s)}</span></li>`).join('')}</ol>
      ${e.n ? `<p class="note">${esc(e.n)}</p>` : ''}
      ${ts.map(t => `<h2>${esc(t.zh)}</h2>${taskBody(t)}`).join('')}
      ${e.call ? `<h2>還是不行</h2>${callBox(d)}` : ''}
      <p class="meta" lang="en">${esc(e.en)}</p><p class="meta">出自${esc(d.brand)}${e.m === 'app' ? '「雲端智慧控」App' : ` ${esc(d.model)} `}說明書第 ${esc(e.p)} 頁</p></main>`;
  },
  add: () => `<header><div><div class="txt"><button class="back" data-back>返回</button><h1>新增家電</h1></div></div></header><main id="main" tabindex="-1">
      <form data-form="add"><label>產品名稱<input name="product" maxlength="30" placeholder="例如：客廳除濕機" required></label>
      <label>說明書 PDF<input name="pdf" type="file" accept="application/pdf,.pdf" required></label>${pwField()}
      <button class="btn main">上傳</button><p role="status"></p></form>
      <p class="meta">名稱會馬上出現在首頁，內容要等整理好才有。說明書不會公開。</p>
      <h2>收通知</h2>${canPush() ? `<p>有人新增家電時，通知這支手機。</p><form data-form="push">${pwField()}<button class="btn">允許通知</button><p role="status"></p></form>` : '<p>要先把家電幫手加入主畫面，再從主畫面打開，才能收通知。</p>'}
      <h2>改家庭密碼</h2><form data-form="setpw">${pwField('現在的家庭密碼')}<label>新密碼（至少 6 個字）<input name="next" type="password" autocomplete="new-password" minlength="6" maxlength="24" required></label>
      <label>再打一次新密碼<input name="again" type="password" autocomplete="new-password" required></label><button class="btn">改密碼</button><p role="status"></p></form></main>`,
  care: () => {
    const late = DATA.T.filter(t => left(t) !== null && left(t) <= 0).sort((a, b) => left(a) - left(b)), days = t => parseInt(t.every) * (t.every.endsWith('w') ? 7 : 30),
      rest = DATA.T.filter(t => !late.includes(t)).sort((a, b) => days(a) - days(b));
    const item = t => `<details data-t="${t.id}"><summary><span>${esc(t.zh)}</span>${dueTag(t)}</summary>${taskBody(t, true)}</details>`;
    return `<header><div><div class="txt"><h1>保養</h1><p>紀錄存在這支手機裡</p></div></div></header><main id="main" tabindex="-1">
      ${late.length ? `<h2>到期了</h2>${late.map(item).join('')}` : ''}
      ${late.length ? '<h2>還沒到</h2>' : ''}${rest.map(item).join('')}
      <div class="row"><a class="btn" href="cal/all-${allNo()}.ics" target="_self">全部加到行事曆（${DATA.T.length} 項）</a></div>
      <p class="meta">加到行事曆需要網路。每一項都從現在起算，過一個週期才第一次提醒，時間是星期六早上 10:00。</p></main>`;
  },
};
let moves = 0;
function route(keep) {
  const [p, id, tab] = location.hash.replace(/^#\/?/, '').split('/'), page = PAGES[p] && (p !== 'd' || dev[id]) && (p !== 'e' || ent[id]) ? p : '', y = scrollY;
  const open = [...document.querySelectorAll('details[open]')].map(x => x.dataset.t);
  $('#app').innerHTML = PAGES[page](id, TAB.some(([t]) => t === tab) ? tab : undefined);
  if (keep) document.querySelectorAll('details').forEach(x => { x.open = open.includes(x.dataset.t); });
  document.body.className = page ? '' : 'home';
  const on = page === 'care' ? 'care' : 'home', n = lateCount();
  document.querySelectorAll('#tabs a').forEach(a => a.dataset.tab === on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('#badge').hidden = !n; $('#badge').textContent = n;
  scrollTo(0, keep ? y : 0);
  if (!page) loadWaiting();
}
addEventListener('hashchange', () => { moves++; route(); $('#main').focus({ preventScroll: true }); });
document.addEventListener('click', e => {
  const b = e.target.closest('button,[data-swap]'); if (!b) return;
  // 切換分類不算一頁，按「返回」才會直接回到家電
  if ('swap' in b.dataset) { e.preventDefault(); history.replaceState(null, '', b.getAttribute('href')); route(); }
  if ('back' in b.dataset) { if (moves) { moves -= 2; history.back(); } else location.hash = '#/'; }
  if ('update' in b.dataset) checkUpdate(b);
  if ('tip' in b.dataset) { try { localStorage.setItem('noTip', 1); } catch { /* 無痕模式 */ } b.parentNode.remove(); }
  if (b.dataset.done) {
    const id = b.dataset.done, now = iso(today()), cur = done[id];
    if (cur && cur.last === now) { if (cur.prev) done[id] = { last: cur.prev }; else delete done[id]; }
    else done[id] = { last: now, prev: cur && cur.last };
    save(); route(true);
    const again = document.querySelector(`[data-done="${id}"]`); again.focus({ preventScroll: true }); again.scrollIntoView({ block: 'nearest' });
  }
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, btn = f.querySelector('button'), say = s => { f.querySelector('[role=status]').textContent = s; };
  btn.disabled = true;
  try { await ({ add: sendManual, push: allowPush, setpw: changePw })[f.dataset.form](f, say); } catch (x) {
    say(x.message);
    // 記住的密碼失效了：補回密碼欄，不清掉已經填好的東西
    if (!f.pw && !store('pw')) btn.insertAdjacentHTML('beforebegin', pwField());
  }
  btn.disabled = false;
});
route();
