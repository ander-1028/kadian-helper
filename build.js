// 產生 cal/*.ics 和 sw.js 的版本。每次改完任何檔案、上傳之前都要執行：node build.js
const fs = require('fs'), D = require('./data.js');
const dev = Object.fromEntries(D.D.map(d => [d.id, d.zh])), ent = Object.fromEntries(D.E.map(e => [e.id, e]));
const p2 = n => String(n).padStart(2, '0');
const fold = l => { const out = ['']; let n = 0; for (const c of l) { const b = Buffer.byteLength(c); if (n + b > 74) { out.push(' '); n = 1; } out[out.length - 1] += c; n += b; } return out.join('\r\n'); };
const text = s => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
// 每項的第一次都在 2027 年的星期六（BASE = 2027-01-02），k = 第幾週或第幾個月開始
function event(t, k) {
  const n = parseInt(t.every), week = t.every.endsWith('w');
  const d = week ? new Date(Date.UTC(2027, 0, 2 + 7 * k)) : new Date(Date.UTC(2027, k, 1));
  if (!week) d.setUTCDate(1 + (6 - d.getUTCDay() + 7) % 7);
  const day = `${d.getUTCFullYear()}${p2(d.getUTCMonth() + 1)}${p2(d.getUTCDate())}`, e = ent[t.e || t.id];
  return ['BEGIN:VEVENT', `UID:${t.id}@kadian-helper`, 'DTSTAMP:20270101T000000Z', `DTSTART:${day}T100000`, `DTEND:${day}T103000`,
    `RRULE:FREQ=${week ? 'WEEKLY' : 'MONTHLY'};INTERVAL=${n}${week ? '' : ';BYDAY=1SA'}`,
    'SUMMARY:' + text('🔧 ' + t.zh), 'DESCRIPTION:' + text(`${dev[e.d]}：${e.q}\n` + e.s.map((s, i) => `${i + 1}. ${s}`).join('\n')),
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + text(t.zh), 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT'];
}
const wrap = ev => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//kadian-helper//TW', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...ev, 'END:VCALENDAR', ''].map(fold).join('\r\n');
fs.rmSync('cal', { recursive: true, force: true }); fs.mkdirSync('cal');
for (const t of D.T) for (let k = 0; k < parseInt(t.every); k++) fs.writeFileSync(`cal/${t.id}-${k}.ics`, wrap(event(t, k)));
// 全部：把起始月份錯開，不要同一天全部一起提醒
fs.writeFileSync('cal/all.ics', wrap(D.T.flatMap((t, i) => event(t, i % parseInt(t.every)))));
console.log(fs.readdirSync('cal').length, 'calendar files');
const sw = fs.readFileSync('sw.js', 'utf8'), h = require('crypto').createHash('sha1');
for (const f of sw.match(/FILES = \[(.*?)\]/)[1].match(/[^', ]+/g)) h.update(fs.readFileSync(f === './' ? 'index.html' : f));
fs.writeFileSync('sw.js', sw.replace(/const V = '.*?'/, `const V = '${h.digest('hex').slice(0, 10)}'`));
