// 「新增家電」的雲端部分：清單、上傳、通知。密碼和金鑰都在資料庫的 settings，不在這裡。
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import webpush from 'npm:web-push@3.6.7';

const SITE = 'https://ander-1028.github.io';
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const files = db.storage.from('manuals');
const cors = { 'Access-Control-Allow-Origin': SITE, 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'POST' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const ok = <T>({ data, error }: { data: T; error: unknown }) => { if (error) throw error; return data; };
const setting = async (key: string) => (ok(await db.from('settings').select('value').eq('key', key).maybeSingle()) as { value: string } | null)?.value;
const isId = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f-]{36}$/.test(s);
// 只准送到各家瀏覽器的通知伺服器
const PUSH_HOST = /^https:\/\/([\w-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)\//;

async function vapid() {
  let v = await setting('vapid');
  if (!v) {
    // 兩個人同時第一次用也只會留下一組
    ok(await db.from('settings').upsert({ key: 'vapid', value: JSON.stringify(webpush.generateVAPIDKeys()) }, { onConflict: 'key', ignoreDuplicates: true }));
    v = await setting('vapid');
  }
  return JSON.parse(v!) as { publicKey: string; privateKey: string };
}
async function notify(title: string, body: string) {
  const { publicKey, privateKey } = await vapid();
  const subs = ok(await db.from('push_subs').select('*')) as { endpoint: string; sub: webpush.PushSubscription }[];
  await Promise.all(subs.map(async ({ endpoint, sub }) => {
    try {
      await webpush.sendNotification(sub, JSON.stringify({ title, body }), { vapidDetails: { subject: SITE, publicKey, privateKey }, TTL: 604800 });
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      console.error('push', code, (e as { body?: string }).body ?? String(e));
      if (code === 404 || code === 410) await db.from('push_subs').delete().eq('endpoint', endpoint); // 這支手機已經關掉通知
    }
  }));
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  try {
    const b = await req.json().catch(() => null);
    if (!b || typeof b !== 'object') return json({ error: 'input' }, 400);

    if (b.do === 'list') return json(ok(await db.from('requests').select('id,name').eq('status', 'new').order('created_at')));

    // 下載手冊：只給管理的人，金鑰在 settings 的 admin
    if (b.do === 'file') {
      if (typeof b.key !== 'string' || b.key !== await setting('admin') || !isId(b.id)) return json({ error: 'password' }, 403);
      return json({ url: ok(await files.createSignedUrl(b.id + '.pdf', 600))!.signedUrl });
    }

    const pw = typeof b.pw === 'string' ? ok(await db.rpc('check_password', { p: b.pw })) : 'bad';
    if (pw !== 'ok') return json({ error: pw === 'bad' ? 'password' : pw }, pw === 'wait' ? 429 : 403);

    if (b.do === 'start') {
      const name = typeof b.name === 'string' ? b.name.trim() : '';
      if (!name || [...name].length > 30) return json({ error: 'input' }, 400);
      const { id } = ok(await db.from('requests').insert({ name }).select('id').single()) as { id: string };
      return json({ id, url: ok(await files.createSignedUploadUrl(id + '.pdf'))!.signedUrl });
    }
    if (b.do === 'finish' && isId(b.id)) {
      if (!ok(await files.list('', { search: b.id }))!.length) return json({ error: 'file' }, 400);
      const row = ok(await db.from('requests').update({ status: 'new' }).eq('id', b.id).eq('status', 'uploading').select('name').maybeSingle()) as { name: string } | null;
      if (row) await notify('有人要新增家電', row.name).catch((e) => console.error(e)); // 通知失敗不影響上傳
      return json({ ok: true });
    }
    if (b.do === 'setpw') {
      // bcrypt 只看前 72 個位元組
      if (typeof b.next !== 'string' || b.next.length < 6 || new TextEncoder().encode(b.next).length > 72) return json({ error: 'input' }, 400);
      const { error } = await db.rpc('set_password', { p: b.next });
      if (error) throw error;
      return json({ ok: true });
    }
    if (b.do === 'key') return json({ key: (await vapid()).publicKey });
    if (b.do === 'subscribe') {
      const s = b.sub;
      if (typeof s?.endpoint !== 'string' || s.endpoint.length > 1000 || !PUSH_HOST.test(s.endpoint) || typeof s.keys?.p256dh !== 'string' || typeof s.keys?.auth !== 'string') return json({ error: 'input' }, 400);
      ok(await db.from('push_subs').upsert({ endpoint: s.endpoint, sub: { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } } }));
      return json({ ok: true });
    }
    return json({ error: 'input' }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: 'server' }, 500);
  }
});
