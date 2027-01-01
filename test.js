// 執行：node test.js   檢查資料、搜尋和行事曆檔案
const assert = require('assert'), fs = require('fs'), D = require('./data.js'), { makeSearch } = require('./search.js');
const search = makeSearch(D), ids = new Set(D.E.map(e => e.id));
assert.equal(ids.size, D.E.length, 'duplicate id');
for (const e of D.E) assert(e.q && e.en && e.p && e.s.length && D.D.some(d => d.id === e.d), e.id);
for (const t of D.T) assert(ids.has(t.e || t.id) && /^\d+[wm]$/.test(t.every), t.id);
// [輸入的字, 應該出現在前 3 名的答案]
const Q = `why is the aircon app not connecting to my aircon|ac-app-pair
why is the aricon app not conecting to my aircon|ac-app-pair
冷氣app連不上|ac-app-pair
手機連不到冷氣|ac-app-pair
aircon app offline|ac-app-offline
aircon not cold|ac-notcold
冷氣不冷|ac-notcold
冷氣沒有冷|ac-notcold
air con leaking water|ac-drip
冷氣滴水|ac-drip
冷氣很臭|ac-smell
aircon smells|ac-smell
冷氣 52|ac-code
遙控器沒反應|ac-remote
how to clean aircon filter|ac-filter
洗冷氣濾網|ac-filter
aircon wont turn on|ac-nopower
changed wifi aircon|ac-app-newwifi
share aircon with family|ac-app-share
U11|wash-u11
u13|wash-u13
U13|ih-u13
U 14|wash-u14
Ｈ０９|wash-h
洗衣機不排水|wash-u11
washing machine not draining|wash-u11
washing machine shaking|wash-shake
洗衣機一直跳很大聲|wash-shake
洗衣機沒有水|wash-u14
洗衣機不能脫水|wash-u13
washer wont spin|wash-u13
洗衣槽發霉|wash-tub
衣服有毛屑|wash-lint
detergent not going in|wash-auto
洗衣機連不上手機|wash-wifi
washer app not connecting|wash-wifi
fridge not cold|fridge-weak
冰箱不冰|fridge-weak
冰箱沒有冰塊|fridge-noice
fridge not making ice|fridge-noice
fridge beeping|fridge-alarm
冰箱一直叫|fridge-alarm
青菜結冰|fridge-freezeFood
vegetables are freezing|fridge-freezeFood
冰箱面板不能按|fridge-lock
冰淇淋融化|fridge-melt
stove wont heat|ih-dash
電磁爐不熱|ih-dash
電磁爐鎖住|ih-nopower
induction cooker turns off by itself|ih-off
IH爐 U16|ih-u16
oven smoking|oven-smoke
烤箱冒煙|oven-smoke
烤地瓜要多久|oven-recipes
microwave not working|micro-nopower
微波爐臭|micro-smell
vaccum no suction|vac-block
vacuum not charging|vac-charge
吸塵器吸不起來|vac-block
滾刷有頭髮|vac-brush
coffee machine 5 beeps|coffee-5beep
咖啡太酸|coffee-sour
coffee too bitter|coffee-noflow
espreso machine no steam|coffee-steam
咖啡機漏水|coffee-leak
descale coffee machine|coffee-descale
磨豆機不動|coffee-grind-blink
咖啡機除垢|coffee-descale`.split('\n').map(l => l.split('|'));
let bad = 0;
for (const [q, want] of Q) { const r = search(q).map(e => e.id); if (!r.slice(0, 3).includes(want)) { bad++; console.log('✗', q, '→', r.slice(0, 4).join(', '), '| want', want); } else if (process.argv[2]) console.log(q, '→', r.join(', ')); }
assert.deepEqual(search('asdfqwer zzz'), []);
if (fs.existsSync('cal')) {
  const files = fs.readdirSync('cal');
  for (const t of D.T) assert(files.some(f => f.startsWith(t.id + '-')), 'no ics ' + t.id);
  for (const f of files) {
    const s = fs.readFileSync('cal/' + f, 'utf8');
    assert(s.startsWith('BEGIN:VCALENDAR\r\n') && s.endsWith('END:VCALENDAR\r\n') && /RRULE:/.test(s), f);
    for (const l of s.split('\r\n')) assert(Buffer.byteLength(l) <= 75 && !l.includes('\n'), f + ' line too long');
  }
}
assert.equal(bad, 0, bad + ' searches failed');
console.log('ok', Q.length, 'searches,', D.E.length, 'topics');
