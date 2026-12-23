import fs from 'node:fs';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { loadPHPRuntime, PHP, PHPRequestHandler } from '@php-wasm/universal';
import { getPHPLoaderModule } from '@php-wasm/node-8-2';

const php = new PHP(await loadPHPRuntime(await getPHPLoaderModule()));
php.mkdirTree('/www/includes');
php.mkdirTree('/www/storage');
for (const file of [
  'api.php',
  'index.php',
  'includes/app.php',
  'includes/security.php',
  'includes/totp.php',
  'includes/wa.php',
  'includes/google-calendar.php',
  'includes/budget.php',
]) {
  php.writeFile('/www/' + file, fs.readFileSync(file));
}

const adminPassword = 'StrongAdmin#Pass2026';
const encKey = randomBytes(32).toString('hex');
php.writeFile(
  '/www/config.php',
  `<?php return [
    'dsn' => 'sqlite:/www/storage/totp-test.sqlite',
    'admin_bootstrap_password' => '${adminPassword}',
    'app_encryption_key' => 'hex:${encKey}',
  ];`
);

// 1. Verify display_errors=0, RFC 6238 vectors, and ISO/IEC 18004 QR SVG generation
const unitRes = await php.run({
  code: `<?php
require '/www/includes/app.php';
$pdo = app_db();

// Check display_errors is strictly disabled
assert(ini_get('display_errors') === '0', 'display_errors must be 0');
assert(ini_get('display_startup_errors') === '0', 'display_startup_errors must be 0');

// RFC 6238 Appendix B SHA-1 test vectors (6-digit truncation of standard 8-digit vectors)
$rfcSecret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'; // ASCII "12345678901234567890"
$vectors = [
    59 => '287082',
    1111111109 => '081804',
    1111111111 => '050471',
    1234567890 => '005924',
    2000000000 => '279037',
];
foreach ($vectors as $ts => $expected) {
    $actual = app_totp_at($rfcSecret, $ts);
    if ($actual !== $expected) {
        throw new RuntimeException("RFC 6238 mismatch at {$ts}: got {$actual}, expected {$expected}");
    }
}

// QR Code SVG sanity check
$uri = app_totp_otpauth_uri('admin', app_totp_generate_secret(), 'Rumahku');
$qr = app_qr_svg_data_uri($uri);
if (!str_starts_with($qr, 'data:image/svg+xml;base64,')) {
    throw new RuntimeException('QR SVG data URI invalid');
}
$svg = base64_decode(substr($qr, strlen('data:image/svg+xml;base64,')), true);
if (!is_string($svg) || !str_contains($svg, '<svg ') || !str_contains($svg, '<path d="M')) {
    throw new RuntimeException('Decoded QR SVG missing vector paths');
}

echo 'UNIT_OK';
`,
});
assert.equal(unitRes.text.trim(), 'UNIT_OK', `PHP unit checks failed: ${unitRes.errors || unitRes.text}`);

const handler = new PHPRequestHandler({
  php,
  documentRoot: '/www',
  absoluteUrl: 'http://localhost:8080',
  cookieStore: false,
});

let cookie = '';
let csrf = '';

function captureCookies(headers) {
  const setCookies = headers['set-cookie'] || [];
  const jar = new Map();
  for (const part of cookie.split(';').map((s) => s.trim()).filter(Boolean)) {
    const eq = part.indexOf('=');
    if (eq > 0) jar.set(part.slice(0, eq), part.slice(eq + 1));
  }
  for (const raw of setCookies) {
    const first = raw.split(';')[0];
    const eq = first.indexOf('=');
    if (eq > 0) jar.set(first.slice(0, eq).trim(), first.slice(eq + 1).trim());
  }
  cookie = Array.from(jar.entries()).map(([k, v]) => `${k}=${v}`).join('; ');
}

