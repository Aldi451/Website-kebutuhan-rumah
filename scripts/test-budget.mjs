import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {loadPHPRuntime, PHP, PHPRequestHandler} from '@php-wasm/universal';
import {getPHPLoaderModule} from '@php-wasm/node-8-2';

/* Frontend asli (app.js) berbicara dengan api.php asli. Hanya panggilan jaringan ke Gemini
   yang diganti: jawabannya dibaca dari /www/gemini-reply.json, permintaannya dicatat. */
const content = {innerHTML: '', querySelectorAll: () => [], querySelector: () => null};
const context = {
  window: {APP_BOOT: {user: {id: 1, name: 'Aldi', role: 'admin'}, csrf: '', timezone: 'Asia/Jakarta'}, setTimeout() {}, confirm: () => true},
  document: {getElementById: () => content, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], createElement: () => ({remove() {}})},
  URLSearchParams,
};
const source = fs.readFileSync('assets/app.js', 'utf8');
const end = source.lastIndexOf('  render();');
vm.runInNewContext(source.slice(0, end) + `
  syncReminderBadges = () => {}; const toasts = []; showToast = (message, type) => toasts.push([message, type]);
  globalThis.test = {api, state, refreshPage, budgetMarkup, budgetTotals, parseRupiah, parsePercentBp, applyBudgetInput, addBudgetItem, fillBudget, saveBudget, requestBudgetAdvice, applyBudgetAdvice, geminiSettingsMarkup, budgetDraftFrom, toasts};
` + source.slice(end + '  render();'.length), context);
const {api, state, refreshPage, budgetMarkup, budgetTotals, parseRupiah, parsePercentBp, applyBudgetInput, addBudgetItem, fillBudget, saveBudget, requestBudgetAdvice, applyBudgetAdvice, geminiSettingsMarkup, toasts} = context.test;
const plain = (value) => JSON.parse(JSON.stringify(value));
const type = (field, index, value) => applyBudgetInput({dataset: {budgetField: field, index: String(index)}, value});

// Pembacaan angka: tidak boleh menggeser ribuan/desimal, dan tidak menebak masukan yang salah.
for (const [text, expected] of [['1.500.000', 1500000], ['Rp 1.500.000,00', 1500000], ['1500000.00', 1500000], ['1.50', 150], ['', 0], ['750000', 750000]]) assert.equal(parseRupiah(text), expected, text);
for (const text of ['5jt', '-1000', 'abc']) assert.ok(Number.isNaN(parseRupiah(text)), text);
for (const [text, expected] of [['12,5', 1250], ['12.5%', 1250], ['30', 3000], ['', 0]]) assert.equal(parsePercentBp(text), expected, text);
for (const text of ['-5', '1.2.3', 'x']) assert.ok(Number.isNaN(parsePercentBp(text)), text);

const php = new PHP(await loadPHPRuntime(await getPHPLoaderModule()));
php.mkdirTree('/www/includes'); php.mkdirTree('/www/storage');
for (const file of ['api.php', 'includes/app.php', 'includes/security.php', 'includes/totp.php', 'includes/wa.php', 'includes/google-calendar.php', 'includes/budget.php']) php.writeFile('/www/' + file, fs.readFileSync(file));
const password = randomBytes(16).toString('hex');
php.writeFile('/www/config.php', `<?php return ['dsn'=>'sqlite:/www/storage/test.sqlite','admin_bootstrap_password'=>'${password}','app_encryption_key'=>'${randomBytes(32).toString('hex')}'];`);
php.writeFile('/www/stub-api.php', `<?php
function app_gemini_http(string $key, array $payload): array {
  file_put_contents('/www/gemini-request.json', json_encode(['key'=>$key,'payload'=>$payload]));
  return json_decode(file_get_contents('/www/gemini-reply.json'), true);
}
require __DIR__ . '/api.php';`);
await php.run({code: `<?php require '/www/includes/app.php'; $pdo=app_db();
$q=$pdo->prepare("INSERT INTO transactions (kind,title,category,amount,transaction_date,note,user_id,created_at) VALUES (?, 'JudulRahasia', ?, ?, ?, 'CatatanRahasia', 1, '2026-01-01 00:00:00')");
foreach ([['income','Gaji',9000000,'2026-10-01'],['expense','Tagihan',1000000,'2026-10-05'],['expense','Tagihan',2000000,'2026-11-05'],['expense','tagihan ',300000,'2026-11-06'],['expense','Kesehatan',450000,'2026-12-02'],['expense','Transportasi',100000,'2026-12-03'],['expense','Tagihan',777,'2027-01-01']] as $row) $q->execute($row);
app_create_user_fixture($pdo);
function app_create_user_fixture($pdo){ $pdo->prepare("INSERT INTO users (username,display_name,password_hash,role,phone,created_at) VALUES ('rina','Rina',?,'member','','2026-01-01 00:00:00')")->execute([password_hash('${password}', PASSWORD_DEFAULT)]); }`});
const db = async (code) => (await php.run({code: `<?php require '/www/includes/app.php'; $pdo=app_db(); ${code}`})).text;
const handler = new PHPRequestHandler({php, documentRoot: '/www', absoluteUrl: 'http://localhost:8080', cookieStore: false});
let cookie = '';
context.fetch = async (url, options = {}) => {
  const r = await handler.request({url: url.replace('/api.php', '/stub-api.php'), method: options.method || 'GET', headers: {...options.headers, cookie}, ...(options.body ? {body: new TextEncoder().encode(options.body)} : {})});
  for (const c of r.headers['set-cookie'] || []) if (c.startsWith('rumahku_session=')) cookie = c.split(';')[0];
  return {ok: r.httpStatusCode < 400, status: r.httpStatusCode, json: async () => JSON.parse(r.text)};
};
const login = async (username) => { cookie = ''; state.csrf = (await api('csrf')).csrf; const r = await api('login', {username, password}); state.csrf = r.csrf; state.user = r.user; };
await login('ALDI');

