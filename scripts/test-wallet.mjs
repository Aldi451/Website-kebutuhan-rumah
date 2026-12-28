import fs from 'node:fs';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {loadPHPRuntime,PHP,PHPRequestHandler} from '@php-wasm/universal';
import {getPHPLoaderModule} from '@php-wasm/node-8-2';
const php = new PHP(await loadPHPRuntime(await getPHPLoaderModule()));
php.mkdirTree('/www/includes'); php.mkdirTree('/www/storage');
for (const f of ['api.php', 'includes/app.php', 'includes/security.php', 'includes/totp.php', 'includes/wa.php', 'includes/google-calendar.php', 'includes/budget.php']) php.writeFile('/www/' + f, fs.readFileSync(f));
const password = randomBytes(16).toString('hex');
php.writeFile('/www/config.php', `<?php return ['dsn'=>'sqlite:/www/storage/test.sqlite','admin_bootstrap_password'=>'${password}'];`);
const handler = new PHPRequestHandler({php, documentRoot: '/www', absoluteUrl: 'http://localhost:8080', cookieStore: false});
let cookie = '', csrf = '';
async function request(action, data) {
  const res = await handler.request({url: '/api.php?action=' + action, method: data ? 'POST' : 'GET', headers: {cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf}, ...(data ? {body: new TextEncoder().encode(JSON.stringify(data))} : {})});
  for (const c of res.headers['set-cookie'] || []) if (c.startsWith('rumahku_session=')) cookie = c.split(';')[0];
  const json = JSON.parse(res.text);
  if (json.csrf) csrf = json.csrf;
  return {status: res.httpStatusCode, ...json};
}
assert.equal((await request('csrf')).status, 200);
assert.equal((await request('login', {username: 'ALDI', password})).status, 200);

// Fitur wallet dimulai bulan ini (bulan berjalan di server). Bulan lalu
// adalah periode sebelum fitur dan harus diabaikan untuk Mutasi Cash.
const serverRun = await php.run({code: `<?php require '/www/includes/app.php'; $pdo = app_db(); echo json_encode(['month' => date('Y-m'), 'start' => app_wallet_start_month($pdo)]);`});
const serverNow = JSON.parse(serverRun.text);
const month = serverNow.month;
assert.equal(serverNow.start, month + '-01', 'bulan awal fitur adalah bulan berjalan saat migrasi pertama berjalan');
const [startYear, startMonthNum] = month.split('-').map(Number);
const prevDate = new Date(Date.UTC(startYear, startMonthNum - 2, 15));
const prevMonth = `${prevDate.getUTCFullYear()}-${String(prevDate.getUTCMonth() + 1).padStart(2, '0')}`;

const bankList = async (m = month) => (await request(`transactions&month=${m}&account=bank`)).transactions;
const cashList = async (m = month) => (await request(`transactions&month=${m}&account=cash`)).transactions;
const dashboard = async () => (await request(`dashboard&month=${month}`)).summary;

// Uang masuk bank biasa.
let r = await request('transaction/create', {kind: 'income', account: 'bank', title: 'Gaji', category: 'Gaji', amount: 1000000, date: `${month}-05`});
assert.equal(r.status, 200, r.message);
assert.equal(r.is_transfer, false);

// Akun tak dikenal ditolak.
assert.equal((await request('transaction/create', {kind: 'income', account: 'ewallet', title: 'X', category: 'Gaji', amount: 1, date: `${month}-05`})).status, 422);
assert.equal((await request(`transactions&month=${month}&account=ewallet`)).status, 422);

// Tarik tunai dari bank: bank berkurang, cash bertambah, bukan pengeluaran.
r = await request('transaction/create', {kind: 'expense', account: 'bank', title: 'Tarik tunai ATM', category: 'tarik tunai', amount: 200000, date: `${month}-06`});
assert.equal(r.status, 200, r.message);
assert.equal(r.is_transfer, true);
assert.equal(r.transfer_to, 'cash');
assert.match(r.message, /Mutasi Cash bertambah/);

let bank = await request(`transactions&month=${month}&account=bank`);
assert.equal(bank.summary.balance, 800000);
assert.equal(bank.summary.income, 1000000);
assert.equal(bank.summary.expense, 0, 'tarik tunai bukan pengeluaran nyata');
assert.equal(bank.summary.transfer_out, 200000);
assert.equal(bank.wallet_start_month, month + '-01');
assert.equal(bank.wallets.cash.balance, 200000);

