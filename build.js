// 產生 cal/*.ics 和 sw.js 的版本。每次改完任何檔案、上傳之前都要執行：node build.js
const fs = require('fs'), D = require('./data.js'), { BASE, WEEKS, addDays, addEvery, slot } = require('./schedule.js');
const dev = Object.fromEntries(D.D.map(d => [d.id, d.zh])), ent = Object.fromEntries(D.E.map(e => [e.id, e]));
const p2 = n => String(n).padStart(2, '0');
const fold = l => { const out = ['']; let n = 0; for (const c of l) { const b = Buffer.byteLength(c); if (n + b > 74) { out.push(' '); n = 1; } out[out.length - 1] += c; n += b; } return out.join('\r\n'); };
const text = s => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
function event(t, { d, k, rule }) {
  const day = `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}`, e = ent[t.e || t.id];
  return ['BEGIN:VEVENT', `UID:${t.id}-${k}@kadian-helper`, 'DTSTAMP:20270101T000000Z', `DTSTART:${day}T100000`, `DTEND:${day}T103000`,
    'RRULE:' + rule,
    'SUMMARY:' + text('🔧 ' + t.zh), 'DESCRIPTION:' + text(`${dev[e.d]}：${e.q}\n` + e.s.map((s, i) => `${i + 1}. ${s}`).join('\n')),
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + text(t.zh), 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT'];
}
const wrap = ev => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//kadian-helper//TW', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...ev, 'END:VCALENDAR', ''].map(fold).join('\r\n');
fs.rmSync('cal', { recursive: true, force: true }); fs.mkdirSync('cal');
for (let k = 0; k < WEEKS; k++) {
  const sat = addDays(BASE, 7 * k);
  for (const t of D.T) { const s = slot(sat, t); if (s.k === k) fs.writeFileSync(`cal/${t.id}-${k}.ics`, wrap(event(t, s))); }
  // 全部：這一週按下去，每一項都在一個週期之後才開始
  fs.writeFileSync(`cal/all-${k}.ics`, wrap(D.T.flatMap(t => event(t, slot(addEvery(sat, t), t)))));
}
console.log(fs.readdirSync('cal').length, 'calendar files');
const sw = fs.readFileSync('sw.js', 'utf8'), h = require('crypto').createHash('sha1');
for (const f of sw.match(/FILES = \[(.*?)\]/)[1].match(/[^', ]+/g)) h.update(fs.readFileSync(f === './' ? 'index.html' : f));
fs.writeFileSync('sw.js', sw.replace(/const V = '.*?'/, `const V = '${h.digest('hex').slice(0, 10)}'`));