// 1. Bulan kosong: angka historis hanya dari bulan yang punya catatan (Okt & Nov, bukan Des).
state.page = 'budget'; state.budgetMonth = '2026-12';
await refreshPage();
assert.ok(state.budget, content.innerHTML);
assert.equal(state.budget.plan, null);
assert.deepEqual(plain(state.budget.history), {months: 2, income: 9000000, categories: [{category: 'Tagihan', average: 1650000}]});
assert.deepEqual(plain(state.budget.actual), {income: 0, expense: 550000, categories: [{category: 'Kesehatan', total: 450000}, {category: 'Transportasi', total: 100000}]});
assert.ok(budgetMarkup().includes('Pakai rata-rata 3 bulan terakhir'));
assert.ok(!budgetMarkup().includes('Salin rencana bulan lalu'));
await assert.rejects(saveBudget(), /estimasi pemasukan/i);
fillBudget('history');
assert.equal(state.budgetDraft.items[0].amount, 1650000);

// 2. Rupiah <-> persen, lalu simpan. Server menghitung sendiri nominal baris persentase.
state.budgetDraft.items = [];
type('income', NaN, '8.000.001');
addBudgetItem(); type('category', 0, 'Tagihan'); type('percent', 0, '33,33');
addBudgetItem(); type('category', 1, ' Kesehatan  keluarga '); type('amount', 1, '1.000.000');
addBudgetItem();
assert.equal(budgetTotals().planned, Math.floor(8000001 * 3333 / 10000) + 1000000);
assert.ok(state.budgetDraft.dirty);
await saveBudget(); assert.equal(state.budgetDraft.dirty, false);
await refreshPage();
assert.deepEqual(plain(state.budget.plan.items), [{category: 'Tagihan', basis: 'percent', percent_bp: 3333, amount: 2666400}, {category: 'Kesehatan keluarga', basis: 'amount', percent_bp: 0, amount: 1000000}]);
assert.equal(state.budget.target, 3666400, 'total rencana menjadi target');
assert.ok(state.budget.categories.includes('Kesehatan keluarga'), 'kategori baru masuk master');
assert.ok(budgetMarkup().includes('Terpakai di luar rencana'));
// 100% tidak boleh melebihi pemasukan karena pembulatan.
type('percent', 0, '50'); type('percent', 1, '50');
assert.ok(budgetTotals().planned <= 8000001);
// Rp 550.000 terpakai di luar rencana ikut mengurangi sisa.
assert.equal(budgetTotals().extra, 550000); assert.equal(budgetTotals().left, 8000001 - budgetTotals().planned - 550000);
assert.ok(budgetMarkup().includes('Pemasukan kurang Rp 549.999'));
// Data dimuat ulang tidak menghapus ketikan yang belum disimpan.
await refreshPage(); assert.equal(state.budgetDraft.items[0].percent_bp, 5000);
type('amount', 0, '5jt'); await assert.rejects(saveBudget(), /Baris 1: nominal/);

