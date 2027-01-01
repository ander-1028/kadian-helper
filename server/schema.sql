-- 「新增家電」的雲端部分（Supabase）。所有表格只有 index.ts 能讀寫，網頁本身不能直接碰。
create table requests (id uuid primary key default gen_random_uuid(), name text not null check (char_length(name) between 1 and 30),
  status text not null default 'uploading' check (status in ('uploading', 'new', 'done')), created_at timestamptz not null default now());
create table push_subs (endpoint text primary key, sub jsonb not null);
create table settings (key text primary key, value text not null);
create table fails (at timestamptz not null default now());
alter table requests enable row level security;
alter table push_subs enable row level security;
alter table settings enable row level security;
alter table fails enable row level security;
revoke all on requests, push_subs, settings, fails from anon, authenticated;
grant select, insert, update, delete on requests, push_subs, settings, fails to service_role;
create extension if not exists pgcrypto with schema extensions;
-- shortcut: 全家共用「一小時錯 20 次就鎖住」，有人故意亂試時家人也要等；真的發生再改成看來源分開算
create function check_password(p text) returns text language plpgsql set search_path = public, extensions as $$
declare h text;
begin
  perform pg_advisory_xact_lock(1);
  delete from fails where at < now() - interval '1 hour';
  if (select count(*) from fails) >= 20 then return 'wait'; end if;
  select value into h from settings where key = 'password';
  if h is null then return 'unset'; end if;
  if crypt(p, h) = h then return 'ok'; end if;
  insert into fails default values;
  return 'bad';
end $$;
create function set_password(p text) returns void language sql set search_path = public, extensions as $$
  insert into settings values ('password', crypt(p, gen_salt('bf'))) on conflict (key) do update set value = excluded.value;
$$;
revoke all on function check_password(text), set_password(text) from public, anon, authenticated;
grant execute on function check_password(text), set_password(text) to service_role;
insert into settings values ('admin', encode(extensions.gen_random_bytes(32), 'hex'));
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('manuals', 'manuals', false, 52428800, '{application/pdf}');
-- 最後執行 select set_password('暫時密碼'); 再到 App 的「新增家電」頁改掉。真的密碼不要寫進這個檔案。
