// 算保養日期。app.js 和 build.js 共用，兩邊的檔名才會對得起來。
const BASE = new Date(2027, 0, 2); // 第 0 個星期六
const WEEKS = 156; // shortcut: 只預先產生 3 年份的開始日期，之後會改用開始日較早、但下次提醒一樣正確的檔案；2029 年底可加大
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const everyOf = t => [parseInt(t.every), t.every.slice(-1)];
function addEvery(d, t) {
  const [n, u] = everyOf(t);
  if (u === 'w') return addDays(d, 7 * n);
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
  return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last));
}
const saturday = d => addDays(d, 6 - d.getDay()); // 當天或之後的星期六
const weekNo = d => Math.round((d - BASE) / 6048e5);
// 從 due 那天（或之後的星期六）開始提醒。d = 第一次的日期，k = 檔案編號，rule = 重複規則
function slot(due, t) {
  const [n, u] = everyOf(t);
  let d = saturday(due);
  if (u === 'm' && d.getDate() > 28) d = addDays(d, 7); // 不是每個月都有第五個星期六
  const nth = Math.ceil(d.getDate() / 7);
  let f = d;
  while (weekNo(f) >= WEEKS) f = u === 'w' ? addDays(f, -7 * n) : addDays(saturday(new Date(f.getFullYear(), f.getMonth() - n, 1)), 7 * (nth - 1));
  return { d, k: weekNo(f), rule: u === 'w' ? `FREQ=WEEKLY;INTERVAL=${n}` : `FREQ=MONTHLY;INTERVAL=${n};BYDAY=${nth}SA` };
}
if (typeof module !== 'undefined') module.exports = { BASE, WEEKS, addDays, addEvery, saturday, weekNo, slot };