// 3. Rencana melebihi pemasukan: tersimpan dengan peringatan, target lama tidak disentuh.
type('amount', 0, '9.000.000'); type('amount', 1, '1.000.000');
const over = await saveBudget();
assert.equal(over.over_income, true); assert.match(over.message, /1\.999\.999/);
await refreshPage();
assert.equal(state.budget.target, 3666400);
assert.ok(budgetMarkup().includes('Rencana melebihi pemasukan Rp 1.999.999'));

// 4. Validasi server tidak bergantung pada browser.
const base = {month: '2026-12', income: 1000000};
for (const [items, pattern] of [
  [[{category: 'A', basis: 'amount', amount: 1}, {category: ' a ', basis: 'amount', amount: 1}], /sudah ada/],
  [[{category: 'A', basis: 'amount', amount: -1}], /nominal/], [[{category: 'A', basis: 'percent', percent_bp: 50001}], /persentase/],
  [[{category: '', basis: 'amount', amount: 1}], /nama kategori/], ['x', /tidak valid/], [[{category: 'A', basis: 'zzz'}], /tidak valid/],
  [Array.from({length: 41}, (_, i) => ({category: 'K' + i, basis: 'amount', amount: 1})), /Maksimal 40/],
]) await assert.rejects(api('budget/save', {...base, items}), pattern);
await assert.rejects(api('budget/save', {...base, month: '2026-13', items: []}), /bulan/);
await assert.rejects(api('budget/save', {...base, income: 0, items: []}), /pemasukan/);
await refreshPage(); assert.equal(state.budget.plan.items.length, 2, 'penolakan tidak mengubah rencana');

// 5. Key Gemini: wajib ada, terenkripsi, tidak pernah kembali ke browser.
await assert.rejects(api('budget/advice', {month: '2026-12'}), /API key Gemini belum diisi/);
await assert.rejects(api('gemini/save', {api_key: 'pendek', model: ''}), /Format API key/);
const key = 'AQ.' + randomBytes(20).toString('hex');
await assert.rejects(api('gemini/save', {api_key: key, model: '../x'}), /Nama model/);
await api('gemini/save', {api_key: key, model: ''});
state.settings = await api('settings/get');
assert.ok(!JSON.stringify(state.settings).includes(key)); assert.ok(!geminiSettingsMarkup().includes(key));
assert.equal(state.settings.gemini.key_hint, '••••••••' + key.slice(-4));
assert.match(await db(`echo $pdo->query("SELECT setting_value FROM app_settings WHERE setting_key='gemini_api_key'")->fetchColumn();`), /^enc:v1:/);