async function req(url, method = 'GET', bodyObj = null, customHeaders = {}) {
  const r = await handler.request({
    url,
    method,
    headers: {
      cookie,
      ...(bodyObj !== null ? { 'Content-Type': 'application/json' } : {}),
      ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
      ...customHeaders,
    },
    body: bodyObj !== null ? new TextEncoder().encode(JSON.stringify(bodyObj)) : undefined,
  });
  captureCookies(r.headers);
  // Ensure NO PHP warnings/notices/paths ever leak in any HTTP response
  assert.ok(!/Warning:|Notice:|Fatal error:|Array to string conversion/i.test(r.text), `PHP error leaked in ${url}: ${r.text}`);
  let json = null;
  try {
    json = JSON.parse(r.text);
  } catch {
    json = null;
  }
  if (json && json.csrf) csrf = json.csrf;
  return { status: r.httpStatusCode, text: r.text, json };
}

// Initialize CSRF session
const initCsrf = await req('/api.php?action=csrf');
assert.equal(initCsrf.status, 200);
assert.ok(csrf.length >= 32);

// 2. Test Array / Type-Confusion Attacks on GET & JSON body
const badActionArr = await req('/api.php?action[]=login');
assert.equal(badActionArr.status, 400);
assert.equal(badActionArr.json?.ok, false);

const badCsrfArr = await req('/api.php?action=login', 'POST', { username: 'admin', password: 'x', _csrf: ['array'] }, { 'X-CSRF-Token': '' });
assert.equal(badCsrfArr.status, 419);

const badLoginArr = await req('/api.php?action=login', 'POST', { username: ['admin'], password: ['pass'] });
assert.equal(badLoginArr.status, 422);

// 3. Test Classic SQL Injection Login Bypass Payloads (from Reel @ramahmdr)
for (const sqli of ["' OR '1'='1", "admin'--", "' OR 1=1#", "\" OR \"\"=\"", "admin' UNION SELECT 1,'admin','Admin','x','admin'--"]) {
  const res = await req('/api.php?action=login', 'POST', { username: sqli, password: sqli });
  assert.ok([401, 422].includes(res.status), `SQLi payload must be rejected (401/422), got ${res.status} for: ${sqli}`);
  assert.equal(res.json?.ok, false);
}
// Reset IP brute-force counter after intentional SQLi fuzzing before testing normal login flows
await php.run({ code: `<?php require '/www/includes/app.php'; app_db()->exec('DELETE FROM security_login_limits');` });

// 4. Normal login before 2FA is enabled
const login1 = await req('/api.php?action=login', 'POST', { username: 'ALDI', password: adminPassword });
assert.equal(login1.status, 200);
assert.equal(login1.json?.ok, true);
assert.equal(login1.json?.user?.totp_enabled, false);

// Array parameter on authenticated GET endpoint must also cleanly return 400 with zero warnings
const badMonthArr = await req('/api.php?action=dashboard&month[]=2026-11');
assert.equal(badMonthArr.status, 400);

// Array fields on authenticated POST endpoint must cleanly return 422 with zero warnings
const badTxArr = await req('/api.php?action=transaction/create', 'POST', {
  kind: ['expense'],
  title: ['Makan'],
  category: ['Dapur'],
  amount: 10000,
  date: ['2026-11-24'],
});
assert.equal(badTxArr.status, 422);

// 5. Setup & Enable 2FA
const wrongPassSetup = await req('/api.php?action=2fa/setup', 'POST', { current_password: 'WrongPassword123' });
assert.equal(wrongPassSetup.status, 422);

const setupRes = await req('/api.php?action=2fa/setup', 'POST', { current_password: adminPassword });
assert.equal(setupRes.status, 200);
assert.ok(setupRes.json?.secret?.length >= 32);
assert.ok(setupRes.json?.qr_svg?.startsWith('data:image/svg+xml;base64,'));

const totpSecret = setupRes.json.secret;

// Wrong OTP during enable must fail
const badEnable = await req('/api.php?action=2fa/enable', 'POST', { code: '000000' });
// (Unless by 1-in-1,000,000 chance 000000 is the live code; compute real code first!)
const codeRes = await php.run({
  code: `<?php require '/www/includes/totp.php'; echo json_encode([
    'now' => app_totp_at('${totpSecret}'),
    'prev' => app_totp_at('${totpSecret}', time() - 30),
  ]);`,
});
const liveCodes = JSON.parse(codeRes.text);
if (liveCodes.now !== '000000' && liveCodes.prev !== '000000') {
  assert.equal(badEnable.status, 422);
}

