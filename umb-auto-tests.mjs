// UmBrage automatic-reply tests: umb-auto (decides and sends) together with umb-draft (writes the reply).
// Run: node --experimental-strip-types umb-auto-tests.mjs umb-auto.ts umb-draft.ts
// Fake shop, in-memory database, AI off, nothing is really sent.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { pathToFileURL } from 'url';

const autoFile = process.argv[2] || 'umb-auto.ts', draftFile = process.argv[3] || 'umb-draft.ts';
let db = {}, seq = 0, clock = 0, sentOut = [], orders = [];
const stamp = () => new Date(Date.now() - 60000 + (clock += 100)).toISOString();

function from(table) {
  const f = []; let op = 'select', body = null, lim = 0, ord = null, one = false, head = false;
  const rows = () => (db[table] ||= []);
  const run = () => {
    let all = rows();
    if (op === 'insert' || op === 'upsert') {
      const add = [].concat(body).map((r) => ({ id: 'id' + ++seq, created_at: stamp(), ...r }));
      all.push(...add); return { data: one ? add[0] : add, error: null };
    }
    let hit = all.filter((r) => f.every((t) => t(r)));
    if (op === 'update') { hit.forEach((r) => Object.assign(r, body)); return { data: one ? hit[0] ?? null : hit, error: null }; }
    if (op === 'delete') { db[table] = all.filter((r) => !hit.includes(r)); return { data: hit, error: null }; }
    if (ord) hit = [...hit].sort((a, b) => String(a[ord.k] ?? '').localeCompare(String(b[ord.k] ?? '')) * (ord.up ? 1 : -1));
    if (lim) hit = hit.slice(0, lim);
    if (head) return { data: null, count: hit.length, error: null };
    return { data: one ? hit[0] ?? null : hit, count: hit.length, error: null };
  };
  const has = (r, k) => k in r; // a filter on a column the fake row does not have is ignored
  const q = new Proxy({}, { get(_, name) {
    if (name === 'then') return (ok, no) => Promise.resolve(run()).then(ok, no);
    return (a, b) => {
      if (name === 'select') { if (b?.head) head = true; }
      else if (['insert', 'update', 'upsert', 'delete'].includes(name)) { op = name; body = a; }
      else if (name === 'eq') f.push((r) => !has(r, a) || r[a] === b);
      else if (name === 'neq') f.push((r) => !has(r, a) || r[a] !== b);
      else if (name === 'in') f.push((r) => !has(r, a) || b.includes(r[a]));
      else if (name === 'gt') f.push((r) => !has(r, a) || String(r[a]) > String(b));
      else if (name === 'gte') f.push((r) => !has(r, a) || String(r[a]) >= String(b));
      else if (name === 'lt') f.push((r) => !has(r, a) || String(r[a]) < String(b));
      else if (name === 'order') ord ||= { k: a, up: b?.ascending !== false };
      else if (name === 'limit') lim = a;
      else if (name === 'single' || name === 'maybeSingle') one = true;
      return q;
    };
  } });
  return q;
}
const rpc = async (name, args) => {
  if (name === 'umb_chat_order_draft') { orders.push(args); return { data: 'order1', error: null }; }
  return { data: name === 'umb_ai_left' ? 0 : null, error: null };
};
globalThis.__cc = () => ({ from, rpc, storage: { from: () => ({ createSignedUrl: async () => ({ data: { signedUrl: 'http://p' } }), download: async () => ({ data: null }) }) } });