// 6. Saran: payload minim data pribadi, hasil diperiksa ulang.
const reply = (value, status = 200) => php.writeFile('/www/gemini-reply.json', JSON.stringify({status, error: '', body: JSON.stringify(value)}));
const completed = (data) => ({status: 'completed', steps: [{type: 'thought', content: [{type: 'text', text: '{"bukan":"jawaban"}'}]}, {type: 'model_output', content: [{type: 'text', text: JSON.stringify(data)}]}]});
const button = {innerHTML: '', textContent: ''};
// Kandidat: 0 Tagihan, 1 Kesehatan keluarga, 2 Kesehatan (terpakai 450rb), 3 Transportasi (terpakai 100rb)
reply(completed({summary: 'Cukup <b>aman</b>', tips: ['Catat harian', ['x']], items: [
  {id: 0, amount: 4000000, reason: 'Pangkas'}, {id: 0, amount: 1, reason: 'duplikat'}, {id: 2, amount: 100000, reason: 'Kecilkan'}, {id: 999, amount: 5, reason: 'ngarang'}, {id: 3, amount: '7', reason: 'bukan angka'},
]}));
await requestBudgetAdvice(button);
const sent = JSON.parse(php.readFileAsText('/www/gemini-request.json'));
assert.equal(sent.key, key); assert.equal(sent.payload.model, 'gemini-helium'); assert.equal(sent.payload.store, false);
for (const secret of ['JudulRahasia', 'CatatanRahasia', 'Aldi', 'ALDI', key]) assert.ok(!JSON.stringify(sent.payload).includes(secret), secret);
const sentData = JSON.parse(sent.payload.input.replace(/^[^{]*/, ''));
assert.deepEqual(sentData.categories.slice(0, 4).map((row) => [row.id, row.category, row.planned, row.spent_this_month]), [[0, 'Tagihan', 9000000, 0], [1, 'Kesehatan keluarga', 1000000, 0], [2, 'Kesehatan', null, 450000], [3, 'Transportasi', null, 100000]]);
assert.equal(sentData.categories[0].average_per_month, 1650000);
const advice = state.budget.advice;
assert.deepEqual(plain(advice.items.map((item) => [item.category, item.amount])), [['Tagihan', 4000000], ['Kesehatan keluarga', 1000000], ['Kesehatan', 450000], ['Transportasi', 100000]]);
assert.equal(advice.total, 5550000); assert.equal(advice.fits_income, true); assert.equal(advice.stale, false);
assert.deepEqual(plain(advice.tips), ['Catat harian']);
assert.ok(budgetMarkup().includes('Cukup &lt;b&gt;aman&lt;/b&gt;')); assert.ok(!budgetMarkup().includes('<b>aman</b>'));

// Menerapkan saran hanya mengubah draf; tersimpan setelah pengguna menekan Simpan.
applyBudgetAdvice(); assert.ok(state.budgetDraft.dirty); assert.equal(budgetTotals().planned, 5550000);
assert.equal((await api('budget&month=2026-12')).plan.items.length, 2);
await saveBudget(); await refreshPage();
assert.equal(state.budget.plan.items.length, 4); assert.ok(budgetMarkup().includes('Rencana sudah sama dengan saran ini'));
type('amount', 0, '3.000.000'); await saveBudget(); await refreshPage();
assert.equal(state.budget.advice.stale, true); assert.ok(budgetMarkup().includes('sebelum rencana terakhir diubah'));

// 7. Usulan AI yang melebihi pemasukan ditandai, bukan dipercaya begitu saja.
reply(completed({summary: 'x', tips: [], items: [{id: 0, amount: 9000000, reason: 'x'}]}));
await requestBudgetAdvice(button);
assert.equal(state.budget.advice.fits_income, false); assert.ok(budgetMarkup().includes('masih melebihi pemasukan'));

// 8. Kegagalan Gemini: pesan jelas, saran & rencana lama tetap ada.
const before = JSON.stringify(state.budget.advice);
for (const [value, status, pattern] of [
  [{error: {code: 'authentication', message: 'bad'}}, 401, /ditolak/], [{error: {code: 'invalid_request', message: 'API key not valid'}}, 400, /ditolak/],
  [{error: {code: 'quota_exceeded', message: 'x'}}, 429, /Kuota harian/], [{error: {code: 'model_not_found', message: 'x'}}, 404, /gemini-helium/], [{}, 503, /sibuk/],
  [{status: 'incomplete', steps: []}, 200, /tidak lengkap/], [completed({items: []}), 200, /tidak lengkap/],
]) { reply(value, status); await requestBudgetAdvice(button); assert.match(toasts.at(-1)[0], pattern); }
assert.equal(JSON.stringify(state.budget.advice), before);
// Sudah 9 permintaan; ke-10 masih boleh, ke-11 ditolak.
await requestBudgetAdvice(button); assert.match(toasts.at(-1)[0], /tidak lengkap/);
await requestBudgetAdvice(button); assert.match(toasts.at(-1)[0], /Batas 10 permintaan/);

// 9. Bulan berikutnya dapat menyalin rencana; anggota hanya bisa melihat.
state.budgetMonth = '2027-01'; state.budget = null; state.budgetDraft = null; await refreshPage();
assert.ok(budgetMarkup().includes('Salin rencana bulan lalu')); fillBudget('previous'); assert.equal(state.budgetDraft.items.length, 4); assert.equal(state.budgetDraft.income, 8000001);
await api('gemini/delete', {}); assert.equal((await api('settings/get')).gemini.configured, false);
assert.match(await db(`echo implode(',', app_database_tables());`), /budget_plans,budget_items/);
await login('rina');
state.budgetMonth = '2026-12'; state.budgetDraft = null; await refreshPage();
assert.equal(state.budget.can_edit, false);
assert.ok(!budgetMarkup().includes('data-form="budget"') && !budgetMarkup().includes('data-action="budget-'));
for (const [action, data] of [['budget/save', {...base, items: []}], ['budget/advice', {month: '2026-12'}], ['gemini/save', {api_key: key}], ['gemini/delete', {}]]) await assert.rejects(api(action, data), /admin/i);
assert.equal((await api('settings/get')).gemini, null);

console.log('Budget passed: rupiah/percent input, server-side totals, over-income guard, history, validation, encrypted key, minimal Gemini payload, advice re-checking, errors, rate limit, member read-only.');
