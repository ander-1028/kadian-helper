// 執行：node test.js   檢查資料和行事曆檔案
const assert = require('assert'), fs = require('fs'), D = require('./data.js');
const ids = new Set(D.E.map(e => e.id));
assert.equal(ids.size, D.E.length, 'duplicate id');
for (const e of D.E) assert(e.q && e.en && e.p && e.s.length && D.D.some(d => d.id === e.d), e.id);
for (const t of D.T) assert(ids.has(t.e || t.id) && /^\d+[wm]$/.test(t.every), t.id);
if (fs.existsSync('cal')) {
  const files = fs.readdirSync('cal');
  for (const t of D.T) assert(files.some(f => f.startsWith(t.id + '-')), 'no ics ' + t.id);
  for (const f of files) {
    const s = fs.readFileSync('cal/' + f, 'utf8');
    assert(s.startsWith('BEGIN:VCALENDAR\r\n') && s.endsWith('END:VCALENDAR\r\n') && /RRULE:/.test(s), f);
    for (const l of s.split('\r\n')) assert(Buffer.byteLength(l) <= 75 && !l.includes('\n'), f + ' line too long');
  }
}
// 未來 5 年每一天按「加到行事曆」：第一次提醒要在一個週期之後（最多再晚 13 天），而且檔案裡真的是那一天
const S = require('./schedule.js');
for (let i = 0; i < 1826; i++) for (const t of D.T) {
  const now = S.addDays(new Date(2027, 0, 1), i), due = S.addEvery(now, t), s = S.slot(due, t), f = fs.readFileSync(`cal/${t.id}-${s.k}.ics`, 'utf8');
  const [, y, m, d] = f.match(/DTSTART:(\d{4})(\d\d)(\d\d)T100000/), start = new Date(y, m - 1, d), late = Math.round((s.d - due) / 864e5);
  assert(late >= 0 && late <= 13 && s.d.getDay() === 6 && f.includes('RRULE:' + s.rule + '\r\n'), t.id + now);
  if (S.weekNo(s.d) < S.WEEKS) assert.equal(+start, +s.d); else assert(start < s.d);
}
const v = fs.readFileSync('sw.js', 'utf8'); require('child_process').execFileSync('node', ['build.js']);
assert.equal(v, fs.readFileSync('sw.js', 'utf8'), '先執行 node build.js 再上傳');
console.log('ok', D.E.length, 'topics');