let cash = await request(`transactions&month=${month}&account=cash`);
assert.equal(cash.transactions.length, 1);
assert.equal(cash.transactions[0].kind, 'income');
assert.equal(cash.transactions[0].category, 'Tarik tunai');
assert.equal(cash.transactions[0].account, 'cash');
assert.equal(cash.transactions[0].is_transfer, true);
assert.equal(cash.summary.balance, 200000);
assert.equal(cash.summary.income, 0, 'pasangan tarik tunai bukan pemasukan nyata');
assert.equal(cash.summary.transfer_in, 200000);

let dash = await dashboard();
assert.equal(dash.bank_balance, 800000);
assert.equal(dash.cash_balance, 200000);
assert.equal(dash.balance, 1000000);
assert.equal(dash.income, 1000000);
assert.equal(dash.expense, 0);
assert.equal(dash.wallet_start_month, month + '-01');
const chartRow = (await request(`dashboard&month=${month}`)).chart.find((c) => c.month === month);
assert.equal(chartRow.income, 1000000);
assert.equal(chartRow.expense, 0);

// Pengeluaran cash nyata mengurangi saldo cash dan terhitung sebagai pengeluaran.
assert.equal((await request('transaction/create', {kind: 'expense', account: 'cash', title: 'Belanja sayur', category: 'Belanja bulanan', amount: 50000, date: `${month}-07`})).status, 200);
dash = await dashboard();
assert.equal(dash.cash_balance, 150000);
assert.equal(dash.expense, 50000);

// Setor tunai dari cash: cash berkurang, bank bertambah.
r = await request('transaction/create', {kind: 'expense', account: 'cash', title: 'Setor ke bank', category: 'Setor tunai', amount: 30000, date: `${month}-08`});
assert.equal(r.is_transfer, true);
assert.equal(r.transfer_to, 'bank');
dash = await dashboard();
assert.equal(dash.bank_balance, 830000);
assert.equal(dash.cash_balance, 120000);
assert.equal(dash.expense, 50000, 'setor tunai bukan pengeluaran nyata');

// Mengubah nominal tarik tunai menyinkronkan pasangannya di cash.
const tarikRow = (await bankList()).find((t) => t.title === 'Tarik tunai ATM');
assert.ok(tarikRow);
r = await request('transaction/update', {id: tarikRow.id, kind: tarikRow.kind, account: 'bank', title: tarikRow.title, category: tarikRow.category, amount: 250000, date: tarikRow.transaction_date, note: tarikRow.note || ''});
assert.equal(r.status, 200, r.message);
assert.match(r.message, /Pasangan Mutasi Cash ikut diperbarui/);
dash = await dashboard();
assert.equal(dash.bank_balance, 780000);
assert.equal(dash.cash_balance, 170000);
const mirror = (await cashList()).find((t) => t.category === 'Tarik tunai');
assert.equal(mirror.amount, 250000);

// Mengubah kategori menjauh dari tarik tunai melepas pasangan.
r = await request('transaction/update', {id: tarikRow.id, kind: 'expense', account: 'bank', title: tarikRow.title, category: 'Transportasi', amount: 250000, date: tarikRow.transaction_date, note: ''});
assert.equal(r.status, 200, r.message);
assert.match(r.message, /transfernya dilepas/);
assert.equal((await cashList()).some((t) => t.category === 'Tarik tunai'), false);
dash = await dashboard();
assert.equal(dash.expense, 50000 + 250000);

// Menghapus satu sisi transfer menghapus pasangannya juga.
assert.equal((await request('transaction/create', {kind: 'expense', account: 'bank', title: 'Tarik kecil', category: 'Tarik tunai', amount: 10000, date: `${month}-09`})).status, 200);
const beforeDelete = await dashboard();
const smallRow = (await bankList()).find((t) => t.title === 'Tarik kecil');
assert.ok(smallRow);
r = await request('transaction/delete', {id: smallRow.id});
assert.equal(r.status, 200, r.message);
assert.equal(r.deleted_pair, true);
assert.equal((await bankList()).some((t) => t.title === 'Tarik kecil'), false);
assert.equal((await cashList()).some((t) => t.title === 'Tarik kecil'), false);
const afterDelete = await dashboard();
assert.equal(afterDelete.bank_balance, beforeDelete.bank_balance + 10000);
assert.equal(afterDelete.cash_balance, beforeDelete.cash_balance - 10000);

// Import: baris tarik tunai bank membuat pasangan cash.
r = await request('transactions/import', {rows: [{kind: 'expense', account: 'bank', title: 'Tarik impor', category: 'Tarik tunai', amount: 15000, date: `${month}-10`, note: '', source_row: 2}]});
assert.equal(r.status, 200, r.message);
assert.equal(r.imported, 1);
assert.equal(r.transfers, 1);
assert.ok((await cashList()).some((t) => t.title === 'Tarik impor' && t.amount === 15000));

