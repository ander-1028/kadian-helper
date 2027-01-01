// 純文字比對搜尋，沒有 API、沒有 AI。每一行是一組意思相近的詞（中英文混合）。
const CONCEPTS = `
app 手機 應用程式 軟體 雲端 phone iphone android smartphone
連線 連不上 連不到 連接 配對 斷線 離線 connect connecting connection connected pair pairing disconnect disconnected offline link unable-to-connect
wifi wi-fi 無線 網路 分享器 路由器 network router internet
不冷 不冰 不涼 熱的 熱風 冷卻 cool cooling cold chill
不熱 不暖 加熱 暖氣 heat heating warm
開不了 打不開 不動 不會動 不運轉 沒電 沒反應 開機 壞掉 壞了 start power turn-on dead broken nothing-happens not-working doesnt-work stopped-working
漏水 滴水 積水 有水 leak leaking leaks leakage drip dripping puddle
聲音 噪音 吵 大聲 異音 noise noisy loud sound sounds hum buzzing
臭 異味 怪味 味道 霉味 smell smells smelly stink odor odour musty
發霉 黴 黑黑 mould mold moldy mouldy
煙 冒煙 smoke smoking
火 起火 火花 fire spark sparks burning
濾網 過濾 filter filters
清潔 清洗 洗淨 洗乾淨 保養 clean cleaning wash maintain maintenance
排水 drain draining
脫水 spin spinning
震動 搖晃 跳 shake shaking vibrate vibration vibrating
洗劑 洗衣精 洗衣粉 洗潔劑 柔軟精 detergent soap softener
冰塊 製冰 做冰 ice icemaker ice-cube
結冰 結凍 結霜 freeze freezing frozen frost
門 蓋子 上蓋 關不緊 關不起來 door lid
嗶 叫 警鈴 警報 beep beeps beeping alarm ringing
閃 閃爍 閃燈 flash flashing blink blinking
燈 燈號 light lights lamp led
遙控器 遙控 remote controller
按鍵 按鈕 面板 觸控 button buttons panel touch key
鎖 鎖住 鑰匙 兒童安全 兒童鎖 lock locked unlock child
密碼 帳號 登入 password login account passcode
分享 家人 邀請 share sharing family invite
定時 預約 timer schedule delay
電池 充電 battery charge charging recharge
吸力 吸不起來 suction
塞住 堵住 阻塞 卡住 blocked clog clogged blockage jam jammed stuck
頭髮 滾刷 hair brush roller
除垢 水垢 descale descaling limescale scale
蒸氣 奶泡 steam froth milk foam-milk
磨豆 研磨 磨 咖啡粉 grind grinder grinding grounds
省電 電費 節電 saving electricity eco bill
溫度 temperature temp
鍋子 鍋 pan pot
粥 稀飯 congee porridge
更新 韌體 update firmware
換 更換 replace change replacement
自己關 自動關 停止 停下來 turns-off shuts-off stop stops stopped stopping off
慢 很慢 slow
故障碼 錯誤碼 代碼 code error fault
停電 outage blackout power-cut
苦 bitter
酸 sour
乾燥 風乾 烘乾 沒乾 dry dryer damp wet
不給水 沒水 進水 no-water water
解凍 defrost thaw
毯子 棉被 blanket duvet
拖地 mop mopping
集塵袋 集塵 bag dust
食譜 recipe cook bake baking
泡沫 bubbles foam suds
白霧 霧 mist fog
靜音 mute quiet silent
融化 melt melting melts
太多 too-much overfull
`.trim().split('\n').map(l => l.split(' ').map(w => w.replace(/-/g, ' ')));
const STOP = new Set(('machine maker unit a an the is are my me i it its and or to of on in at for from with do does did how what why when where which who can cant cannot could will wont would should not no dont doesnt isnt isn arent didnt have has had be been get gets getting got this that there please help tell show fix fixing repair problem issue wrong something keep keeps won t s m so very still any way use using need want all out up if then make makes making really just after before').split(' '));
const CJK = /[\u3400-\u9fff]/;
const ZSTOP = /為什麼|怎麼辦|怎麼樣|怎麼|如何|什麼|可以|不能|不會|一直|我的|家裡|問題|沒有|請問|幫我|了|的|嗎|呢|啊|我|要|會|是|有|在|把|都|很/g;

function norm(s) {
  return s.normalize('NFKC').toLowerCase().replace(/臺/g, '台').replace(/air[\s-]?con(ditioner|ditioning|d)?s?\b/g, 'aircon')
    .replace(/wi[\s‑-]?fi/g, 'wifi').replace(/['’]/g, '').replace(/[，。！？、；：（）「」]/g, ' ').replace(/\s+/g, ' ').trim();
}
const words = s => s.match(/[a-z0-9]+/g) || [];
// 打錯字容忍：5 個字母以上可錯 1 個，8 個以上可錯 2 個（含前後字母對調）
function near(a, b) {
  if (a === b) return true;
  const n = Math.min(a.length, b.length), max = n >= 8 ? 2 : n >= 5 ? 1 : 0;
  if (!max || Math.abs(a.length - b.length) > max) return false;
  let pp = [], p = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], pp[j - 2] + 1);
    }
    pp = p; p = c;
  }
  return p[b.length] <= max;
}
// 一個詞有沒有出現在文字裡
function has(text, toks, term, fuzzy) {
  if (CJK.test(term)) return text.includes(term);
  if (term.includes(' ')) return (' ' + text + ' ').includes(' ' + term + ' ');
  return toks.some(t => fuzzy ? near(t, term) : t === term);
}
const grams = s => { const r = new Set(); for (const run of s.match(/[\u3400-\u9fff]+/g) || []) for (let i = 0; i < run.length - 1; i++) r.add(run.slice(i, i + 2)); return r; };