let autoServe, draftServe;
const env = { SUPABASE_URL: 'http://sb', SUPABASE_SERVICE_ROLE_KEY: 'x', SUPABASE_ANON_KEY: 'x', WA_ACCESS_TOKEN: 'x', GEMINI_API_KEY: 'x' };
globalThis.Deno = { env: { get: (k) => env[k] }, serve: () => {} };
globalThis.fetch = async (url, init) => {
  if (String(url).includes('/functions/v1/umb-draft')) return draftServe(new Request(url, init));
  if (String(url).includes('/messages')) { sentOut.push(JSON.parse(init.body)); return new Response(JSON.stringify({ messages: [{ id: 'w' + ++seq }] })); }
  throw new Error('AI is off in tests');
};
const log = console.log; console.log = () => {}; console.warn = () => {}; console.error = () => {};
const load = async (file, set) => {
  const src = fs.readFileSync(file, 'utf8')
    .replace(/^import .*createClient.*$/m, 'const createClient = globalThis.__cc;')
    .replace(/^import jpeg .*$/m, 'const jpeg: any = {};');
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'umb-')), 'f.mts');
  fs.writeFileSync(tmp, src);
  globalThis.Deno.serve = set;
  await import(pathToFileURL(tmp).href);
};
await load(autoFile, (h) => { autoServe = h; });
await load(draftFile, (h) => { draftServe = h; });

function shop(o) {
  seq = 0; clock = 0; sentOut = []; orders = [];
  const prods = [['Jacket', 2000], ['Hoodie', 1200], ['Trouser', 1050]].map(([name, price], i) => ({ id: 'p' + (i + 1), product_id: 'p' + (i + 1), business_id: 'b', code: null, name, price, description: '', details_bn: '', active: true }));
  const vars = [];
  for (const p of prods) for (const color of ['Black', 'Navy']) for (const size of ['M', 'L']) vars.push({ id: 'v' + vars.length, variant_id: 'v' + vars.length, product_id: p.id, business_id: 'b', color, size, active: true, ok: true, in_stock: true, left_qty: 10 });
  db = {
    umb_products: prods, umb_ai_products: prods, umb_variants: vars, umb_ai_variants: vars, umb_stock: vars.map((v) => ({ business_id: 'b', variant_id: v.id, qty: 10 })),
    umb_settings: [{ business_id: 'b', auto_mode: true, show_stock: 'yn', show_sizes: true, delivery_dhaka: 60, delivery_outside: 120, delivery: 'ঢাকা ৳৬০, ঢাকার বাইরে ৳১২০', holding_reply: '', brain_live: ['pay', 'price', 'order', 'other', 'free'] }],
    umb_conversations: [{ id: 'c', business_id: 'b', channel: 'whatsapp', customer_id: 'k', identity_id: 'i', last_inbound_at: new Date(Date.now() - (o.age || 0) * 3600e3).toISOString() }],
    umb_identities: [{ id: 'i', external_id: o.sim ? 'sim-1' : '8801700000000', opted_out_at: o.out ? new Date().toISOString() : null }],
    umb_customers: [{ id: 'k', name: 'Test' }], umb_channel_accounts: [{ business_id: 'b', channel: 'whatsapp', active: true, account_id: 'a' }],
    umb_messages: [], umb_auto_log: [], umb_order_cards: [],
  };
}
async function say(text) {
  const id = 'm' + ++seq;
  db.umb_messages.push({ id, business_id: 'b', conversation_id: 'c', direction: 'in', body: text, status: 'received', created_at: stamp() });
  db.umb_conversations[0].last_inbound_at ||= stamp();
  const before = sentOut.length;
  const res = await autoServe(new Request('http://x', { method: 'POST', headers: { Authorization: 'Bearer x' }, body: JSON.stringify({ message_id: id }) }));
  return { id, result: await res.json(), reply: sentOut.slice(before).map((p) => p.text?.body ?? '[photo]').join('\n') };
}

