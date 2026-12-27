// UmBrage saved chat tests. Runs before every deploy; if any saved reply changes, the deploy stops.
// Shop data here is made up. Run: node --experimental-strip-types umb-test.mjs
import fs from 'fs';
const src = fs.readFileSync('umb-draft.ts', 'utf8');
const code = src.replace(/^import \{ createClient \} from .*$/m, 'const createClient:any=()=>(globalThis as any).mkdb();');
if (code === src) throw new Error('import line of umb-draft.ts not found');
fs.writeFileSync('.umb-test-tmp.ts', code);
let chat = [], offer = false, green = false, full = false, handler, n = 0;
const shop = () => {
  const v = [];
  for (const c of green ? ['Black', 'Grey', 'Navy', 'Green'] : ['Black', 'Grey', 'Navy']) for (const z of ['S', 'M', 'L', 'XL'])
    v.push({ business_id: 'b', product_id: 1, variant_id: c + z, color: c, size: z, in_stock: true, left_qty: c === 'Black' && z === 'L' ? 15 : c === 'Grey' && z === 'M' ? 5 : 100 });
  return { umb_ai_products: [{ business_id: 'b', product_id: 1, name: 'Trouser', price: 1050, in_stock: true }], umb_ai_variants: v,
    umb_settings: { exchange_on: full, show_sizes: true, show_stock: false, delivery_dhaka: 60, delivery_outside: 120, delivery: full ? 'Dhaka 60, outside Dhaka 120, 2 to 4 days' : '' },
    umb_payment_info: full ? { cod_enabled: true, bkash_number: '01XXXXXXXXX', bkash_kind: 'personal', advance_required: false } : null,
    umb_compromise: offer ? { enabled: true, product_scope: 'all', bundle_scope: 'same', free_delivery_pieces: 2, bundle_pieces: 2, bundle_discount: 300 } : null,
    umb_product_compromise: [], umb_messages: [...chat].reverse(), umb_conversations: { business_id: 'b', last_inbound_at: new Date().toISOString() } };
};
globalThis.mkdb = () => ({ rpc: async () => ({ data: 100, error: null }), from(table) {
  let single = false;
  const q = new Proxy({}, { get(_, k) {
    if (k === 'then') { let d = shop()[table] ?? []; if (single && Array.isArray(d)) d = d[0] ?? null; return (done) => done({ data: d, error: null, count: 0 }); }
    return () => { if (k === 'single' || k === 'maybeSingle') single = true; return q; };
  } });
  return q;
} });
globalThis.Deno = { env: { get: (k) => (k === 'SUPABASE_URL' ? 'http://x' : 'k') }, serve: (f) => (handler = f) };
globalThis.fetch = async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"text":"AI","intent":"general"}' }] } }] }));
const print = console.log;
console.log = console.warn = console.error = () => {};
await import('./.umb-test-tmp.ts');
const add = (direction, body) => chat.push({ id: chat.length, direction, body, created_at: new Date(Date.now() + n++).toISOString() });
const turn = async (text) => {
  add('in', text);
  const res = await handler(new Request('http://x', { method: 'POST', headers: { Authorization: 'Bearer k' }, body: JSON.stringify({ conversation_id: 'c' }) }));
  const j = await res.json();
  add('out', j.text ?? '');
  if (j.text && !j.result) return 'NOT SENDABLE (no result): ' + j.text;
  return j.text ?? 'ERROR: ' + (j.error ?? 'empty');
};
const CASES = [
 {
  "name": "available: ase",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers ase"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL"
  ]
 },
 {
  "name": "available: hobe",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL"
  ]
 },
 {
  "name": "available, no offer",
  "offer": false,
  "green": false,
  "full": false,
  "say": [
   "Trousers ase"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL"
  ]
 },
 {
  "name": "stock limit then baki Navy",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "Black L 25 pcs",
   "Baki gula nvy L diye den"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "দুঃখিত, Trouser Black L সর্বোচ্চ ১৫টি দিতে পারবো। ১৫টি নেবেন, নাকি বাকিগুলো অন্য কালার বা সাইজে নিতে চান?",
   "জি, আপনার অর্ডার: Trouser — Black L ১৫টি, Navy L ১০টি — মোট ২৫টি। পণ্যের মোট দাম ২৬২৫০ টাকা। আপনার অর্ডারে আমাদের অফার প্রযোজ্য: ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। সব মিলিয়ে ২৫৯৫০ টাকা (ডেলিভারি ফ্রি)। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।"
  ]
 },
 {
  "name": "typo Gre read as Grey",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "Black L 25 pcs",
   "Baki gula Gre L den"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "দুঃখিত, Trouser Black L সর্বোচ্চ ১৫টি দিতে পারবো। ১৫টি নেবেন, নাকি বাকিগুলো অন্য কালার বা সাইজে নিতে চান?",
   "জি, আপনার অর্ডার: Trouser — Black L ১৫টি, Grey L ১০টি — মোট ২৫টি। পণ্যের মোট দাম ২৬২৫০ টাকা। আপনার অর্ডারে আমাদের অফার প্রযোজ্য: ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। সব মিলিয়ে ২৫৯৫০ টাকা (ডেলিভারি ফ্রি)। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।"
  ]
 },
 {
  "name": "typo Gre with Green asks",
  "offer": true,
  "green": true,
  "full": false,
  "say": [
   "Trousers hobe",
   "Black L 25 pcs",
   "Baki gula Gre L den",
   "Grey"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGreen - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "দুঃখিত, Trouser Black L সর্বোচ্চ ১৫টি দিতে পারবো। ১৫টি নেবেন, নাকি বাকিগুলো অন্য কালার বা সাইজে নিতে চান?",
   "আপনি কি Grey নাকি Green বোঝাচ্ছেন?",
   "জি, আপনার অর্ডার: Trouser — Black L ১৫টি, Grey L ১০টি — মোট ২৫টি। পণ্যের মোট দাম ২৬২৫০ টাকা। আপনার অর্ডারে আমাদের অফার প্রযোজ্য: ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। সব মিলিয়ে ২৫৯৫০ টাকা (ডেলিভারি ফ্রি)। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।"
  ]
 },
 {
  "name": "medium means M",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "Black L 25 pcs",
   "baki gula Navy medium den"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "দুঃখিত, Trouser Black L সর্বোচ্চ ১৫টি দিতে পারবো। ১৫টি নেবেন, নাকি বাকিগুলো অন্য কালার বা সাইজে নিতে চান?",
   "জি, আপনার অর্ডার: Trouser — Black L ১৫টি, Navy M ১০টি — মোট ২৫টি। পণ্যের মোট দাম ২৬২৫০ টাকা। আপনার অর্ডারে আমাদের অফার প্রযোজ্য: ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। সব মিলিয়ে ২৫৯৫০ টাকা (ডেলিভারি ফ্রি)। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।"
  ]
 },
 {
  "name": "baki lagbe na",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "Black L 25 pcs",
   "baki lagbe na"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "দুঃখিত, Trouser Black L সর্বোচ্চ ১৫টি দিতে পারবো। ১৫টি নেবেন, নাকি বাকিগুলো অন্য কালার বা সাইজে নিতে চান?",
   "জি, আপনার অর্ডার: Trouser — Black L ১৫টি। পণ্যের মোট দাম ১৫৭৫০ টাকা। আপনার অর্ডারে আমাদের অফার প্রযোজ্য: ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। সব মিলিয়ে ১৫৪৫০ টাকা (ডেলিভারি ফ্রি)। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।"
  ]
 },
 {
  "name": "discount already applied",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "Grey L 3 ta",
   "Discount Nei!"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Grey L ৩টি। সব মিলিয়ে ২৮৫০ টাকা (ডেলিভারি ফ্রি)। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।",
   "জি, আছে। আপনার অর্ডারে ৩০০ টাকা ছাড় ও ডেলিভারি ফ্রি ধরা হয়েছে। সব মিলিয়ে ২৮৫০ টাকা। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।"
  ]
 },
 {
  "name": "discount, one piece, add one",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "Grey L 1 ta",
   "discount ache?",
   "Ji",
   "Navy L"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Grey L ১টি। পণ্যের মোট দাম ১০৫০ টাকা। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।",
   "এই অর্ডারে এখনো ছাড় যোগ হয়নি। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। আরেকটি যোগ করবো?",
   "কোন কালারের কোন সাইজটি যোগ করবো?",
   "জি, Navy L যোগ করে দিলাম। আপনার অর্ডার: Trouser — Grey L ১টি, Navy L ১টি — মোট ২টি। সব মিলিয়ে ১৮০০ টাকা (ডেলিভারি ফ্রি)। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।"
  ]
 },
 {
  "name": "discount, one piece, no",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "Grey L 1 ta",
   "kono offer ase?",
   "na"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Grey L ১টি। পণ্যের মোট দাম ১০৫০ টাকা। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।",
   "এই অর্ডারে এখনো ছাড় যোগ হয়নি। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। আরেকটি যোগ করবো?",
   "ঠিক আছে। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।"
  ]
 },
 {
  "name": "no offer: Discount Nei!",
  "offer": false,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "Discount Nei!"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "দুঃখিত, এই মুহূর্তে কোনো ডিসকাউন্ট অফার নেই। Trouser-এর দাম ১০৫০ টাকা।"
  ]
 },
 {
  "name": "offer: Discount Nei!",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "Discount Nei!"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?"
  ]
 },
 {
  "name": "no offer: discout hobe na",
  "offer": false,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "discout hobe na"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "দুঃখিত, এই মুহূর্তে কোনো ডিসকাউন্ট অফার নেই। Trouser-এর দাম ১০৫০ টাকা।"
  ]
 },
 {
  "name": "offer: discout hobe na",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "discout hobe na"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?"
  ]
 },
 {
  "name": "no offer: diskount den",
  "offer": false,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "diskount den"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "দুঃখিত, এই মুহূর্তে কোনো ডিসকাউন্ট অফার নেই। Trouser-এর দাম ১০৫০ টাকা।"
  ]
 },
 {
  "name": "offer: diskount den",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "diskount den"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?"
  ]
 },
 {
  "name": "no offer: ছাড় আছে?",
  "offer": false,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "ছাড় আছে?"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "দুঃখিত, এই মুহূর্তে কোনো ডিসকাউন্ট অফার নেই। Trouser-এর দাম ১০৫০ টাকা।"
  ]
 },
 {
  "name": "offer: ছাড় আছে?",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "ছাড় আছে?"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?"
  ]
 },
 {
  "name": "no offer: অফার কি?",
  "offer": false,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "অফার কি?"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "দুঃখিত, এই মুহূর্তে কোনো ডিসকাউন্ট অফার নেই। Trouser-এর দাম ১০৫০ টাকা।"
  ]
 },
 {
  "name": "offer: অফার কি?",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "অফার কি?"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?"
  ]
 },
 {
  "name": "no offer: chhar nai?",
  "offer": false,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "chhar nai?"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "দুঃখিত, এই মুহূর্তে কোনো ডিসকাউন্ট অফার নেই। Trouser-এর দাম ১০৫০ টাকা।"
  ]
 },
 {
  "name": "offer: chhar nai?",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "chhar nai?"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?"
  ]
 },
 {
  "name": "Black L 2 is two pieces",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "Black L 2"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Black L ২টি। সব মিলিয়ে ১৮০০ টাকা (ডেলিভারি ফ্রি)। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।"
  ]
 },
 {
  "name": "two new items then change",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "Black L 2",
   "Black M o Navy L nibo",
   "bodole"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Black L ২টি। সব মিলিয়ে ১৮০০ টাকা (ডেলিভারি ফ্রি)। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।",
   "আগের অর্ডার বদলে Black M, Navy L নেবেন, নাকি সাথে যোগ করবো? \"বদলে\" অথবা \"যোগ\" লিখুন।",
   "জি, আপনার অর্ডার: Trouser — Black M ১টি, Navy L ১টি — মোট ২টি। পণ্যের মোট দাম ২১০০ টাকা। আপনার অর্ডারে আমাদের অফার প্রযোজ্য: ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। সব মিলিয়ে ১৮০০ টাকা (ডেলিভারি ফ্রি)। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।"
  ]
 },
 {
  "name": "two new items then add",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "Black L 2 ta",
   "Black M o Navy L nibo",
   "jog koren"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Black L ২টি। সব মিলিয়ে ১৮০০ টাকা (ডেলিভারি ফ্রি)। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।",
   "আগের অর্ডার বদলে Black M, Navy L নেবেন, নাকি সাথে যোগ করবো? \"বদলে\" অথবা \"যোগ\" লিখুন।",
   "জি, আপনার অর্ডার: Trouser — Black L ২টি, Black M ১টি, Navy L ১টি — মোট ৪টি। পণ্যের মোট দাম ৪২০০ টাকা। আপনার অর্ডারে আমাদের অফার প্রযোজ্য: ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। সব মিলিয়ে ৩৯০০ টাকা (ডেলিভারি ফ্রি)। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।"
  ]
 },
 {
  "name": "ar two items adds both",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "Black L",
   "ar Black M o Navy L den",
   "ok thanks"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Black L ১টি। পণ্যের মোট দাম ১০৫০ টাকা। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।",
   "Assalamualaikum! জি, আপনার অর্ডার: Trouser — Black L ১টি, Black M ১টি, Navy L ১টি — মোট ৩টি। পণ্যের মোট দাম ৩১৫০ টাকা। আপনার অর্ডারে আমাদের অফার প্রযোজ্য: ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। সব মিলিয়ে ২৮৫০ টাকা (ডেলিভারি ফ্রি)। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।",
   "জি, আপনার অর্ডার: Trouser — Black L ১টি, Black M ১টি, Navy L ১টি — মোট ৩টি। সব মিলিয়ে ২৮৫০ টাকা (ডেলিভারি ফ্রি)। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।"
  ]
 },
 {
  "name": "order plus discount question",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "Grey M 25 pcs",
   "Baki gula blck L diye den. Ar discount Hobe na !"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "দুঃখিত, Trouser Grey M সর্বোচ্চ ৫টি দিতে পারবো। ৫টি নেবেন, নাকি বাকিগুলো অন্য কালার বা সাইজে নিতে চান?",
   "দুঃখিত, সর্বোচ্চ দিতে পারবো: Trouser Grey M ৫টি, Black L ১৫টি। এগুলোই নেবেন, নাকি বাকিগুলো অন্য কালার বা সাইজে নিতে চান?\nএখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়।"
  ]
 },
 {
  "name": "same item that ran out",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "Black L 25 pcs",
   "Baki gula blck L diye den"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "দুঃখিত, Trouser Black L সর্বোচ্চ ১৫টি দিতে পারবো। ১৫টি নেবেন, নাকি বাকিগুলো অন্য কালার বা সাইজে নিতে চান?",
   "বাকি ১০টি কোন কালারের কোন সাইজ কয়টি করে নেবেন?"
  ]
 },
 {
  "name": "order plus delivery question",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "Grey L 1 ta den. delivery charge koto?"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Grey L ১টি। পণ্যের মোট দাম ১০৫০ টাকা। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।\nডেলিভারি চার্জ ঢাকার ভিতরে ৬০ টাকা, বাইরে ১২০ টাকা।"
  ]
 },
 {
  "name": "discount asked with a discounted order",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "Black L 2 ta den, discount nai?"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Black L ২টি। সব মিলিয়ে ১৮০০ টাকা (ডেলিভারি ফ্রি)। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।\nজি, ডিসকাউন্ট আছে। ৩০০ টাকা ছাড় ধরা হয়েছে।"
  ]
 },
 {
  "name": "customer leaves",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers nebo",
   "Black L 50 pcs",
   "thak nebo na"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "দুঃখিত, Trouser Black L সর্বোচ্চ ১৫টি দিতে পারবো। ১৫টি নেবেন, নাকি বাকিগুলো অন্য কালার বা সাইজে নিতে চান?",
   "ঠিক আছে, কোনো সমস্যা নেই। আমাদের পেজে বিভিন্ন বাজেটের আরও কালেকশন আছে, চাইলে দেখতে পারেন। ধন্যবাদ আপনাকে!"
  ]
 },
 {
  "name": "order details",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "Grey L 1 ta",
   "নাম: Rahim\nফোন: 01712345678\nঠিকানা: Dhamrai, Dhaka"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Grey L ১টি। পণ্যের মোট দাম ১০৫০ টাকা। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।",
   "জি, Trouser — Grey L ১টি। সব মিলিয়ে ১১১০ টাকা (ডেলিভারি চার্জ ৬০ টাকা সহ)। \nনাম: Rahim\nফোন: 01712345678\nঠিকানা: Dhamrai, Dhaka\n আমাদের টিম তথ্যগুলো যাচাই করে দ্রুত অর্ডার কনফার্ম করে আপনাকে জানাবে।"
  ]
 },
 {
  "name": "mixed: ase + dam",
  "offer": true,
  "green": false,
  "full": true,
  "say": [
   "Trousers ase? dam koto?"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL"
  ]
 },
 {
  "name": "mixed: price + charge",
  "offer": true,
  "green": false,
  "full": true,
  "say": [
   "Trousers er dam koto ar delivery charge koto?"
  ],
  "expect": [
   "Assalamualaikum! Trouser-এর দাম ১০৫০ টাকা। ডেলিভারি চার্জ ঢাকার ভিতরে ৬০ টাকা, বাইরে ১২০ টাকা।"
  ]
 },
 {
  "name": "mixed: order + time",
  "offer": true,
  "green": false,
  "full": true,
  "say": [
   "Trousers hobe",
   "Grey L 2 ta nibo, koto din e pabo?"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Grey L ২টি। সব মিলিয়ে ১৮০০ টাকা (ডেলিভারি ফ্রি)। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।\nডেলিভারি সাধারণত ২ থেকে ৪ দিনের মধ্যে পাবেন।"
  ]
 },
 {
  "name": "mixed: cod",
  "offer": true,
  "green": false,
  "full": true,
  "say": [
   "Trousers hobe",
   "Grey L 1 ta",
   "Cash on delivery hobe?"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Grey L ১টি। পণ্যের মোট দাম ১০৫০ টাকা। ডেলিভারি: ঢাকা ৬০, ঢাকার বাইরে ১২০, ২ থেকে ৪ দিন। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।",
   "ক্যাশ অন ডেলিভারি (COD) আছে।"
  ]
 },
 {
  "name": "mixed: bkash + time",
  "offer": true,
  "green": false,
  "full": true,
  "say": [
   "Trousers hobe",
   "bkash e payment kora jabe? koto din lagbe?"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "বিকাশ: 01XXXXXXXXX। ডেলিভারি সাধারণত ২ থেকে ৪ দিনের মধ্যে পাবেন।"
  ]
 },
 {
  "name": "mixed: exchange",
  "offer": true,
  "green": false,
  "full": true,
  "say": [
   "Trousers hobe",
   "Grey L 2 ta den, exchange kora jabe?"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Grey L ২টি। সব মিলিয়ে ১৮০০ টাকা (ডেলিভারি ফ্রি)। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।\nজি, এক্সচেঞ্জ করা যাবে। 😊\n• পণ্য হাতে পাওয়ার ৩ দিনের মধ্যে জানাবেন।\n• পণ্যটি অব্যবহৃত ও ট্যাগসহ থাকতে হবে।\n• সাইজ বা কালার বদলাতে ডেলিভারি চার্জ আপনাকে দিতে হবে।\n• ভুল বা ত্রুটিপূর্ণ পণ্য গেলে চার্জ আমরা দেবো।\n• পছন্দের সাইজ বা কালার স্টকে থাকা সাপেক্ষে।"
  ]
 },
 {
  "name": "mixed: Bangla order + time",
  "offer": true,
  "green": false,
  "full": true,
  "say": [
   "Trousers hobe",
   "কালো এল ২টা দিন, কবে পাবো?",
   "বিকাশে পেমেন্ট করা যাবে?",
   "নাম রহিম, ফোন ০১৭১২৩৪৫৬৭৮, ঠিকানা ধামরাই, ঢাকা"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Black L ২টি। সব মিলিয়ে ১৮০০ টাকা (ডেলিভারি ফ্রি)। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।\nডেলিভারি সাধারণত ২ থেকে ৪ দিনের মধ্যে পাবেন।",
   "বিকাশ: 01XXXXXXXXX।",
   "জি, Trouser — Black L ২টি। সব মিলিয়ে ১৮০০ টাকা (ডেলিভারি ফ্রি)। পেমেন্ট: ক্যাশ অন ডেলিভারি, পণ্য হাতে পেয়ে টাকা দেবেন। \nনাম: রহিম\nফোন: 01712345678\nঠিকানা: ধামরাই, ঢাকা\n আমাদের টিম তথ্যগুলো যাচাই করে দ্রুত অর্ডার কনফার্ম করে আপনাকে জানাবে।"
  ]
 },
 {
  "name": "mixed: total + time",
  "offer": true,
  "green": false,
  "full": true,
  "say": [
   "Trousers hobe",
   "Grey L 2 ta",
   "total koto? kobe pabo?"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Grey L ২টি। সব মিলিয়ে ১৮০০ টাকা (ডেলিভারি ফ্রি)। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।",
   "সব মিলিয়ে ১৮০০ টাকা। ডেলিভারি সাধারণত ২ থেকে ৪ দিনের মধ্যে পাবেন।"
  ]
 },
 {
  "name": "exchange question ON",
  "offer": true,
  "green": false,
  "full": true,
  "say": [
   "Trousers hobe",
   "exchange kora jabe?"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, এক্সচেঞ্জ করা যাবে। 😊\n• পণ্য হাতে পাওয়ার ৩ দিনের মধ্যে জানাবেন।\n• পণ্যটি অব্যবহৃত ও ট্যাগসহ থাকতে হবে।\n• সাইজ বা কালার বদলাতে ডেলিভারি চার্জ আপনাকে দিতে হবে।\n• ভুল বা ত্রুটিপূর্ণ পণ্য গেলে চার্জ আমরা দেবো।\n• পছন্দের সাইজ বা কালার স্টকে থাকা সাপেক্ষে।"
  ]
 },
 {
  "name": "order plus exchange ON",
  "offer": true,
  "green": false,
  "full": true,
  "say": [
   "Trousers hobe",
   "Grey L 2 ta den, exchange kora jabe?"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Grey L ২টি। সব মিলিয়ে ১৮০০ টাকা (ডেলিভারি ফ্রি)। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।\nজি, এক্সচেঞ্জ করা যাবে। 😊\n• পণ্য হাতে পাওয়ার ৩ দিনের মধ্যে জানাবেন।\n• পণ্যটি অব্যবহৃত ও ট্যাগসহ থাকতে হবে।\n• সাইজ বা কালার বদলাতে ডেলিভারি চার্জ আপনাকে দিতে হবে।\n• ভুল বা ত্রুটিপূর্ণ পণ্য গেলে চার্জ আমরা দেবো।\n• পছন্দের সাইজ বা কালার স্টকে থাকা সাপেক্ষে।"
  ]
 },
 {
  "name": "exchange question OFF",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers hobe",
   "exchange kora jabe?"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "আপনার বার্তার জন্য ধন্যবাদ। বিষয়টি দেখে আমরা শীঘ্রই আপনাকে জানাবো।"
  ]
 },
 {
  "name": "wants to exchange goes to team",
  "offer": true,
  "green": false,
  "full": true,
  "say": [
   "Trousers hobe",
   "exchange korte chai, size hoy nai"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "আপনার বার্তার জন্য ধন্যবাদ। বিষয়টি দেখে আমরা শীঘ্রই আপনাকে জানাবো।"
  ]
 },
 {
  "name": "two questions on two lines",
  "offer": true,
  "green": false,
  "full": true,
  "say": [
   "Trousers ase?",
   "Bkash Payment kora jabe !\nDelivery koto dine lagbe ?"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "বিকাশ: 01XXXXXXXXX। ডেলিভারি সাধারণত ২ থেকে ৪ দিনের মধ্যে পাবেন।"
  ]
 },
 {
  "name": "price question uses the layout",
  "offer": true,
  "green": false,
  "full": false,
  "say": [
   "Trousers koto"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। এখন একটি বিশেষ অফার চলছে: একই পণ্যের ২টি বা তার বেশি নিলে ডেলিভারি চার্জ ফ্রি এবং মোট দামে ৩০০ টাকা ছাড়। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL"
  ]
 },
 {
  "name": "price question with offer off",
  "offer": false,
  "green": false,
  "full": false,
  "say": [
   "Trousers er dam koto"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL"
  ]
 },
 {
  "name": "stock offer: Rahim, 01712345678, Dhamrai, Dhaka",
  "full": true,
  "say": [
   "Trousers ase",
   "Black L 50 pcs",
   "Rahim, 01712345678, Dhamrai, Dhaka"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "দুঃখিত, Trouser Black L সর্বোচ্চ ১৫টি দিতে পারবো। ১৫টি নেবেন, নাকি বাকিগুলো অন্য কালার বা সাইজে নিতে চান?",
   "জি, Trouser — Black L ১৫টি। সব মিলিয়ে ১৫৮১০ টাকা (ডেলিভারি চার্জ ৬০ টাকা সহ)। পেমেন্ট: ক্যাশ অন ডেলিভারি, পণ্য হাতে পেয়ে টাকা দেবেন। \nনাম: Rahim\nফোন: 01712345678\nঠিকানা: Dhamrai, Dhaka\n আমাদের টিম তথ্যগুলো যাচাই করে দ্রুত অর্ডার কনফার্ম করে আপনাকে জানাবে।"
  ]
 },
 {
  "name": "stock offer: Eigulai den",
  "full": true,
  "say": [
   "Trousers ase",
   "Black L 50 pcs",
   "Eigulai den"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "দুঃখিত, Trouser Black L সর্বোচ্চ ১৫টি দিতে পারবো। ১৫টি নেবেন, নাকি বাকিগুলো অন্য কালার বা সাইজে নিতে চান?",
   "জি, আপনার অর্ডার: Trouser — Black L ১৫টি। পণ্যের মোট দাম ১৫৭৫০ টাকা। ডেলিভারি: ঢাকা ৬০, ঢাকার বাইরে ১২০, ২ থেকে ৪ দিন। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।"
  ]
 },
 {
  "name": "stock offer: এইগুলাই দেন",
  "full": true,
  "say": [
   "Trousers ase",
   "Black L 50 pcs",
   "এইগুলাই দেন"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "দুঃখিত, Trouser Black L সর্বোচ্চ ১৫টি দিতে পারবো। ১৫টি নেবেন, নাকি বাকিগুলো অন্য কালার বা সাইজে নিতে চান?",
   "জি, আপনার অর্ডার: Trouser — Black L ১৫টি। পণ্যের মোট দাম ১৫৭৫০ টাকা। ডেলিভারি: ঢাকা ৬০, ঢাকার বাইরে ১২০, ২ থেকে ৪ দিন। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।"
  ]
 },
 {
  "name": "stock offer: jeta ache oitai",
  "full": true,
  "say": [
   "Trousers ase",
   "Black L 50 pcs",
   "jeta ache oitai"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "দুঃখিত, Trouser Black L সর্বোচ্চ ১৫টি দিতে পারবো। ১৫টি নেবেন, নাকি বাকিগুলো অন্য কালার বা সাইজে নিতে চান?",
   "জি, আপনার অর্ডার: Trouser — Black L ১৫টি। পণ্যের মোট দাম ১৫৭৫০ টাকা। ডেলিভারি: ঢাকা ৬০, ঢাকার বাইরে ১২০, ২ থেকে ৪ দিন। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।"
  ]
 },
 {
  "name": "stock offer: Hmm cholbe",
  "full": true,
  "say": [
   "Trousers ase",
   "Black L 50 pcs",
   "Hmm cholbe"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "দুঃখিত, Trouser Black L সর্বোচ্চ ১৫টি দিতে পারবো। ১৫টি নেবেন, নাকি বাকিগুলো অন্য কালার বা সাইজে নিতে চান?",
   "জি, আপনার অর্ডার: Trouser — Black L ১৫টি। পণ্যের মোট দাম ১৫৭৫০ টাকা। ডেলিভারি: ঢাকা ৬০, ঢাকার বাইরে ১২০, ২ থেকে ৪ দিন। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।"
  ]
 },
 {
  "name": "stock offer: Na thak",
  "full": true,
  "say": [
   "Trousers ase",
   "Black L 50 pcs",
   "Na thak"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "দুঃখিত, Trouser Black L সর্বোচ্চ ১৫টি দিতে পারবো। ১৫টি নেবেন, নাকি বাকিগুলো অন্য কালার বা সাইজে নিতে চান?",
   "ঠিক আছে, কোনো সমস্যা নেই। আমাদের পেজে বিভিন্ন বাজেটের আরও কালেকশন আছে, চাইলে দেখতে পারেন। ধন্যবাদ আপনাকে!"
  ]
 },
 {
  "name": "stock offer: Ektu dekhi",
  "full": true,
  "say": [
   "Trousers ase",
   "Black L 50 pcs",
   "Ektu dekhi"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "দুঃখিত, Trouser Black L সর্বোচ্চ ১৫টি দিতে পারবো। ১৫টি নেবেন, নাকি বাকিগুলো অন্য কালার বা সাইজে নিতে চান?",
   "আপনার বার্তার জন্য ধন্যবাদ। বিষয়টি দেখে আমরা শীঘ্রই আপনাকে জানাবো।"
  ]
 },
 {
  "name": "stock offer: question then details",
  "full": true,
  "say": [
   "Trousers ase",
   "Black L 50 pcs",
   "Bkash e payment kora jabe?",
   "Rahim, 01712345678, Dhamrai, Dhaka"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "দুঃখিত, Trouser Black L সর্বোচ্চ ১৫টি দিতে পারবো। ১৫টি নেবেন, নাকি বাকিগুলো অন্য কালার বা সাইজে নিতে চান?",
   "বিকাশ: 01XXXXXXXXX।",
   "জি, Trouser — Black L ১৫টি। সব মিলিয়ে ১৫৮১০ টাকা (ডেলিভারি চার্জ ৬০ টাকা সহ)। পেমেন্ট: ক্যাশ অন ডেলিভারি, পণ্য হাতে পেয়ে টাকা দেবেন। \nনাম: Rahim\nফোন: 01712345678\nঠিকানা: Dhamrai, Dhaka\n আমাদের টিম তথ্যগুলো যাচাই করে দ্রুত অর্ডার কনফার্ম করে আপনাকে জানাবে।"
  ]
 },
 {
  "name": "address: one town asks area",
  "full": true,
  "say": [
   "Trousers ase",
   "Black M",
   "Babu 01712345678 Pabna",
   "Ishwardi"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Black M ১টি। পণ্যের মোট দাম ১০৫০ টাকা। ডেলিভারি: ঢাকা ৬০, ঢাকার বাইরে ১২০, ২ থেকে ৪ দিন। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।",
   "ধন্যবাদ। Pabna-এর কোন এলাকা/থানা? একটু লিখে দিন।",
   "জি, Trouser — Black M ১টি। সব মিলিয়ে ১১৭০ টাকা (ডেলিভারি চার্জ ১২০ টাকা সহ)। পেমেন্ট: ক্যাশ অন ডেলিভারি, পণ্য হাতে পেয়ে টাকা দেবেন। \nনাম: Babu\nফোন: 01712345678\nঠিকানা: Ishwardi, Pabna\n আমাদের টিম তথ্যগুলো যাচাই করে দ্রুত অর্ডার কনফার্ম করে আপনাকে জানাবে।"
  ]
 },
 {
  "name": "address: area and town accepted",
  "full": true,
  "say": [
   "Trousers ase",
   "Black M",
   "Babu 01712345678 Mirpur Dhaka"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Black M ১টি। পণ্যের মোট দাম ১০৫০ টাকা। ডেলিভারি: ঢাকা ৬০, ঢাকার বাইরে ১২০, ২ থেকে ৪ দিন। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।",
   "জি, Trouser — Black M ১টি। সব মিলিয়ে ১১১০ টাকা (ডেলিভারি চার্জ ৬০ টাকা সহ)। পেমেন্ট: ক্যাশ অন ডেলিভারি, পণ্য হাতে পেয়ে টাকা দেবেন। \nনাম: Babu\nফোন: 01712345678\nঠিকানা: Mirpur Dhaka\n আমাদের টিম তথ্যগুলো যাচাই করে দ্রুত অর্ডার কনফার্ম করে আপনাকে জানাবে।"
  ]
 },
 {
  "name": "confirm question: yes then details",
  "full": true,
  "say": [
   "Trousers Black M ase?",
   "hae den",
   "Sumon 01712345678 Mirpur Dhaka"
  ],
  "expect": [
   "Assalamualaikum! জি, Black কালারে M সাইজটি স্টকে আছে। দাম ১০৫০ টাকা। অর্ডারটি কনফার্ম করবো?",
   "জি, আপনার অর্ডার: Trouser — Black M ১টি। পণ্যের মোট দাম ১০৫০ টাকা। ডেলিভারি: ঢাকা ৬০, ঢাকার বাইরে ১২০, ২ থেকে ৪ দিন। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।",
   "জি, Trouser — Black M ১টি। সব মিলিয়ে ১১১০ টাকা (ডেলিভারি চার্জ ৬০ টাকা সহ)। পেমেন্ট: ক্যাশ অন ডেলিভারি, পণ্য হাতে পেয়ে টাকা দেবেন। \nনাম: Sumon\nফোন: 01712345678\nঠিকানা: Mirpur Dhaka\n আমাদের টিম তথ্যগুলো যাচাই করে দ্রুত অর্ডার কনফার্ম করে আপনাকে জানাবে।"
  ]
 },
 {
  "name": "confirm question: details only",
  "full": true,
  "say": [
   "Trousers Black M ase?",
   "Sumon 01712345678 Mirpur Dhaka"
  ],
  "expect": [
   "Assalamualaikum! জি, Black কালারে M সাইজটি স্টকে আছে। দাম ১০৫০ টাকা। অর্ডারটি কনফার্ম করবো?",
   "জি, Trouser — Black M ১টি। সব মিলিয়ে ১১১০ টাকা (ডেলিভারি চার্জ ৬০ টাকা সহ)। পেমেন্ট: ক্যাশ অন ডেলিভারি, পণ্য হাতে পেয়ে টাকা দেবেন। \nনাম: Sumon\nফোন: 01712345678\nঠিকানা: Mirpur Dhaka\n আমাদের টিম তথ্যগুলো যাচাই করে দ্রুত অর্ডার কনফার্ম করে আপনাকে জানাবে।"
  ]
 },
 {
  "name": "delivery charge in the middle of an order",
  "full": true,
  "say": [
   "Trousers ase",
   "Grey L 2 ta",
   "delivery charge koto?"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Grey L ২টি। পণ্যের মোট দাম ২১০০ টাকা। ডেলিভারি: ঢাকা ৬০, ঢাকার বাইরে ১২০, ২ থেকে ৪ দিন। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।",
   "ডেলিভারি চার্জ: ঢাকার ভেতরে ৬০ টাকা, ঢাকার বাইরে ১২০ টাকা।"
  ]
 },
 {
  "name": "price haggle then 2 pieces",
  "full": true,
  "say": [
   "Trousers ase",
   "Black M",
   "dam ta ektu kom hobe na?",
   "2 ta den"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Black M ১টি। পণ্যের মোট দাম ১০৫০ টাকা। ডেলিভারি: ঢাকা ৬০, ঢাকার বাইরে ১২০, ২ থেকে ৪ দিন। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।",
   "দুঃখিত, এই মুহূর্তে কোনো ডিসকাউন্ট অফার নেই। Trouser-এর দাম ১০৫০ টাকা।",
   "জি, আপনার অর্ডার: Trouser — Black M ২টি। পণ্যের মোট দাম ২১০০ টাকা। ডেলিভারি: ঢাকা ৬০, ঢাকার বাইরে ১২০, ২ থেকে ৪ দিন। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।"
  ]
 },
 {
  "name": "reduce pieces",
  "full": true,
  "say": [
   "Trousers ase",
   "Black L 3 ta",
   "2 ta den"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Black L ৩টি। পণ্যের মোট দাম ৩১৫০ টাকা। ডেলিভারি: ঢাকা ৬০, ঢাকার বাইরে ১২০, ২ থেকে ৪ দিন। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।",
   "জি, আপনার অর্ডার: Trouser — Black L ২টি। পণ্যের মোট দাম ২১০০ টাকা। ডেলিভারি: ঢাকা ৬০, ঢাকার বাইরে ১২০, ২ থেকে ৪ দিন। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।"
  ]
 },
 {
  "name": "bare product name",
  "full": true,
  "say": [
   "Trousers",
   "Grey",
   "L"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, Grey কালারে সাইজ S, M, L ও XL স্টকে আছে। কোন সাইজটি নিতে চান?",
   "জি, আপনার অর্ডার: Trouser — Grey L ১টি। পণ্যের মোট দাম ১০৫০ টাকা। ডেলিভারি: ঢাকা ৬০, ঢাকার বাইরে ১২০, ২ থেকে ৪ দিন। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।"
  ]
 },
 {
  "name": "english I want",
  "full": true,
  "say": [
   "I want a trouser",
   "Black, size M, 2 pieces"
  ],
  "expect": [
   "Assalamualaikum! Yes, Trouser is available. Price is 1050 taka. Which colour and size would you like?\n\nIn stock:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "Sure, your order: Trouser — Black M × 2. Product total: 2100 taka. Delivery: Dhaka 60, outside Dhaka 120, 2 to 4 days. To confirm your order, please send your name, phone number and full address."
  ]
 },
 {
  "name": "colour not there, then another",
  "full": true,
  "say": [
   "Trousers ase",
   "red color ase?",
   "tahole Black M"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "দুঃখিত, Trouser এ red কালার নেই। কালার: Black, Grey ও Navy। কোনটি নিতে চান?",
   "জি, আপনার অর্ডার: Trouser — Black M ১টি। পণ্যের মোট দাম ১০৫০ টাকা। ডেলিভারি: ঢাকা ৬০, ঢাকার বাইরে ১২০, ২ থেকে ৪ দিন। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।"
  ]
 },
 {
  "name": "where is the shop",
  "full": true,
  "say": [
   "Trousers ase",
   "apnader shop kothay?"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "আমাদের শপের ঠিকানাটি টিম আপনাকে জানিয়ে দেবে।"
  ]
 },
 {
  "name": "name after phone",
  "full": true,
  "say": [
   "Trousers ase",
   "Black M",
   "01712345678 Babu Rangpur"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Black M ১টি। পণ্যের মোট দাম ১০৫০ টাকা। ডেলিভারি: ঢাকা ৬০, ঢাকার বাইরে ১২০, ২ থেকে ৪ দিন। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।",
   "ধন্যবাদ। Rangpur-এর কোন এলাকা/থানা? একটু লিখে দিন।"
  ]
 },
 {
  "name": "second order after a finished one",
  "full": true,
  "say": [
   "Trousers ase",
   "Grey L 2 ta",
   "Babu 01712345678 Pabna",
   "Ishwardi",
   "Trousers ase",
   "Black M 1 ta",
   "John, 01912345678, Banani Dhaka"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Grey L ২টি। পণ্যের মোট দাম ২১০০ টাকা। ডেলিভারি: ঢাকা ৬০, ঢাকার বাইরে ১২০, ২ থেকে ৪ দিন। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।",
   "ধন্যবাদ। Pabna-এর কোন এলাকা/থানা? একটু লিখে দিন।",
   "জি, Trouser — Grey L ২টি। সব মিলিয়ে ২২২০ টাকা (ডেলিভারি চার্জ ১২০ টাকা সহ)। পেমেন্ট: ক্যাশ অন ডেলিভারি, পণ্য হাতে পেয়ে টাকা দেবেন। \nনাম: Babu\nফোন: 01712345678\nঠিকানা: Ishwardi, Pabna\n আমাদের টিম তথ্যগুলো যাচাই করে দ্রুত অর্ডার কনফার্ম করে আপনাকে জানাবে।",
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Black M ১টি। পণ্যের মোট দাম ১০৫০ টাকা। ডেলিভারি: ঢাকা ৬০, ঢাকার বাইরে ১২০, ২ থেকে ৪ দিন। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।",
   "জি, Trouser — Black M ১টি। সব মিলিয়ে ১১১০ টাকা (ডেলিভারি চার্জ ৬০ টাকা সহ)। পেমেন্ট: ক্যাশ অন ডেলিভারি, পণ্য হাতে পেয়ে টাকা দেবেন। \nনাম: John\nফোন: 01912345678\nঠিকানা: Banani Dhaka\n আমাদের টিম তথ্যগুলো যাচাই করে দ্রুত অর্ডার কনফার্ম করে আপনাকে জানাবে।"
  ]
 },
 {
  "name": "second order: colour and size in separate messages",
  "full": true,
  "say": [
   "Trousers ase",
   "Grey L 2 ta",
   "Babu 01712345678 Pabna",
   "Ishwardi",
   "Trousers ase",
   "Black",
   "M",
   "John, 01912345678, Banani Dhaka"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Grey L ২টি। পণ্যের মোট দাম ২১০০ টাকা। ডেলিভারি: ঢাকা ৬০, ঢাকার বাইরে ১২০, ২ থেকে ৪ দিন। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।",
   "ধন্যবাদ। Pabna-এর কোন এলাকা/থানা? একটু লিখে দিন।",
   "জি, Trouser — Grey L ২টি। সব মিলিয়ে ২২২০ টাকা (ডেলিভারি চার্জ ১২০ টাকা সহ)। পেমেন্ট: ক্যাশ অন ডেলিভারি, পণ্য হাতে পেয়ে টাকা দেবেন। \nনাম: Babu\nফোন: 01712345678\nঠিকানা: Ishwardi, Pabna\n আমাদের টিম তথ্যগুলো যাচাই করে দ্রুত অর্ডার কনফার্ম করে আপনাকে জানাবে।",
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, Black কালারে সাইজ S, M, L ও XL স্টকে আছে। কোন সাইজটি নিতে চান?",
   "জি, আপনার অর্ডার: Trouser — Black M ১টি। পণ্যের মোট দাম ১০৫০ টাকা। ডেলিভারি: ঢাকা ৬০, ঢাকার বাইরে ১২০, ২ থেকে ৪ দিন। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।",
   "জি, Trouser — Black M ১টি। সব মিলিয়ে ১১১০ টাকা (ডেলিভারি চার্জ ৬০ টাকা সহ)। পেমেন্ট: ক্যাশ অন ডেলিভারি, পণ্য হাতে পেয়ে টাকা দেবেন। \nনাম: John\nফোন: 01912345678\nঠিকানা: Banani Dhaka\n আমাদের টিম তথ্যগুলো যাচাই করে দ্রুত অর্ডার কনফার্ম করে আপনাকে জানাবে।"
  ]
 },
 {
  "name": "second order: English, one detail per message",
  "full": true,
  "say": [
   "Trousers ase",
   "Grey L 2 ta",
   "Babu 01712345678 Pabna",
   "Ishwardi",
   "I want a trouser",
   "Black",
   "size M",
   "John, 01912345678, Banani Dhaka"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Grey L ২টি। পণ্যের মোট দাম ২১০০ টাকা। ডেলিভারি: ঢাকা ৬০, ঢাকার বাইরে ১২০, ২ থেকে ৪ দিন। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।",
   "ধন্যবাদ। Pabna-এর কোন এলাকা/থানা? একটু লিখে দিন।",
   "জি, Trouser — Grey L ২টি। সব মিলিয়ে ২২২০ টাকা (ডেলিভারি চার্জ ১২০ টাকা সহ)। পেমেন্ট: ক্যাশ অন ডেলিভারি, পণ্য হাতে পেয়ে টাকা দেবেন। \nনাম: Babu\nফোন: 01712345678\nঠিকানা: Ishwardi, Pabna\n আমাদের টিম তথ্যগুলো যাচাই করে দ্রুত অর্ডার কনফার্ম করে আপনাকে জানাবে।",
   "Assalamualaikum! Yes, Trouser is available. Price is 1050 taka. Which colour and size would you like?\n\nIn stock:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "Yes, Black is in stock in sizes S, M, L and XL. Which size would you like?",
   "Sure, your order: Trouser — Black M × 1. Product total: 1050 taka. Delivery: Dhaka 60, outside Dhaka 120, 2 to 4 days. To confirm your order, please send your name, phone number and full address.",
   "Sure, Trouser — Black M × 1. Total to pay: 1110 taka (including 60 taka delivery). Payment: Cash on Delivery, you pay when you receive the product. \nName: John\nPhone: 01912345678\nAddress: Banani Dhaka\n Our team will check the details and confirm your order shortly."
  ]
 },
 {
  "name": "english stays english: 2 pieces then details",
  "full": true,
  "say": [
   "Is trouser available?",
   "Black",
   "M",
   "2 pieces",
   "John, 01912345678, Banani Dhaka"
  ],
  "expect": [
   "Assalamualaikum! Yes, Trouser is available. Price is 1050 taka. Which colour and size would you like?\n\nIn stock:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "Yes, Black is in stock in sizes S, M, L and XL. Which size would you like?",
   "Sure, your order: Trouser — Black M × 1. Product total: 1050 taka. Delivery: Dhaka 60, outside Dhaka 120, 2 to 4 days. To confirm your order, please send your name, phone number and full address.",
   "Sure, your order: Trouser — Black M × 2. Product total: 2100 taka. Delivery: Dhaka 60, outside Dhaka 120, 2 to 4 days. To confirm your order, please send your name, phone number and full address.",
   "Sure, Trouser — Black M × 2. Total to pay: 2160 taka (including 60 taka delivery). Payment: Cash on Delivery, you pay when you receive the product. \nName: John\nPhone: 01912345678\nAddress: Banani Dhaka\n Our team will check the details and confirm your order shortly."
  ]
 },
 {
  "name": "english: delivery charge",
  "full": true,
  "say": [
   "Is trouser available?",
   "Black",
   "M",
   "Delivery charge?"
  ],
  "expect": [
   "Assalamualaikum! Yes, Trouser is available. Price is 1050 taka. Which colour and size would you like?\n\nIn stock:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "Yes, Black is in stock in sizes S, M, L and XL. Which size would you like?",
   "Sure, your order: Trouser — Black M × 1. Product total: 1050 taka. Delivery: Dhaka 60, outside Dhaka 120, 2 to 4 days. To confirm your order, please send your name, phone number and full address.",
   "Delivery charge: 60 taka inside Dhaka, 120 taka outside Dhaka."
  ]
 },
 {
  "name": "english: shop location",
  "full": true,
  "say": [
   "Is trouser available?",
   "Black",
   "M",
   "where is your shop?"
  ],
  "expect": [
   "Assalamualaikum! Yes, Trouser is available. Price is 1050 taka. Which colour and size would you like?\n\nIn stock:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "Yes, Black is in stock in sizes S, M, L and XL. Which size would you like?",
   "Sure, your order: Trouser — Black M × 1. Product total: 1050 taka. Delivery: Dhaka 60, outside Dhaka 120, 2 to 4 days. To confirm your order, please send your name, phone number and full address.",
   "Our team will send you our shop address."
  ]
 },
 {
  "name": "english: exchange",
  "full": true,
  "say": [
   "Is trouser available?",
   "Black",
   "M",
   "exchange?"
  ],
  "expect": [
   "Assalamualaikum! Yes, Trouser is available. Price is 1050 taka. Which colour and size would you like?\n\nIn stock:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "Yes, Black is in stock in sizes S, M, L and XL. Which size would you like?",
   "Sure, your order: Trouser — Black M × 1. Product total: 1050 taka. Delivery: Dhaka 60, outside Dhaka 120, 2 to 4 days. To confirm your order, please send your name, phone number and full address.",
   "Our team will tell you about exchange."
  ]
 },
 {
  "name": "english: number with colour and size",
  "full": true,
  "say": [
   "Is trouser available?",
   "Black",
   "M",
   "Black M 2"
  ],
  "expect": [
   "Assalamualaikum! Yes, Trouser is available. Price is 1050 taka. Which colour and size would you like?\n\nIn stock:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "Yes, Black is in stock in sizes S, M, L and XL. Which size would you like?",
   "Sure, your order: Trouser — Black M × 1. Product total: 1050 taka. Delivery: Dhaka 60, outside Dhaka 120, 2 to 4 days. To confirm your order, please send your name, phone number and full address.",
   "Sure, your order: Trouser — Black M × 2. Product total: 2100 taka. Delivery: Dhaka 60, outside Dhaka 120, 2 to 4 days. To confirm your order, please send your name, phone number and full address."
  ]
 },
 {
  "name": "bangla: 2 pieces",
  "full": true,
  "say": [
   "ট্রাউজার আছে?",
   "কালো",
   "এম",
   "২টা"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, Black কালারে সাইজ S, M, L ও XL স্টকে আছে। কোন সাইজটি নিতে চান?",
   "জি, আপনার অর্ডার: Trouser — Black M ১টি। পণ্যের মোট দাম ১০৫০ টাকা। ডেলিভারি: ঢাকা ৬০, ঢাকার বাইরে ১২০, ২ থেকে ৪ দিন। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।",
   "জি, আপনার অর্ডার: Trouser — Black M ২টি। পণ্যের মোট দাম ২১০০ টাকা। ডেলিভারি: ঢাকা ৬০, ঢাকার বাইরে ১২০, ২ থেকে ৪ দিন। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।"
  ]
 },
 {
  "name": "bangla: price haggle",
  "full": true,
  "say": [
   "ট্রাউজার আছে?",
   "কালো এম",
   "দাম কম হবে না?"
  ],
  "expect": [
   "Assalamualaikum! জি, Trouser অর্ডার করতে পারবেন। দাম ১০৫০ টাকা। কোন কালারের কোন সাইজ কয়টি করে নিতে চান?\n\nস্টকে আছে:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "জি, আপনার অর্ডার: Trouser — Black M ১টি। পণ্যের মোট দাম ১০৫০ টাকা। ডেলিভারি: ঢাকা ৬০, ঢাকার বাইরে ১২০, ২ থেকে ৪ দিন। অর্ডার কনফার্ম করতে আপনার নাম, ফোন নম্বর ও সম্পূর্ণ ঠিকানা পাঠিয়ে দিন।",
   "দুঃখিত, এই মুহূর্তে কোনো ডিসকাউন্ট অফার নেই। Trouser-এর দাম ১০৫০ টাকা।"
  ]
 },
 {
  "name": "english: what is the delivery charge",
  "full": true,
  "say": [
   "Is trouser available?",
   "Black M",
   "What is the delivery charge?"
  ],
  "expect": [
   "Assalamualaikum! Yes, Trouser is available. Price is 1050 taka. Which colour and size would you like?\n\nIn stock:\nBlack - S, M, L, XL\nGrey - S, M, L, XL\nNavy - S, M, L, XL",
   "Sure, your order: Trouser — Black M × 1. Product total: 1050 taka. Delivery: Dhaka 60, outside Dhaka 120, 2 to 4 days. To confirm your order, please send your name, phone number and full address.",
   "Delivery charge: 60 taka inside Dhaka, 120 taka outside Dhaka."
  ]
 }
];
const record = process.argv.includes('--record');
let failed = 0;
for (const c of CASES) {
  chat = []; offer = !!c.offer; green = !!c.green; full = !!c.full;
  const got = [];
  for (const text of c.say) got.push(await turn(text));
  if (record) c.expect = got;
  else {
    const i = got.findIndex((g, k) => g !== c.expect[k]);
    if (i >= 0) { failed++; print(`FAIL: ${c.name}\n  customer: ${c.say[i]}\n  saved:    ${c.expect[i]}\n  now:      ${got[i]}\n`); }
  }
}
fs.unlinkSync('.umb-test-tmp.ts');
if (record) fs.writeFileSync('.recorded.json', JSON.stringify(CASES));
else { print(failed ? `${failed} of ${CASES.length} chats changed - NOT deploying` : `All ${CASES.length} chats OK`); process.exit(failed ? 1 : 0); }