function makeSearch(data) {
  const field = s => { const t = norm(s), k = words(t); return { t, k, c: CONCEPTS.map(g => g.some(w => has(t, k, w))) }; };
  const docs = data.E.map(e => ({ e, head: field(e.q + ' ' + e.en + (e.t === 'clean' ? ' 清潔' : '')), kw: field(e.kw || ''), body: field(e.s.join(' ') + ' ' + (e.n || '') + ' ' + (e.w || '')) }));
  const devs = data.D.map(d => ({ id: d.id, al: norm(d.al + ' ' + d.zh).split(' ') }));
  const W = [6, 4, 1.2];
  const weigh = (d, f) => f(d.head) ? W[0] : f(d.kw) ? W[1] : f(d.body) ? W[2] : 0;
  const idf = f => { const n = docs.filter(d => f(d.head) || f(d.kw)).length; return Math.log(1 + docs.length / (n + 1)) / 2; };

  return function search(raw, device) {
    const q = norm(raw).replace(/(?<!清)洗(?![衣劑清淨乾])/g, '清洗'), all = words(q);
    if (!q) return [];
    const named = new Set(devs.filter(d => d.al.some(a => (a.length > 1) && has(q, all, a, true))).map(d => d.id));
    // 錯誤碼：U13、H09、C L、00、-9、冷氣的兩位數
    const code = (q.match(/\b([uh]) ?-?(\d\d)\b/) || []).slice(1).join('') || (q.match(/^-9$|-9\b|^[–-]$|\bcl\b|^d$|\b00\b|(?:^|aircon |冷氣 ?)[5-9]\d$/) || [''])[0].replace(/^\D+(?=\d\d$)/, '');
    const isDev = w => devs.some(d => d.al.some(a => near(w, a)));
    let rest = q.replace(ZSTOP, ' ');
    devs.forEach(d => d.al.forEach(a => { if (CJK.test(a) && a.length > 1) rest = rest.split(a).join(' '); }));
    const toks = all.filter(w => !STOP.has(w) && !isDev(w) && !/^\d+$/.test(w));
    const used = new Set(), cons = [];
    CONCEPTS.forEach((g, i) => {
      let hit = false;
      for (const w of g) {
        if (CJK.test(w)) { if (q.includes(w)) hit = true; }
        else if (w.includes(' ')) { if (has(q, all, w)) hit = true; }
        else toks.forEach(t => { if (t === w || near(t, w)) { hit = true; used.add(t); } });
      }
      if (hit) cons.push(i);
    });
    const g = [...grams(rest)], single = rest.replace(/[^\u3400-\u9fff]/g, '').length === 1 ? rest.trim() : '';
    const plain = toks.filter(t => !used.has(t) && t.length > 1);
    const feats = [
      ...cons.map(i => ({ f: x => x.c[i], m: 1 })),
      ...g.map(b => ({ f: x => x.t.includes(b), m: .7 })),
      ...(single ? [{ f: x => x.t.includes(single), m: .7 }] : []),
      ...plain.map(w => ({ f: x => x.k.some(k => k === w || (w.length > 3 && k.startsWith(w)) || near(k, w)), m: 1 })),
    ].map(o => ({ ...o, m: o.m * idf(o.f) }));
    const rank = bare => docs.map(d => {
      let s = 0;
      for (const o of feats) s += o.m * weigh(d, o.f);
      if (code && (d.e.code || []).some(c => new RegExp('^(?:' + c + ')$').test(code))) s += 100;
      // 只打家電名稱，或找不到符合的內容時，列出那台的常見問題
      if (bare && named.has(d.e.d)) s = d.e.t === 'fix' ? 3 : 2;
      if (named.size && !named.has(d.e.d)) s = 0;
      if (s && d.e.t === 'fix') s *= 1.1;
      if (s && d.e.hot) s *= 1.1;
      // 問 App 就先給 App 的答案；沒問 App 就不要讓 App 排前面
      if (s && d.e.m === 'app' && !cons.some(i => i === 0 || i === 1 || i === 2)) s *= .6;
      return { e: d.e, s };
    }).filter(r => r.s > 1 && (!device || r.e.d === device)).sort((a, b) => b.s - a.s);
    let out = rank(false);
    if (!out.length) out = rank(true);
    const top = out.length ? out[0].s : 0;
    return out.filter(r => r.s >= top * .35).slice(0, 12).map(r => r.e);
  };
}
if (typeof module !== 'undefined') module.exports = { makeSearch, norm };
