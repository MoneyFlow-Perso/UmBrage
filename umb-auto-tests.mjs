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
const env = { SUPABASE_URL: 'http://sb', SUPABASE_SERVICE_ROLE_KEY: 'x', SUPABASE_ANON_KEY: 'x', WA_ACCESS_TOKEN: 'x', GEMINI_API_KEY: 'x', UMB_PHOTO_USE: '1' };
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
    .replace(/^import jpeg .*$/m, 'const jpeg: any = {};').replace('setTimeout(r, 5000)', 'setTimeout(r, 0)'); // no waiting in tests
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
  const payInfo = o.pay ? [{ business_id: 'b', cod_enabled: true, bkash_number: '01700000001', bkash_kind: 'personal' }] : [];
  if (o.codes) { prods[0].code = '#23B60'; prods[1].code = 'D01-HOD'; }
  const vars = [];
  for (const p of prods) for (const color of ['Black', 'Navy']) for (const size of ['M', 'L']) vars.push({ id: 'v' + vars.length, variant_id: 'v' + vars.length, product_id: p.id, business_id: 'b', color, size, active: true, ok: true, in_stock: true, left_qty: 10 });
  if (o.one) { // Jacket comes in Black only, M L XL
    for (let i = vars.length - 1; i >= 0; i--) if (vars[i].product_id === 'p1') vars.splice(i, 1);
    for (const size of ['M', 'L', 'XL']) vars.push({ id: 'vj' + size, variant_id: 'vj' + size, product_id: 'p1', business_id: 'b', color: 'Black', size, active: true, ok: true, in_stock: true, left_qty: 10 });
    if (o.sold) for (const size of ['M', 'L']) vars.push({ id: 'vn' + size, variant_id: 'vn' + size, product_id: 'p1', business_id: 'b', color: 'Navy', size, active: true, ok: true, in_stock: false, left_qty: 0 });
  }
  db = {
    umb_payment_info: payInfo,
    umb_products: prods, umb_ai_products: prods, umb_variants: vars, umb_ai_variants: vars, umb_stock: vars.map((v) => ({ business_id: 'b', variant_id: v.id, qty: v.left_qty })),
    umb_settings: [{ business_id: 'b', auto_mode: true, show_stock: 'yn', show_sizes: true, delivery_dhaka: 60, delivery_outside: 120, delivery: 'ঢাকা ৳৬০, ঢাকার বাইরে ৳১২০', holding_reply: '', brain_live: ['pay', 'price', 'order', 'other', 'free'] }],
    umb_conversations: [{ id: 'c', business_id: 'b', channel: 'whatsapp', customer_id: 'k', identity_id: 'i', last_inbound_at: new Date(Date.now() - (o.age || 0) * 3600e3).toISOString() }],
    umb_identities: [{ id: 'i', external_id: o.sim ? 'sim-1' : '8801700000000', opted_out_at: o.out ? new Date().toISOString() : null }],
    umb_customers: [{ id: 'k', name: 'Test' }], umb_channel_accounts: [{ business_id: 'b', channel: 'whatsapp', active: true, account_id: 'a' }],
    umb_messages: [], umb_auto_log: [], umb_order_cards: [], umb_source_map: [{ business_id: 'b', source_id: 's1', product_id: 'p2' }],
    umb_product_photos: o.photos ? prods.flatMap((p) => ['Black', 'Navy'].map((color) => ({ business_id: 'b', product_id: p.id, color, path: p.id + '/' + color + '.jpg', created_at: stamp() }))) : [],
  };
}
async function say(text, swipe, extra) {
  const id = 'm' + ++seq;
  db.umb_messages.push({ id, business_id: 'b', conversation_id: 'c', direction: 'in', body: text, status: 'received', external_id: 'in-' + id, created_at: stamp() });
  db.umb_conversations[0].last_inbound_at ||= stamp();
  const before = sentOut.length;
  const res = await autoServe(new Request('http://x', { method: 'POST', headers: { Authorization: 'Bearer x' }, body: JSON.stringify({ message_id: id, ...(swipe ? { reply_to_wamid: swipe() } : {}), ...extra }) }));
  return { id, result: await res.json(), reply: sentOut.slice(before).map((p) => p.text?.body ?? '[photo]').join('\n') };
}