// Tanpa parameter account, endpoint lama tetap berarti Mutasi Bank.
const legacyDefault = await request(`transactions&month=${month}`);
assert.equal(legacyDefault.account, 'bank');

/* Batasan bulan awal: bulan lalu diabaikan untuk Mutasi Cash. */
r = await request('transaction/create', {kind: 'expense', account: 'bank', title: 'Tarik bulan lalu', category: 'Tarik tunai', amount: 40000, date: `${prevMonth}-10`});
assert.equal(r.status, 200, r.message);
assert.equal(r.is_transfer, false, 'tarik tunai sebelum bulan awal fitur tidak membuat pasangan cash');
let prevCash = await request(`transactions&month=${prevMonth}&account=cash`);
assert.equal(prevCash.transactions.length, 0);
assert.equal(prevCash.summary.balance, 0);
let prevBank = await request(`transactions&month=${prevMonth}&account=bank`);
assert.equal(prevBank.summary.expense, 40000, 'tarik tunai bulan lalu tetap tercatat biasa di bank');
assert.equal(prevBank.summary.transfer_out, 0);

// Memindahkan tanggal pasangan ke sebelum bulan awal melepas pasangan.
assert.equal((await request('transaction/create', {kind: 'expense', account: 'bank', title: 'Tarik pindah bulan', category: 'Tarik tunai', amount: 5000, date: `${month}-09`})).status, 200);
const movedRow = (await bankList()).find((t) => t.title === 'Tarik pindah bulan');
assert.ok(movedRow);
r = await request('transaction/update', {id: movedRow.id, kind: 'expense', account: 'bank', title: movedRow.title, category: 'Tarik tunai', amount: 5000, date: `${prevMonth}-09`, note: ''});
assert.equal(r.status, 200, r.message);
assert.match(r.message, /transfernya dilepas/);
assert.equal((await cashList()).some((t) => t.title === 'Tarik pindah bulan'), false);
assert.ok((await bankList(prevMonth)).some((t) => t.title === 'Tarik pindah bulan'));

// Migrasi data lama terbatas sejak bulan awal: tarik tunai bulan lalu
// tidak diberi pasangan, tarik tunai bulan ini tetap diberi pasangan.
const run = await php.run({code: `<?php require '/www/includes/app.php'; $pdo = app_db();
$q = $pdo->prepare("INSERT INTO transactions (kind,title,category,amount,transaction_date,user_id,created_at) VALUES ('expense','Legacy bulan lalu','tarik tunai',75000,'${prevMonth}-03',1,'${prevMonth}-03 00:00:00'),('expense','Legacy bulan ini','tarik tunai',60000,'${month}-03',1,'${month}-03 00:00:00')");
$q->execute();
$pdo->exec("DELETE FROM app_settings WHERE setting_key IN ('wallet_transfers_migrated_v1','wallet_start_migrated_v2')");
app_migrate_wallet_transfers($pdo);
echo json_encode($pdo->query("SELECT title,account,kind,amount,transfer_id FROM transactions WHERE title LIKE 'Legacy bulan%' OR title='Tarik bulan lalu' ORDER BY id")->fetchAll());`});
const legacyRows = JSON.parse(run.text);
const legacyPrev = legacyRows.filter((row) => row.title === 'Legacy bulan lalu');
assert.equal(legacyPrev.length, 1, 'tarik tunai bulan lalu tidak dibuatkan pasangan cash');
assert.ok(!legacyPrev[0].transfer_id);
const legacyCurr = legacyRows.filter((row) => row.title === 'Legacy bulan ini');
assert.equal(legacyCurr.length, 2, 'tarik tunai sejak bulan awal fitur tetap diberi pasangan cash');
assert.ok(legacyCurr[0].transfer_id && legacyCurr[0].transfer_id === legacyCurr[1].transfer_id);
assert.equal(legacyCurr[1].account, 'cash');
const backdated = legacyRows.filter((row) => row.title === 'Tarik bulan lalu');
assert.equal(backdated.length, 1);
assert.ok(!backdated[0].transfer_id);
prevCash = await request(`transactions&month=${prevMonth}&account=cash`);
assert.equal(prevCash.transactions.length, 0, 'bulan lalu tetap kosong di Mutasi Cash setelah migrasi');
assert.equal(prevCash.summary.balance, 0);

console.log('Wallet passed: tarik tunai bank->cash & setor tunai cash->bank, balances, real income/expense exclusion, pair sync on update, pair break/delete, import mirror, legacy migration limited to start month, backdated pre-start transactions ignored for cash.');
