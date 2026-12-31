// UmBrage reply tests (umb-draft). Run: node --experimental-strip-types umb-tests.mjs umb-draft.ts
// Fake products, fake database, AI switched off. Each chat below is a fault that was found and fixed once.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { pathToFileURL } from 'url';

const file = process.argv[2] || 'umb-draft.ts';
const src = fs.readFileSync(file, 'utf8').replace(/^import .*createClient.*$/m, 'const createClient = globalThis.__cc;');
const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'umb-')), 'draft.mts');
fs.writeFileSync(tmp, src);

const prods = [['Jacket', 2000], ['Hoodie', 1200], ['T-Shirt', 500], ['Trouser', 1050]].map(([name, price], i) => ({ product_id: i + 1, name, price, description: '', business_id: 'b' }));
const variants = [];
for (const p of prods) for (const color of ['Black', 'Navy']) for (const size of ['M', 'L']) variants.push({ id: variants.length + 1, product_id: p.product_id, color, size, ok: true, in_stock: true, left_qty: 10, business_id: 'b' });
const tables = {};
// Trouser with number sizes, T-Shirt with a less common colour
const ODD = variants.map((v) => v.product_id === 4 ? { ...v, color: v.color === 'Navy' ? 'Maroon' : v.color, size: v.size === 'M' ? '32' : '34' } : v);
const query = (t) => { const d = tables[t] ?? []; const q = new Proxy({}, { get(_, k) {
  if (k === 'then') return (r) => r({ data: d, error: null });
  if (k === 'maybeSingle' || k === 'single') return () => Promise.resolve({ data: Array.isArray(d) ? d[0] ?? null : d, error: null });
  return () => q; } }); return q; };
globalThis.__cc = () => ({ from: query, rpc: async (n) => ({ data: n === 'umb_ai_left' ? 0 : null, error: null }) });
let handler;
globalThis.Deno = { env: { get: () => 'x' }, serve: (f) => { handler = f; } };
globalThis.fetch = async () => { throw new Error('AI is off in tests'); };
const log = console.log; console.log = () => {}; console.warn = () => {}; console.error = () => {};
await import(pathToFileURL(tmp).href);

async function chat(turns, o = {}) {
  Object.assign(tables, { umb_ai_products: prods, umb_ai_variants: o.out ? variants.map((v) => o.out.includes([prods[v.product_id - 1].name, v.color, v.size].join(' ')) ? { ...v, in_stock: false, left_qty: 0 } : v) : o.odd ? ODD : variants, umb_messages: [],
    umb_settings: { tone: '', delivery: 'ঢাকা ৳৬০, ঢাকার বাইরে ৳১২০, ১ থেকে ৩ দিন', hours: '', show_sizes: true, delivery_dhaka: 60, delivery_outside: 120 },
    umb_conversations: { business_id: 'b', last_inbound_at: new Date().toISOString() },
    umb_compromise: o.offer ? { enabled: true, free_delivery_pieces: 3, free_delivery_min_amount: 3000, bundle_scope: 'same' } : [],
    umb_product_compromise: [],
    umb_order_cards: o.items ? [{ stage: 'details', items: o.items, updated_at: new Date(Date.now() - o.card * 3600e3).toISOString() }] : o.card ? [{ stage: 'details', items: [{ product: 'Jacket', color: 'Black', size: 'M', qty: 1 }], updated_at: new Date(Date.now() - o.card * 3600e3).toISOString() }] : [] });
  const replies = []; let t = Date.now() - 60000;
  for (const [i, body] of turns.entries()) {
    if (o.newAt === i) tables.umb_order_cards = []; // the card is no longer there to read
    tables.umb_messages.unshift({ id: i, direction: 'in', body, created_at: new Date(t += 1000).toISOString(), status: 'received' });
    const res = await handler(new Request('http://x', { method: 'POST', body: JSON.stringify({ conversation_id: 'c' }), headers: { Authorization: 'Bearer x' } }));
    const j = await res.json();
    replies.push(String(j.text ?? j.error ?? ''));
    tables.umb_messages.unshift({ id: 100 + i, direction: 'out', body: j.text || 'আমাদের টিম দেখে জানাবে।', created_at: new Date(t += 1000).toISOString(), status: 'sent' });
  }
  return replies;
}