// swipe reply: the customer swipes on one of our photos (product id, colour) or on our last text
const onPhoto = (pid, color) => () => db.umb_messages.find((m) => m.media_path === pid + '/' + color + '.jpg').external_id;
const onText = () => db.umb_messages.filter((m) => m.direction === 'out' && m.external_id && !m.media_path).at(-1).external_id;
const PICS = { photos: true };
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
  ['mistyped photo request chibi', PICS, ['Jacket er aro chibi Ase !'], (l) => { console.log('OUT', JSON.stringify(l)); return !/অর্ডার করতে পারবেন/.test(l.reply||''); }],
  ['mistyped photo request choby', PICS, ['Jacket er aro choby Ase !'], (l) => { console.log('OUT', JSON.stringify(l)); return !/অর্ডার করতে পারবেন/.test(l.reply||''); }],
  ['mistyped photo request chovi', PICS, ['Jacket er aro chovi Ase !'], (l) => { console.log('OUT', JSON.stringify(l)); return !/অর্ডার করতে পারবেন/.test(l.reply||''); }],
  ['typed code with colour', { codes: true }, ['23B60-NV ase?'], (l) => /Navy/.test(l.reply) && /Jacket|সাইজ/.test(l.reply)],
  ['typed code then size makes an order', { codes: true }, ['#23B60 NV', 'M 1 ta nibo', WHO], (l) => orders.length === 1 && orders[0].p_items[0].color === 'Navy' && orders[0].p_items[0].product_id === 'p1'],
  ['typed code in one line', { codes: true }, ['23b60-bk L 1 ta nibo', WHO], (l) => orders.length === 1 && orders[0].p_items[0].color === 'Black' && orders[0].p_items[0].size === 'L'],
  ['short code', { codes: true }, ['HOD-BK dam koto?'], (l) => /১২০০|1200/.test(l.reply)],
  ['misspelled product and price', {}, ['hudi er pprice koto?'], (l) => /১২০০|1200/.test(l.reply)],
  ['misspelled order', {}, ['Jakat Black M 1 ta laagbe', WHO], (l) => orders.length === 1 && orders[0].p_items[0].product_id === 'p1'],
  ['a name is not respelled', {}, ['Jacket Black M 1 ta nibo', 'নাম: Nobi Hoque\nফোন: 01712345678\nঠিকানা: Mirpur 10, Dhaka'], (l) => orders.length === 1 && orders[0].p_name === 'Nobi Hoque'],
  ['I will take it after a question', {}, ['how much is the trouser', 'delivery time?', 'ok I will take black M', WHO], (l) => orders.length === 1 && orders[0].p_items[0].product_id === 'p3'],
  ['colour size 1ta after a discount question', {}, ['jacket koto', 'discount ache?', 'Black M 1ta', WHO], (l) => orders.length === 1 && orders[0].p_items[0].product_id === 'p1'],
  ['hoddie navi L is an order', {}, ['hoddie navi L 1 ta', WHO], (l) => orders.length === 1 && orders[0].p_items[0].product_id === 'p2'],
  ['cash on delivery is answered', { pay: true }, ['Jacket lagbe', 'cash on delivery ache?'], (l) => /ক্যাশ অন ডেলিভারি/.test(l.reply)],
  ['how to pay is not taken as a name', { pay: true }, ['hoodie Navy L 1 ta', 'payment kivabe korbo'], (l) => !/নাম পেয়েছি/.test(l.reply) && /বিকাশ|ক্যাশ/.test(l.reply)],
  ['confirm korsen is answered', {}, ['hoodie Black M 1 ta', WHO, 'confirm korsen?'], (l) => /কনফার্ম হলে/.test(l.reply)],
  ['a new address is acknowledged', {}, ['hoodie Black M 1 ta', WHO, 'address change korbo', 'House 9 Banani Dhaka'], (l) => /নতুন ঠিকানা পেয়েছি/.test(l.reply)],
  ['ok den after pore janabo', {}, ['hoodie lagbe', 'pore janabo', 'ok den'], (l) => /কোন কালারের/.test(l.reply)],
  ['swipe "Eita nebo" on a Navy Jacket photo', PICS, ['Jacket chobi den', ['Eita nebo', onPhoto('p1', 'Navy')]], (l) => /Jacket|সাইজ/.test(l.reply) && /Navy/.test(l.reply)],
  ['swipe on a photo with a size gives that product and colour', PICS, ['Jacket chobi den', ['eta M 1 ta den', onPhoto('p1', 'Navy')]], (l) => /Jacket/.test(l.reply) && /Navy M/.test(l.reply) && !/Black M/.test(l.reply)],
  ['swipe in Bangla', PICS, ['Jacket chobi den', ['এইটা M ১টা দিন', onPhoto('p1', 'Black')]], (l) => /Jacket/.test(l.reply) && /Black M/.test(l.reply)],
  ['swipe beats the product talked about last', PICS, ['Hoodie chobi den', J, ['eta L 1 ta nibo', onPhoto('p2', 'Black')]], (l) => /Hoodie/.test(l.reply) && /Black L/.test(l.reply) && !/Jacket —/.test(l.reply)],
  ['swipe price question', PICS, ['Hoodie chobi den', J, ['eta koto?', onPhoto('p2', 'Black')]], (l) => /১২০০|1200/.test(l.reply)],
  ['the customer\'s own colour wins over the photo', PICS, ['Jacket chobi den', ['eta Black M 1 ta den', onPhoto('p1', 'Navy')]], (l) => /Black M/.test(l.reply) && !/Navy M/.test(l.reply)],
  ['size in the next message keeps the swiped product and colour', PICS, ['Jacket chobi den', ['Eita nebo', onPhoto('p1', 'Navy')], 'M 1 ta'], (l) => /Jacket/.test(l.reply) && /Navy M/.test(l.reply)],
  ['swipe on our price reply', {}, ['Hoodie er dam koto', J, ['eta Navy M 1 ta nibo', () => db.umb_messages.find((m) => m.direction === 'out' && /Hoodie/.test(m.body)).external_id]], (l) => /Hoodie/.test(l.reply) && /Navy M/.test(l.reply)],
  ['swipe with name and phone is left as written', PICS, ['Jacket chobi den', ['Black M 1 ta nibo', onPhoto('p1', 'Black')], [WHO, onPhoto('p1', 'Black')]], () => orders.length === 1 && orders[0].p_items.length === 1 && !/Jacket|Black/.test(orders[0].p_address + orders[0].p_name)],
  ['swipe on a message we do not know changes nothing', {}, [J, ['Black M 1 ta nibo', () => 'nope']], (l) => /Jacket/.test(l.reply)],
  ['"eta koto?" asks the price, not the delivery time', {}, [J, 'eta koto?'], (l) => /২০০০/.test(l.reply) && !/সময়/.test(l.reply)],
  ['"what is the ETA" is still the delivery time', {}, [J, 'what is the ETA of delivery?'], (l) => /time|টিম|team|দিন/i.test(l.reply) && !/২০০০|2000/.test(l.reply)],
  ['a re-sent photo with words names its product at once', {}, [J, ['[image] eta M 1 ta den', null, { media_id: 'x1', referral: { source_id: 's1' } }], 'Black'], (l) => /Hoodie/.test(l.reply) && /Black M/.test(l.reply) && !/Jacket —/.test(l.reply)],
  ['L hobe? is answered, then Black makes the order', {}, [J, 'L hobe?', 'Black'], (l, all) => /সাইজ L আছে/.test(all) && /আপনার অর্ডার|your order/.test(l.reply)],
  ['l hobe? is answered, then Black makes the order', {}, [J, 'l hobe?', 'Black'], (l, all) => /সাইজ L আছে/.test(all) && /আপনার অর্ডার|your order/.test(l.reply)],
  ['Navy hobe? is answered, then M makes the order', {}, [J, 'Navy hobe?', 'M'], (l, all) => /Navy Jacket আছে/.test(all) && /আপনার অর্ডার|your order/.test(l.reply)],
  ['কালো হবে? is answered, then M makes the order', {}, [J, 'কালো হবে?', 'M'], (l, all) => /Black Jacket আছে/.test(all) && /আপনার অর্ডার|your order/.test(l.reply)],
  ['এল সাইজ হবে? is answered, then Black makes the order', {}, [J, 'এল সাইজ হবে?', 'Black'], (l, all) => /সাইজ L আছে/.test(all) && /আপনার অর্ডার|your order/.test(l.reply)],
  ['do you have L? is answered, then Black makes the order', {}, [J, 'do you have L?', 'Black'], (l, all) => /size L is available/.test(all) && /আপনার অর্ডার|your order/.test(l.reply)],
  ['Black M hobe? is answered, then 1 ta makes the order', {}, [J, 'Black M hobe?', '1 ta'], (l, all) => /সাইজ M আছে/.test(all) && /আপনার অর্ডার|your order/.test(l.reply)],
  ['Navy L ache? is answered, then 2 ta nibo makes the order', {}, [J, 'Navy L ache?', '2 ta nibo'], (l, all) => /সাইজ L আছে/.test(all) && /আপনার অর্ডার|your order/.test(l.reply)],
  ['"L hobe" without ? stays an order answer', {}, [J, 'L hobe'], (l) => /নোট করলাম/.test(l.reply)],
  ['"delivery hobe?" is still delivery', {}, [J, 'delivery hobe?'], (l) => /ডেলিভারি/.test(l.reply) && !/আছে\./.test(l.reply)],
  ...[['only Navy L', 1], ['both', 2], ['দুটোই', 2], ['duita', 2], ['duitai', 2], ['Navy ta den', 1]].map(([ans, n]) => ['another colour swiped asks first; "' + ans + '" gives ' + n + ' line(s)', PICS, [J, 'Black L', 'Jacket chobi den', ['Eita nebo', onPhoto('p1', 'Navy')], ans, WHO], () => orders.length === 1 && orders[0].p_items.length === n && orders[0].p_items.some((i) => i.color === 'Navy')]),
  ['the same colour swiped again is not counted twice', PICS, [J, 'Black M 1 ta nibo', 'Jacket chobi den', ['Eita nebo', onPhoto('p1', 'Black')], WHO], () => orders.length === 1 && orders[0].p_items.length === 1 && orders[0].p_items[0].qty === 1],
  ['photo reply keeps the approved layout', {}, [['[image] ei ta nite chai', null, { media_id: 'x1', referral: { source_id: 's1' } }]], (l) => { return /চান\?\n\nস্টকে আছে:\n/.test(l.reply); }],
  ['photo without words keeps the approved layout', {}, [['[image]', null, { media_id: 'x1', referral: { source_id: 's1' } }]], (l) => { return /চান\?\n\nস্টকে আছে:\n/.test(l.reply); }],
  ['catalogue question keeps the approved layout', {}, ['Hoodie lagbe'], (l) => { return /চান\?\n\nস্টকে আছে:\n/.test(l.reply); }],
  ['a photo with no words that matches a product is answered as availability', {}, [['[image]', null, { media_id: 'x1', referral: { source_id: 's1' } }]], (l) => /Hoodie/.test(l.reply) && /স্টকে আছে/.test(l.reply)],
  ['after that photo, colour and size make the order', {}, [['[image]', null, { media_id: 'x1', referral: { source_id: 's1' } }], 'Black M 1 ta', WHO], () => orders.length === 1 && orders[0].p_items[0].product_name === 'Hoodie'],
  ['sold-out second colour: "L hobe" does not ask which colour', { one: true, sold: true }, [J, 'L Hobe !'], (l) => /Black L/.test(l.reply) && !/কোন কালার/.test(l.reply)],
  ...['Thak eitai den', 'Ji koren', 'Ekto agei apnake bolesi to !!', 'ok confirm koren'].map((t) => ['"' + t + '" after a side question asks only for the details', { one: true, sold: true }, [J, 'L Hobe', 'Kono offer ba discount Ase !', t], (l) => /Black L/.test(l.reply) && /ফোন/.test(l.reply) && !/কোন কালার/.test(l.reply)]),
  ['details after that go-ahead make the order', { one: true, sold: true }, [J, 'L Hobe', 'Kono offer ba discount Ase !', 'Thak eitai den', 'Ji koren', WHO], () => orders.length === 1 && orders[0].p_items.length === 1 && orders[0].p_items[0].qty === 1 && orders[0].p_items[0].size === 'L'],
  ['silent after a person replied', { person: true }, [J], () => sentOut.length === 0],
];

let bad = 0;
for (const [name, o, turns, check] of CASES) {
  shop(o);
  if (o.off) db.umb_settings[0].auto_mode = false;
  if (o.person) db.umb_messages.push({ id: 'h', business_id: 'b', conversation_id: 'c', direction: 'out', status: 'sent', auto_sent: false, body: 'hello', created_at: stamp(), sent_at: new Date().toISOString() });
  let last, all = '', ok = false, why = '';
  try { for (const t of turns) { last = await say(...[].concat(t)); all += '\n' + last.reply; } ok = await check(last, all); }
  catch (e) { why = 'CRASH ' + e.message; }
  if (!ok) bad++;
  log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok ? '' : '\n      ' + (why || 'result ' + JSON.stringify(last?.result) + ' | sent: ' + String(last?.reply).replace(/\n/g, ' / ').slice(0, 160) + ' | log: ' + (db.umb_auto_log.at(-1)?.reason ?? ''))));
}
log('\n' + (CASES.length - bad) + ' of ' + CASES.length + ' passed');
process.exit(bad ? 1 : 0);