const J = 'Jacket er dam koto', B = 'Black M 1 ta nibo', TWO = 'Black M 1 ta ar Hoodie Navy L 1 ta nibo', WHO = 'Karim 01811112222 House 5 Mirpur Dhaka';
// [name, options, messages, check(last, everything sent) ]
const CASES = [
  ['unfinished order is saved on the order card', {}, [J, B], () => db.umb_order_cards.length === 1 && JSON.stringify(db.umb_order_cards[0].items).includes('Jacket')],
  ['price question gets price and stock', {}, [J], (l) => /২০০০/.test(l.reply) && /স্টকে আছে/.test(l.reply)],
  ['two products in one order', {}, [J, TWO], (l) => /Jacket/.test(l.reply) && /Hoodie/.test(l.reply)],
  ['details make one draft order with both', {}, [J, TWO, WHO], (l) => orders.length === 1 && orders[0].p_items.length === 2 && orders[0].p_phone === '01811112222'],
  ['auto never says an order is confirmed', {}, [J, B, WHO, 'ok'], (l, all) => !/কনফার্ম করা হয়েছে|is confirmed/i.test(all)],
  ['"leave it" gets no order summary', {}, [J, B, "Leave it I'll not take it now"], (l) => !!l.reply && !/Jacket —/.test(l.reply) && orders.length === 0],
  ['decline plus a new question is answered', {}, [J, B, 'Thak nebo na. Hoodie ase'], (l) => /Hoodie/.test(l.reply) && !/Jacket/.test(l.reply)],
  ['go-ahead after a pause', {}, [J, B, 'pore nibo', 'ok den'], (l) => /Jacket/.test(l.reply)],
  ['same message is never answered twice', {}, [J], async (l) => { const n = sentOut.length; await autoServe(new Request('http://x', { method: 'POST', headers: { Authorization: 'Bearer x' }, body: JSON.stringify({ message_id: l.id }) })); return sentOut.length === n; }],
  ['simulated chat is never sent to', { sim: true }, [J], () => sentOut.length === 0],
  ['opted-out customer is never sent to', { out: true }, [J], () => sentOut.length === 0],
  ['auto OFF sends nothing', { off: true }, [J], () => sentOut.length === 0],
  ['unsold item is really sent', {}, ['Do you have shirts?'], (l) => /do not have Shirt/.test(l.reply)],
  ['"Eigulai den tahole" after a price asks colour and size', {}, [J, 'Eigulai den tahole'], (l) => /কোন কালারের/.test(l.reply)],
  ['where is my parcel is sent', {}, ['amar parcel kothay?'], (l) => /টিম/.test(l.reply)],
  ['unsold item, casual wording', {}, ['Do you guys have shirts!'], (l) => /do not have Shirt/.test(l.reply)],
  ['quality question with no details gets the standard line', {}, [J, 'Is the quality good?'], (l) => /superior finishing/.test(l.reply)],
  ['quality question in Banglish', {}, [J, 'quality kemon?'], (l) => /ফিনিশিং/.test(l.reply)],
  ['picture request is answered and sent', {}, [J, 'chobi den'], (l) => /ছবি পাঠাবে|টিম আপনাকে .*ছবি পাঠাবে/.test(l.reply)],
  ['no saved photo: the team is asked to send one', {}, [J, 'photo den'], (l) => /ছবি পাঠাবে|টিম আপনাকে .*ছবি পাঠাবে/.test(l.reply)],
  ['photo asked in other words', {}, [J, 'can you show me'], (l) => /ছবি পাঠাবে|show|team/i.test(l.reply)],
  ['silent after a person replied', { person: true }, [J], () => sentOut.length === 0],
];

let bad = 0;
for (const [name, o, turns, check] of CASES) {
  shop(o);
  if (o.off) db.umb_settings[0].auto_mode = false;
  if (o.person) db.umb_messages.push({ id: 'h', business_id: 'b', conversation_id: 'c', direction: 'out', status: 'sent', auto_sent: false, body: 'hello', created_at: stamp(), sent_at: new Date().toISOString() });
  let last, all = '', ok = false, why = '';
  try { for (const t of turns) { last = await say(t); all += '\n' + last.reply; } ok = await check(last, all); }
  catch (e) { why = 'CRASH ' + e.message; }
  if (!ok) bad++;
  log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok ? '' : '\n      ' + (why || 'result ' + JSON.stringify(last?.result) + ' | sent: ' + String(last?.reply).replace(/\n/g, ' / ').slice(0, 160) + ' | log: ' + (db.umb_auto_log.at(-1)?.reason ?? ''))));
}
log('\n' + (CASES.length - bad) + ' of ' + CASES.length + ' passed');
process.exit(bad ? 1 : 0);