const J = 'Jacket er dam koto', B = 'Black M 1 ta nibo', TWO = 'Black M 1 ta ar Hoodie Navy L 1 ta nibo';
const both = [/Jacket — Black M/, /Hoodie — Navy L/];
// [name, messages, last reply must match, last reply must NOT match, options]
const it = (product, color, size, qty = 1) => ({ product, color, size, qty });
const THREE = [it('Jacket','Black','M'), it('Hoodie','Navy','L'), it('T-Shirt','Black','L', 2)], FOUR = [...THREE, it('Trouser','Navy','M')];
const all3 = [/Jacket — Black M/, /Hoodie — Navy L/, /T-Shirt — Black L/];
const O3 = 'Jacket Black M 1 ta ar Hoodie Navy L 1 ta ar T-Shirt Black L 2 ta nibo', X = ['T-Shirt Black L'], X2 = ['T-Shirt Black L', 'Hoodie Navy L'];
const fixed = [/Jacket — Black M/, /Hoodie — Navy L/, /T-Shirt — Navy L ২টি/];
const R3 = [['Jacket','Black','M',1], ['Hoodie','Navy','L',1], ['T-Shirt','Black','L',2]].map(([product, color, size, qty]) => ({ product, color, size, qty }));
const RC = { card: 5, items: R3, out: ['T-Shirt Black L'] }, D = 'Karim 01811112222 Savar, Dhaka', OK1 = 'ok confirm koren';
const D9 = 'Karim 01811112222 Savar, Dhaka';
const D10 = 'Karim 01811112222 Savar, Dhaka';
const CASES = [
  ['product name after the items keeps every piece', ['Jacket er dam koto', '2 ta Black M 2 ta Navy L     Jacket'], [/মোট ৪টি/], []],
  ['product name before the items keeps every piece', ['Jacket er dam koto', 'Jacket 2 ta Black M 2 ta Navy L'], [/মোট ৪টি/], []],
  ['number before colour keeps every piece', ['Jacket er dam koto', '2 ta Black M 2 ta Navy L'], [/মোট ৪টি/], []],
  ['number before colour, in Bangla', ['Jacket er dam koto', '২টা কালো এম ৩টা নেভি এল'], [/মোট ৫টি/], []],
  ['"kalke nibo" then "ok den" brings the order back', ['Jacket Black M nibo', 'kalke nibo', 'ok den'], [/Jacket — Black M/], []],
  ['"Ji" after a price asks colour and size', ['Jacket er dam koto', 'Ji'], [/কোন কালারের/], []],
  ['"eigulai den" after a price', ['Jacket er dam koto', 'Eigulai den'], [/কোন কালারের/], []],
  ['"sorry, Hoodie ... hobe" replaces the Jacket', ['Jacket Black M nibo', 'sorry, Hoodie Black M hobe'], [/Hoodie — Black M/], [/Jacket —/, /নাম পেয়েছি/]],
  ['"2 black ones" is two pieces', ['Do you have jackets?', 'I need 2 black ones in L'], [/× 2/], []],
  ['where is my parcel goes to the team', ['amar parcel kothay?'], [/টিম/], []],
  ['not received is not "which product"', ['order ta ekhono pai nai'], [/টিম/], [/কোন পণ্য/]],
  ['not sold: "Do you have shirts?" (T-Shirt is not Shirt)', ['Do you have shirts?'], [/do not have Shirt/, /T-Shirt/], []],
  ['not sold: shirt asked while talking about Jacket', [J, 'shirt ache?'], [/Shirt এখন আমাদের কাছে নেই/], []],
  ['not sold: Bangla shirt', ['শার্ট আছে?'], [/Shirt এখন আমাদের কাছে নেই/], []],
  ['not sold: shirt price is not answered with another price', [J, 'shirt er dam koto'], [/Shirt এখন আমাদের কাছে নেই/], [/২০০০/]],
  ['not sold: shoes', ['do u sell shoes'], [/do not have Shoes/], []],
  ['ti shirt means T-Shirt', ['ti shirt ase?'], [/T-Shirt/], [/নেই/]],
  ['"ei shirt" while talking about T-Shirt', ['T-shirt ase?', 'ei shirt ta nibo, Navy L'], [/T-Shirt — Navy L/], [/নেই/]],
  ['order goes on after asking for a shirt', ['Jacket Black M nibo', 'shirt o ache?', D9], [/Jacket — Black M/, /Karim/], []],
  ['agreement word, then details', ['jacket er dam koto', 'dam ektu kom hobe?', 'thik ache Black M den', 'Karim 01811112222 Savar, Dhaka'], [/Jacket — Black M/, /Karim/], [], { offer: true }],
  ['order without nibo', ['T-Shirt Navy M 1 ta', D10], [/T-Shirt — Navy M/, /Karim/], []],
  ['two colours in one message without ar', ['jacket nibo 2 ta', 'Black M 1 ta Navy L 1 ta', D10], [/Black M ১টি/, /Navy L ১টি/, /Karim/], []],
  ['delivery charge inside Dhaka', ['Jacket Black M nibo', 'Dhaka r vitore charge koto?'], [/ঢাকার ভেতরে ৬০/], []],
  ['name and address after a wrong phone number', ['Jacket Black M nibo', '0181111222', 'Karim Savar Dhaka', '01811112222'], [/নাম: Karim/, /ঠিকানা: Savar/], []],
  ['how many, after adding one more', ['Jacket Black M nibo', 'aro 1 ta', 'mot koyta holo?'], [/Black M ২টি/], []],
  ['total with free delivery shows no delivery charge', ['T-Shirt Black L 4 ta nibo', 'total?'], [/T-Shirt/], [/ডেলিভারি: ঢাকা/], { offer: true }],
  ['removed product stays out when details come', ['Jacket Black M 1 ta ar Hoodie Navy L 1 ta nibo', 'Hoodie bad den', D9], [/Jacket — Black M/, /২০৬০/], [/Hoodie/]],
  ['aro 1 ta adds one, also after details', ['Jacket Black M nibo', 'aro 1 ta', D9], [/Jacket — Black M ২টি/], []],
  ['total of two products', ['T-Shirt Black M 2 ta den', 'aro ekta Hoodie Navy L', 'total koto'], [/T-Shirt/, /Hoodie/, /২২০০/], []],
  ['agreement word before the order', ['jacket er dam koto', 'thik ache Black M den'], [/Jacket — Black M/], []],
  ['colour we do not have', ['T-shirt ase?', 'White M'], [/White কালার নেই/], []],
  ['my name is, not part of the address', ['I need 2 black jackets size L', 'my name is John, 01911112222, Banani Dhaka'], [/John/, /Banani/], [/my name is/]],
  ['new two-product order is not called an addition', ['Jacket Black M 1 ta ar Hoodie Navy L 1 ta nibo'], [/Hoodie — Navy L/], [/যোগ করে/]],
  ['address change', ['Jacket Black M nibo', D9, 'address ta change korbo', 'Mirpur 10, Dhaka'], [/নতুন ঠিকানা পেয়েছি: Mirpur 10/], []],
  ['returning order: card already updated, then details', [OK1, 'Navy L den', D], [/T-Shirt — Navy L/, /Karim/], [], { ...RC, newAt: 2 }],
  ['returning order: sold-out item is named', [OK1], [/Jacket Black M ১টি/, /T-Shirt Black L স্টকে নেই/], [], RC],
  ['returning order: replacement', [OK1, 'Navy L den'], [/T-Shirt — Navy L ২টি/, /Jacket — Black M/, /Hoodie — Navy L/], [], RC],
  ['returning order: leave it out', [OK1, 't shirt bad den'], [/বাদ দিলাম/, /Hoodie — Navy L/], [/T-Shirt —/], RC],
  ['returning order: replacement then details', [OK1, 'Navy L den', D], [/T-Shirt — Navy L/, /Karim/], [], RC],
  ['returning order: details before the replacement are kept', [OK1, D, 'Navy L den'], [/T-Shirt — Navy L/, /Karim/], [], RC],
  ['returning order: after the 2-day question', [OK1, 'ji'], [/T-Shirt Black L স্টকে নেই/], [], { ...RC, card: 48 }],
  ['returning order: only item sold out, replaced', [OK1, 'Navy L den'], [/T-Shirt/, /Navy L/], [/স্টকে নেই/], { ...RC, items: [R3[2]] }],
  ['one sold out: "bad den" says removed, not added', [O3, 'Tahole black L bad den'], [/T-Shirt Black L বাদ দিলাম/, /Jacket — Black M/, /Hoodie — Navy L/], [/যোগ করে/, /T-Shirt —/], { out: X }],
  ['free delivery is said once', [O3, 'Tahole black L bad den'], [/ডেলিভারি চার্জ ফ্রি/], [/\(ডেলিভারি ফ্রি\)/], { out: X, offer: true }],
  ['free delivery: the question after it still says free', [O3, 'Tahole black L bad den', 'delivery charge koto'], [/ফ্রি/], [], { out: X, offer: true }],
  ['one sold out: the others stay, only it is named', [O3], [/Jacket Black M ১টি/, /Hoodie Navy L ১টি/, /T-Shirt Black L স্টকে নেই/], [], { out: X }],
  ['one sold out: next colour replaces it, quantity kept', [O3, 'Navy l den'], fixed, [], { out: X }],
  ['one sold out: unnamed first product', [J, 'Black M 1 ta ar Hoodie Navy L 1 ta ar T-Shirt Black L 2 ta nibo', 'Navy L den'], fixed, [], { out: X }],
  ['one sold out: leave it out', [O3, 'T-Shirt bad den'], [/Jacket — Black M/, /Hoodie — Navy L/], [/T-Shirt —/], { out: X }],
  ['one sold out: details after the replacement', [O3, 'Navy L den', 'Karim 01811112222 Savar, Dhaka'], [...fixed, /Karim/], [], { out: X }],
  ['two sold out: both named', [O3], [/T-Shirt Black L স্টকে নেই/, /Hoodie Navy L স্টকে নেই/], [], { out: X2 }],
  ['two sold out: asks which, then both settled', [O3, 'M den', 'T-Shirt', 'Hoodie Black L den'], [/Jacket — Black M/, /Hoodie — Black L/, /T-Shirt — Black M ২টি/], [], { out: X2 }],
  ['number sizes and another colour, two products', [J, 'Jacket Black M 1 ta ar Trouser Maroon 32 1 ta nibo'], [/Jacket — Black M/, /Trouser — Maroon 32/], [], { odd: true }],
  ['number sizes, three products', [J, 'Black M 1 ta ar Hoodie Navy L 1 ta ar Trouser Black 34 2 ta nibo'], [/Jacket — Black M/, /Hoodie — Navy L/, /Trouser — Black 34/], [], { odd: true }],
  ['card: two items then details', ['ok confirm koren', 'Karim 01811112222 Savar, Dhaka'], [/Jacket — Black M/, /Hoodie — Navy L/, /Karim/], [], { card: 5, items: THREE.slice(0, 2) }],
  ['three products, first one unnamed', [J, 'Black M 1 ta ar Hoodie Navy L 1 ta ar T-Shirt Black L 2 ta nibo'], all3],
  ['three products with commas', [J, 'Jacket Black M 1 ta, Hoodie Navy L 1 ta, T-Shirt Black L 2 ta nibo'], all3],
  ['three products in Bangla', [J, 'কালো M ১টা আর হুডি নেভি L ১টা আর টি-শার্ট কালো L ২টা নিবো'], all3],
  ['card: three items come back', ['ok confirm koren'], all3, [], { card: 5, items: THREE }],
  ['card: four items come back', ['ok confirm koren'], [...all3, /Trouser — Navy M/], [], { card: 5, items: FOUR }],
  ['card: three items, yes after the question', ['order confirm korbo', 'ji'], all3, [/আগের/], { card: 48, items: THREE }],
  ['card: three items then details', ['ok confirm koren', 'Karim 01811112222 Savar, Dhaka'], [...all3, /Karim/], [], { card: 5, items: THREE }],
  ['two products, first one unnamed', [J, TWO], both],
  ['two products with a quote mark', [J, TWO + '"'], both],
  ['two products in Bangla', [J, 'কালো M ১টা আর হুডি নেভি L ১টা নিবো'], [/Jacket — Black M/, /Hoodie — Navy L/]],
  ['two products in English', [J, 'I want 1 Black M and Hoodie Navy L'], both],
  ['"leave it" does not resend the order', [J, TWO, "Leave it I'll not take it now"], [], [/Jacket —/]],
  ['declined order does not come back', [J, TWO, 'thak nebo na', J, B], [/Jacket — Black M/], [/Hoodie/, /বদলে/]],
  ['decline plus a new question', [J, B, 'Thak nebo na. Hoodie ase'], [/Hoodie/], [/Jacket/]],
  ['new product after decline', [J, B, 'Thak nebo na. Hoodie ase', 'Navy L 1 ta'], [/Hoodie — Navy L/], [/Jacket/]],
  ['offer not told twice', [J, B, 'Thak nebo na. Hoodie ase'], [/Hoodie/], [/বিশেষ অফার/], { offer: true }],
  ['product name after a pause', [J, B, 'pore janabo', 'ok confirm koren'], [/Jacket — Black M/]],
  ...['ok den', 'ji den', 'den', 'yes please', 'ঠিক আছে দেন'].map((w) => ['go-ahead after a pause: ' + w, [J, TWO, 'pore nibo', w], both]),
  ['bare ok after a pause stays a thank-you', [J, B, 'pore nibo', 'ok'], [], [/Jacket — Black M/]],
  ['"not now" is not a name', [J, B, 'not now', 'yes please confirm'], [/name/i]],
  ['name with উদ্দিন', [J, B, 'রহিম উদ্দিন'], [/নাম পেয়েছি/]],
  ['card: comes back after 5 hours', ['ok confirm koren'], [/Jacket — Black M/], [], { card: 5 }],
  ['card: no offer or delivery line again', ['ok confirm koren'], [/Jacket — Black M/], [/বিশেষ অফার/, /ডেলিভারি: /], { card: 5, offer: true }],
  ['card: details after coming back', ['ok confirm koren', 'Karim 01811112222 Savar, Dhaka'], [/Karim/, /২০৬০/], [/বিশেষ অফার/], { card: 5, offer: true }],
  ['new order still shows delivery', [J, B], [/ডেলিভারি: /], [], { offer: true }],
  ['card: asks after 2 days', ['ok confirm koren'], [/আগের অর্ডার/], [], { card: 48 }],
  ['card: yes after the question', ['order confirm korbo', 'ji'], [/Jacket — Black M/], [/আগের/], { card: 48 }],
  ['card: dropped after 8 days', ['ok confirm koren'], [], [/Jacket — Black M/], { card: 192 }],
  ['card: not used for another product', ['Hoodie nibo'], [/Hoodie/], [/Jacket/], { card: 5 }],
];

let bad = 0;
for (const [name, turns, must = [], mustNot = [], opt = {}] of CASES) {
  let last = '';
  try { last = (await chat(turns, opt)).at(-1); } catch (e) { last = 'CRASH ' + e.message; }
  const ok = last && !last.startsWith('CRASH') && must.every((r) => r.test(last)) && !mustNot.some((r) => r.test(last));
  if (!ok) bad++;
  log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok ? '' : '\n      got: ' + last.replace(/\n/g, ' / ').slice(0, 200)));
}
log('\n' + (CASES.length - bad) + ' of ' + CASES.length + ' passed');
process.exit(bad ? 1 : 0);