const enableRes = await req('/api.php?action=2fa/enable', 'POST', { code: liveCodes.now });
assert.equal(enableRes.status, 200);
assert.equal(enableRes.json?.backup_codes?.length, 8);
const backupCodes = enableRes.json.backup_codes;

// Verify TOTP secret is encrypted at rest in SQLite with AEAD enc:v1:
const dbSecretCheck = await php.run({
  code: `<?php require '/www/includes/app.php'; echo app_db()->query("SELECT totp_secret FROM users WHERE username = 'ALDI'")->fetchColumn();`,
});
assert.ok(dbSecretCheck.text.startsWith('enc:v1:'), `Expected AEAD encrypted totp_secret, got: ${dbSecretCheck.text}`);

// 6. Logout & test two-step login with 2FA
await req('/api.php?action=logout', 'POST', {});

const step1 = await req('/api.php?action=login', 'POST', { username: 'ALDI', password: adminPassword });
assert.equal(step1.status, 200);
assert.equal(step1.json?.requires_2fa, true);
assert.equal(step1.json?.user, undefined);

// Must NOT be authenticated yet before step 2!
const prematureMe = await req('/api.php?action=me');
assert.equal(prematureMe.status, 401);

// Replay of the exact same time-slice code used during 2fa/enable must be rejected!
const replayAttempt = await req('/api.php?action=login/2fa', 'POST', { code: liveCodes.now });
assert.equal(replayAttempt.status, 401);

// Valid adjacent window slice (-30s, still within ±1 window and unused!) succeeds:
const validStep2 = await req('/api.php?action=login/2fa', 'POST', { code: liveCodes.prev });
assert.equal(validStep2.status, 200);
assert.equal(validStep2.json?.user?.username, 'ALDI');
assert.equal(validStep2.json?.user?.totp_enabled, true);

// Authenticated now!
const authedMe = await req('/api.php?action=me');
assert.equal(authedMe.status, 200);

// 7. Logout & test one-time Backup Recovery Code login + single-use burn
await req('/api.php?action=logout', 'POST', {});
const step1b = await req('/api.php?action=login', 'POST', { username: 'ALDI', password: adminPassword });
assert.equal(step1b.json?.requires_2fa, true);

const recoveryLogin = await req('/api.php?action=login/2fa', 'POST', { code: backupCodes[0] });
assert.equal(recoveryLogin.status, 200);
assert.equal(recoveryLogin.json?.used_backup_code, true);
assert.equal(recoveryLogin.json?.backup_remaining, 7);

// Re-using the burned backup code must fail!
await req('/api.php?action=logout', 'POST', {});
await req('/api.php?action=login', 'POST', { username: 'ALDI', password: adminPassword });
const burnedAttempt = await req('/api.php?action=login/2fa', 'POST', { code: backupCodes[0] });
assert.equal(burnedAttempt.status, 401);

// Login with second backup code, then disable 2FA
const recoveryLogin2 = await req('/api.php?action=login/2fa', 'POST', { code: backupCodes[1] });
assert.equal(recoveryLogin2.status, 200);
assert.equal(recoveryLogin2.json?.backup_remaining, 6);

const disableRes = await req('/api.php?action=2fa/disable', 'POST', {
  current_password: adminPassword,
  code: backupCodes[2],
});
assert.equal(disableRes.status, 200);

// After disabling, login returns directly without requires_2fa
await req('/api.php?action=logout', 'POST', {});
const directLogin = await req('/api.php?action=login', 'POST', { username: 'ALDI', password: adminPassword });
assert.equal(directLogin.status, 200);
assert.equal(directLogin.json?.requires_2fa, undefined);
assert.equal(directLogin.json?.user?.totp_enabled, false);

console.log('All TOTP 2FA, SQLi login-bypass, display_errors, and array type-confusion tests passed!');
