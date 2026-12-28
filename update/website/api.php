<?php
declare(strict_types=1);

require_once __DIR__ . '/includes/app.php';
require_once __DIR__ . '/includes/google-calendar.php';
require_once __DIR__ . '/includes/budget.php';
app_allow_methods(['GET', 'POST']);
app_start_session();

$method = strtoupper(app_scalar_string($_SERVER['REQUEST_METHOD'] ?? 'GET', 'GET'));
foreach ($_GET as $getKey => $getVal) {
    if (!is_scalar($getVal) && $getVal !== null) {
        app_json(['ok' => false, 'message' => 'Format parameter URL tidak valid.'], 400);
    }
}
$action = trim(app_scalar_string($_GET['action'] ?? ''));
$input = [];
if ($action === 'csrf' && $method === 'GET') {
    app_json(['ok' => true, 'csrf' => $_SESSION['csrf_token']]);
}

if ($method !== 'GET') {
    $maxBody = 12 * 1024 * 1024;
    if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > $maxBody) app_json(['ok' => false, 'message' => 'Permintaan terlalu besar.'], 413);
    $raw = file_get_contents('php://input', false, null, 0, $maxBody + 1);
    if (is_string($raw) && strlen($raw) > $maxBody) app_json(['ok' => false, 'message' => 'Permintaan terlalu besar.'], 413);
    $decoded = json_decode($raw === false ? '' : $raw, true);
    if (is_array($decoded)) {
        $input = $decoded;
    } elseif (isset($_POST) && is_array($_POST)) {
        $input = $_POST;
    }

    $givenToken = app_scalar_string($_SERVER['HTTP_X_CSRF_TOKEN'] ?? $input['_csrf'] ?? '');
    if (!isset($_SESSION['csrf_token']) || $givenToken === '' || !hash_equals((string) $_SESSION['csrf_token'], $givenToken)) {
        app_json(['ok' => false, 'message' => 'Permintaan kedaluwarsa. Muat ulang halaman lalu coba lagi.'], 419);
    }
}

try {
    $pdo = app_db();
    $now = date('Y-m-d H:i:s');

    if ($action === 'login' && $method === 'POST') {
        if ((isset($input['username']) && !is_string($input['username'])) || (isset($input['password']) && !is_string($input['password']))) {
            app_json(['ok' => false, 'message' => 'Nama pengguna dan kata sandi wajib berupa teks.'], 422);
        }
        $username = trim(app_scalar_string($input['username'] ?? ''));
        $password = app_scalar_string($input['password'] ?? '');
        if ($username === '' || strlen($username) > 40 || $password === '' || strlen($password) > 200 || strpos($password, "\0") !== false) {
            app_json(['ok' => false, 'message' => 'Nama pengguna dan kata sandi wajib diisi.'], 422);
        }
        $query = $pdo->prepare('SELECT id, username, display_name, password_hash, role, totp_secret, totp_enabled_at FROM users WHERE LOWER(username) = LOWER(:username) LIMIT 1');
        $query->execute([':username' => $username]);
        $record = $query->fetch();
        // Key known accounts by DB ID, so collation/case aliases share one limit.
        $accountKey = $record ? 'id:' . $record['id'] : 'missing:' . strtolower($username);
        app_limit_login($pdo, $accountKey);
        // Also verify a dummy hash for unknown usernames to reduce timing enumeration.
        $validPassword = password_verify($password, (string) ($record['password_hash'] ?? '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.'));
        if (!$record || !$validPassword) {
            app_record_login_failure($pdo, $accountKey);
            app_json(['ok' => false, 'message' => 'Nama pengguna atau kata sandi kurang tepat.'], 401);
        }
        if ($record['role'] === 'admin' && password_verify('admin123', (string) $record['password_hash'])) {
            app_json(['ok' => false, 'message' => 'Password admin bawaan dinonaktifkan. Pemilik hosting perlu mengisi admin_bootstrap_password (12–72 byte) di config.php, lalu login dengan password baru.'], 403);
        }
        app_clear_login_pair($pdo, $accountKey);

        if (!empty($record['totp_enabled_at']) && !empty($record['totp_secret'])) {
            unset($_SESSION['user_id'], $_SESSION['auth_fingerprint'], $_SESSION['auth_started_at'], $_SESSION['auth_last_seen']);
            session_regenerate_id(true);
            $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
            $_SESSION['pending_2fa'] = [
                'user_id' => (int) $record['id'],
                'fingerprint' => hash('sha256', (string) $record['password_hash']),
                'expires_at' => time() + 300,
            ];
            app_json([
                'ok' => true,
                'requires_2fa' => true,
                'csrf' => $_SESSION['csrf_token'],
                'username' => $record['username'],
                'message' => 'Masukkan kode 6 digit dari aplikasi Authenticator.',
            ]);
        }

        session_regenerate_id(true);
        app_bind_auth_session((string) $record['password_hash']);
        $_SESSION['user_id'] = (int) $record['id'];
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        app_json([
            'ok' => true,
            'csrf' => $_SESSION['csrf_token'],
            'user' => ['id' => (int) $record['id'], 'username' => $record['username'], 'name' => $record['display_name'], 'role' => $record['role'], 'totp_enabled' => false],
        ]);
    }

    if ($action === 'login/2fa/cancel' && $method === 'POST') {
        unset($_SESSION['pending_2fa']);
        app_json(['ok' => true, 'csrf' => $_SESSION['csrf_token']]);
    }

    if ($action === 'login/2fa' && $method === 'POST') {
        $pending = $_SESSION['pending_2fa'] ?? null;
        if (!is_array($pending) || (int) ($pending['expires_at'] ?? 0) < time() || empty($pending['user_id'])) {
            unset($_SESSION['pending_2fa']);
            app_json(['ok' => false, 'message' => 'Sesi verifikasi 2 langkah sudah berakhir. Silakan login ulang.'], 401);
        }
        $pendingUserId = (int) $pending['user_id'];
        $query = $pdo->prepare('SELECT id, username, display_name, password_hash, role, totp_secret, totp_backup_hashes, totp_enabled_at FROM users WHERE id = :id LIMIT 1');
        $query->execute([':id' => $pendingUserId]);
        $record = $query->fetch();
        if (!$record || empty($record['totp_enabled_at']) || empty($record['totp_secret'])
            || !hash_equals(hash('sha256', (string) $record['password_hash']), (string) ($pending['fingerprint'] ?? ''))) {
            unset($_SESSION['pending_2fa']);
            app_json(['ok' => false, 'message' => 'Sesi verifikasi sudah tidak berlaku. Silakan login ulang.'], 401);
        }
        $tfaBucket = '2fa:id:' . $pendingUserId;
        app_limit_login($pdo, $tfaBucket);

        if (isset($input['code']) && !is_string($input['code'])) {
            app_json(['ok' => false, 'message' => 'Kode verifikasi wajib berupa teks.'], 422);
        }
        $code = trim(app_scalar_string($input['code'] ?? ''));
        if ($code === '' || strlen($code) > 32) {
            app_json(['ok' => false, 'message' => 'Masukkan kode 6 digit OTP atau kode pemulihan darurat.'], 422);
        }

        $plainSecret = app_totp_decrypt_for_user($pendingUserId, (string) $record['totp_secret']);
        $matchedSlice = app_totp_verify($plainSecret, $code);
        $usedBackup = false;
        $remainingBackups = null;

        if ($matchedSlice !== null) {
            if (app_notification_slot($pdo, 'totp_used:' . $pendingUserId . ':' . $matchedSlice, 1, 120, time()) > 0) {
                app_json(['ok' => false, 'message' => 'Kode OTP tersebut baru saja digunakan. Tunggu kode 6 digit berikutnya di aplikasi Authenticator.'], 401);
            }
        } else {
            $hashes = json_decode((string) ($record['totp_backup_hashes'] ?? '[]'), true);
            $consumed = app_totp_consume_backup_code($code, is_array($hashes) ? $hashes : []);
            if (!$consumed['matched']) {
                app_record_login_failure($pdo, $tfaBucket);
                app_json(['ok' => false, 'message' => 'Kode verifikasi tidak sesuai atau sudah kedaluwarsa.'], 401);
            }
            $updBackup = $pdo->prepare('UPDATE users SET totp_backup_hashes = :hashes WHERE id = :id');
            $updBackup->execute([':hashes' => json_encode($consumed['remaining']), ':id' => $pendingUserId]);
            $usedBackup = true;
            $remainingBackups = count($consumed['remaining']);
        }

        app_clear_login_pair($pdo, $tfaBucket);
        session_regenerate_id(true);
        app_bind_auth_session((string) $record['password_hash']);
        $_SESSION['user_id'] = (int) $record['id'];
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        app_json([
            'ok' => true,
            'csrf' => $_SESSION['csrf_token'],
            'used_backup_code' => $usedBackup,
            'backup_remaining' => $remainingBackups,
            'user' => ['id' => (int) $record['id'], 'username' => $record['username'], 'name' => $record['display_name'], 'role' => $record['role'], 'totp_enabled' => true],
        ]);
    }

    if ($action === 'logout' && $method === 'POST') {
        $_SESSION = [];
        session_regenerate_id(true);
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        app_json(['ok' => true, 'csrf' => $_SESSION['csrf_token']]);
    }

    if ($action === 'health' && $method === 'GET') {
        app_json(['ok' => true, 'app' => 'Keuangan rumah']);
    }

    $user = app_require_user();
    app_gc_routes($action, $method, $input, $user);
    app_budget_routes($pdo, $action, $method, $input, $user, $now);

    // Mengirim gambar bukti apa adanya (bukan JSON). Dipakai oleh <img> di halaman bukti.
    if ($action === 'attachment' && $method === 'GET') {
        $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
        if (!$id || $id < 1) {
            http_response_code(404);
            header('Content-Type: text/plain; charset=utf-8');
            echo 'Bukti tidak ditemukan.';
            exit;
        }
        $query = $pdo->prepare('SELECT mime, byte_size, image_data, file_name FROM attachments WHERE id = :id LIMIT 1');
        $query->execute([':id' => $id]);
        $record = $query->fetch();
        if (!$record) {
            http_response_code(404);
            header('Content-Type: text/plain; charset=utf-8');
            echo 'Bukti tidak ditemukan.';
            exit;
        }
        $data = $record['image_data'];
        if (is_resource($data)) {
            $data = stream_get_contents($data);
        }
        $data = (string) $data;
        if ($data === '') {
            http_response_code(404);
            header('Content-Type: text/plain; charset=utf-8');
            echo 'Isi gambar tidak tersimpan pada cadangan ini.';
            exit;
        }
        $download = (string) ($_GET['download'] ?? '') === '1';
        $allowedMimes = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif'];
        $rawMime = strtolower(trim((string) $record['mime']));
        if (isset($allowedMimes[$rawMime])) {
            $safeMime = $rawMime;
            $ext = $allowedMimes[$rawMime];
        } else {
            $safeMime = 'application/octet-stream';
            $ext = 'bin';
            $download = true;
        }
        header('Content-Type: ' . $safeMime);
        header('Content-Length: ' . strlen($data));
        header('Cache-Control: no-store, private, no-transform');
        header('X-Content-Type-Options: nosniff');
        header("Content-Security-Policy: default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox");
        header('Content-Disposition: ' . ($download ? 'attachment' : 'inline') . '; filename="bukti-' . $id . '.' . $ext . '"');
        echo $data;
        exit;
    }

    // Cadangan database dalam bentuk file .sql (khusus admin).
    if ($action === 'backup/download' && $method === 'GET') {
        app_require_admin($user);
        header('Content-Type: application/sql; charset=utf-8');
        header('Content-Disposition: attachment; filename="backup-rumah-' . date('Y-m-d-His') . '.sql"');
        header('Cache-Control: no-store, max-age=0');
        app_stream_sql_dump($pdo);
        exit;
    }

    if ($action === 'me' && $method === 'GET') {
        app_json(['ok' => true, 'user' => ['id' => $user['id'], 'username' => $user['username'], 'name' => $user['display_name'], 'role' => $user['role'], 'totp_enabled' => (bool) ($user['totp_enabled'] ?? false)], 'csrf' => $_SESSION['csrf_token']]);
    }

    if ($action === 'categories/list' && $method === 'GET') {
        app_json(['ok' => true, 'categories' => $pdo->query('SELECT id, category_type, name FROM categories ORDER BY category_type, name')->fetchAll()]);
    }

    if ($action === 'dashboard' && $method === 'GET') {
        $rawMonth = isset($_GET['month']) ? trim((string) $_GET['month']) : '';
        $month = $rawMonth !== '' ? $rawMonth : date('Y-m');
        if (!app_valid_month($month)) {
            app_json(['ok' => false, 'message' => 'Format bulan tidak valid.'], 422);
        }
        $tz = new DateTimeZone(date_default_timezone_get());
        $anchorMonth = DateTimeImmutable::createFromFormat('!Y-m-d', $month . '-01', $tz)
            ?: new DateTimeImmutable('first day of this month', $tz);
        $periodStart = $anchorMonth->format('Y-m-01');
        $periodEnd = $anchorMonth->modify('+1 month')->format('Y-m-01');

        // Transfer internal (tarik/setor tunai) punya transfer_id pada kedua
        // sisinya: dikeluarkan dari total pemasukan/pengeluaran, tetapi tetap
        // dihitung pada saldo akunnya masing-masing.
        $nonTransferSql = "(transfer_id IS NULL OR transfer_id = '')";
        $transferSql = "(transfer_id IS NOT NULL AND transfer_id <> '')";

        $openingQuery = $pdo->prepare("SELECT COALESCE(NULLIF(account, ''), 'bank') AS account, kind, COALESCE(SUM(amount), 0) AS total FROM transactions WHERE transaction_date < :start GROUP BY account, kind");
        $openingQuery->execute([':start' => $periodStart]);
        $openingWallets = ['bank' => ['income' => 0, 'expense' => 0], 'cash' => ['income' => 0, 'expense' => 0]];
        foreach ($openingQuery->fetchAll() as $row) {
            $walletKey = (string) $row['account'] === 'cash' ? 'cash' : 'bank';
            $openingWallets[$walletKey][(string) $row['kind']] = (int) $row['total'];
        }
        $openingByWallet = [];
        foreach ($openingWallets as $walletKey => $amounts) {
            $openingByWallet[$walletKey] = $amounts['income'] - $amounts['expense'];
        }
        $openingBalance = $openingByWallet['bank'] + $openingByWallet['cash'];

        // Total "nyata" periode ini (tanpa transfer) untuk kartu ringkasan & target.
        $totals = $pdo->prepare("SELECT kind, COALESCE(SUM(amount), 0) AS total FROM transactions WHERE transaction_date >= :start AND transaction_date < :end AND {$nonTransferSql} GROUP BY kind");
        $totals->execute([':start' => $periodStart, ':end' => $periodEnd]);
        $byKind = ['income' => 0, 'expense' => 0];
        foreach ($totals->fetchAll() as $row) {
            $byKind[(string) $row['kind']] = (int) $row['total'];
        }
        $periodNet = $byKind['income'] - $byKind['expense'];

        // Rincian per akun pada periode ini (nyata + transfer), untuk saldo Bank/Cash.
        $walletTotals = $pdo->prepare("SELECT COALESCE(NULLIF(account, ''), 'bank') AS account, kind, COALESCE(SUM(amount), 0) AS total, COALESCE(SUM(CASE WHEN {$transferSql} THEN amount ELSE 0 END), 0) AS transfer_total FROM transactions WHERE transaction_date >= :start AND transaction_date < :end GROUP BY account, kind");
        $walletTotals->execute([':start' => $periodStart, ':end' => $periodEnd]);
        $periodWallets = [
            'bank' => ['income' => 0, 'expense' => 0, 'transfer_in' => 0, 'transfer_out' => 0],
            'cash' => ['income' => 0, 'expense' => 0, 'transfer_in' => 0, 'transfer_out' => 0],
        ];
        foreach ($walletTotals->fetchAll() as $row) {
            $walletKey = (string) $row['account'] === 'cash' ? 'cash' : 'bank';
            $kindKey = (string) $row['kind'];
            $periodWallets[$walletKey][$kindKey] = (int) $row['total'];
            $periodWallets[$walletKey][$kindKey === 'income' ? 'transfer_in' : 'transfer_out'] = (int) $row['transfer_total'];
        }
        $wallets = [];
        foreach (['bank', 'cash'] as $walletKey) {
            $endingWallet = app_wallet_balance($pdo, $walletKey, $periodEnd);
            $wallets[$walletKey] = [
                'account' => $walletKey,
                'label' => app_wallet_account_label($walletKey),
                'balance' => $endingWallet,
                'opening_balance' => $openingByWallet[$walletKey],
                'income' => $periodWallets[$walletKey]['income'] - $periodWallets[$walletKey]['transfer_in'],
                'expense' => $periodWallets[$walletKey]['expense'] - $periodWallets[$walletKey]['transfer_out'],
                'transfer_in' => $periodWallets[$walletKey]['transfer_in'],
                'transfer_out' => $periodWallets[$walletKey]['transfer_out'],
                'period_net' => $endingWallet - $openingByWallet[$walletKey],
            ];
        }
        $endingBalance = $wallets['bank']['balance'] + $wallets['cash']['balance'];

        $all = $pdo->query("SELECT kind, COALESCE(SUM(amount), 0) AS total FROM transactions WHERE {$nonTransferSql} GROUP BY kind")->fetchAll();
        $allByKind = ['income' => 0, 'expense' => 0];
        foreach ($all as $row) {
            $allByKind[(string) $row['kind']] = (int) $row['total'];
        }
        $targetQuery = $pdo->prepare('SELECT amount FROM monthly_targets WHERE month_key = :month LIMIT 1');
        $targetQuery->execute([':month' => $month]);
        $targetValue = $targetQuery->fetchColumn();
        $target = $targetValue === false ? 0 : (int) $targetValue;

        $chart = [];
        $chartQuery = $pdo->prepare("SELECT kind, COALESCE(SUM(amount), 0) AS total FROM transactions WHERE transaction_date >= :start AND transaction_date < :end AND {$nonTransferSql} GROUP BY kind");
        for ($offset = 5; $offset >= 0; $offset--) {
            $chartDate = $offset > 0 ? $anchorMonth->modify('-' . $offset . ' months') : $anchorMonth;
            $chartMonth = $chartDate->format('Y-m');
            $chartQuery->execute([
                ':start' => $chartDate->format('Y-m-01'),
                ':end' => $chartDate->modify('+1 month')->format('Y-m-01'),
            ]);
            $values = ['income' => 0, 'expense' => 0];
            foreach ($chartQuery->fetchAll() as $row) {
                $values[(string) $row['kind']] = (int) $row['total'];
            }
            $chart[] = ['month' => $chartMonth, 'label' => $chartDate->format('M'), 'income' => $values['income'], 'expense' => $values['expense']];
        }

        $recentQuery = $pdo->prepare('SELECT t.id, t.kind, t.title, t.category, t.amount, t.transaction_date, t.note, t.user_id, t.account, t.transfer_id, u.display_name AS created_by_name FROM transactions t LEFT JOIN users u ON u.id = t.user_id WHERE t.transaction_date >= :start AND t.transaction_date < :end ORDER BY t.transaction_date DESC, t.id DESC LIMIT 7');
        $recentQuery->execute([
            ':start' => $periodStart,
            ':end' => $periodEnd,
        ]);
        $reminderQuery = $pdo->prepare("SELECT r.id, r.title, r.category, r.reminder_at, r.has_time, r.note, r.status, r.created_by, u.display_name AS created_by_name FROM reminders r LEFT JOIN users u ON u.id = r.created_by WHERE r.status = 'pending' ORDER BY r.reminder_at ASC LIMIT 4");
        $reminderQuery->execute();
        $reminderCounts = $pdo->query("SELECT status, COUNT(*) AS total FROM reminders GROUP BY status")->fetchAll();
        $counts = ['pending' => 0, 'done' => 0, 'cancel' => 0];
        foreach ($reminderCounts as $row) {
            $counts[(string) $row['status']] = (int) $row['total'];
        }

        app_json([
            'ok' => true,
            'month' => $month,
            'summary' => [
                'balance' => $endingBalance,
                'opening_balance' => $openingBalance,
                'period_net' => $periodNet,
                'bank_balance' => $wallets['bank']['balance'],
                'cash_balance' => $wallets['cash']['balance'],
                'wallet_start_month' => app_wallet_start_month($pdo),
                'wallets' => $wallets,
                'previous_month' => $anchorMonth->modify('-1 month')->format('Y-m'),
                'income' => $byKind['income'],
                'expense' => $byKind['expense'],
                'target' => $target,
                'target_progress' => $target > 0 ? min(100, (int) round($byKind['expense'] / $target * 100)) : 0,
                'all_balance' => $allByKind['income'] - $allByKind['expense'],
                'all_income' => $allByKind['income'],
                'all_expense' => $allByKind['expense'],
            ],
            'chart' => $chart,
            'transactions' => array_map('app_clean_transaction', app_attach_receipts($pdo, $recentQuery->fetchAll(), 'transaction')),
            'reminders' => array_map('app_clean_reminder', app_attach_receipts($pdo, $reminderQuery->fetchAll(), 'reminder')),
            'reminder_counts' => $counts,
        ]);
    }

    if ($action === 'transactions' && $method === 'GET') {
        $month = trim((string) ($_GET['month'] ?? date('Y-m')));
        if (!app_valid_month($month)) {
            app_json(['ok' => false, 'message' => 'Format bulan tidak valid.'], 422);
        }
        // Akun mutasi: 'bank' (Mutasi Bank) atau 'cash' (Mutasi Cash).
        // Tanpa parameter lama tetap berarti bank, sesuai data sebelum fitur ini ada.
        $account = app_wallet_normalize_account($_GET['account'] ?? null, 'bank');
        if ($account === null) {
            app_json(['ok' => false, 'message' => 'Akun mutasi tidak dikenali.'], 422);
        }
        $periodStart = $month . '-01';
        $periodEnd = (new DateTimeImmutable($periodStart))->modify('+1 month')->format('Y-m-d');
        $query = $pdo->prepare("SELECT t.id, t.kind, t.title, t.category, t.amount, t.transaction_date, t.note, t.user_id, t.created_at, t.account, t.transfer_id, u.display_name AS created_by_name FROM transactions t LEFT JOIN users u ON u.id = t.user_id WHERE SUBSTR(t.transaction_date, 1, 7) = :month AND COALESCE(NULLIF(t.account, ''), 'bank') = :account ORDER BY t.transaction_date DESC, t.id DESC LIMIT 1000");
        $query->execute([':month' => $month, ':account' => $account]);
        $targetQuery = $pdo->prepare('SELECT amount FROM monthly_targets WHERE month_key = :month LIMIT 1');
        $targetQuery->execute([':month' => $month]);
        $targetAmount = $targetQuery->fetchColumn();

        $nonTransferSql = "(transfer_id IS NULL OR transfer_id = '')";
        $transferSql = "(transfer_id IS NOT NULL AND transfer_id <> '')";
        $accountSql = "COALESCE(NULLIF(account, ''), 'bank')";

        // Total nyata akun ini pada bulan terpilih (transfer internal tidak dihitung).
        $summaryQuery = $pdo->prepare("SELECT kind, COALESCE(SUM(amount), 0) AS total FROM transactions WHERE SUBSTR(transaction_date, 1, 7) = :month AND {$accountSql} = :account AND {$nonTransferSql} GROUP BY kind");
        $summaryQuery->execute([':month' => $month, ':account' => $account]);
        $summary = ['income' => 0, 'expense' => 0];
        foreach ($summaryQuery->fetchAll() as $row) {
            $summary[(string) $row['kind']] = (int) $row['total'];
        }

        // Total gabungan kedua akun (untuk progres target pengeluaran).
        $totalQuery = $pdo->prepare("SELECT kind, COALESCE(SUM(amount), 0) AS total FROM transactions WHERE SUBSTR(transaction_date, 1, 7) = :month AND {$nonTransferSql} GROUP BY kind");
        $totalQuery->execute([':month' => $month]);
        $summaryTotal = ['income' => 0, 'expense' => 0];
        foreach ($totalQuery->fetchAll() as $row) {
            $summaryTotal[(string) $row['kind']] = (int) $row['total'];
        }

        // Transfer yang masuk/keluar dari akun ini pada bulan terpilih.
        $transferQuery = $pdo->prepare("SELECT kind, COALESCE(SUM(amount), 0) AS total FROM transactions WHERE SUBSTR(transaction_date, 1, 7) = :month AND {$accountSql} = :account AND {$transferSql} GROUP BY kind");
        $transferQuery->execute([':month' => $month, ':account' => $account]);
        $transferIn = 0;
        $transferOut = 0;
        foreach ($transferQuery->fetchAll() as $row) {
            if ((string) $row['kind'] === 'income') $transferIn = (int) $row['total'];
            elseif ((string) $row['kind'] === 'expense') $transferOut = (int) $row['total'];
        }

        $openingBalance = app_wallet_balance($pdo, $account, $periodStart);
        $endingBalance = app_wallet_balance($pdo, $account, $periodEnd);
        $summary += [
            'opening_balance' => $openingBalance,
            'balance' => $endingBalance,
            'period_net' => $endingBalance - $openingBalance,
            'net' => $summary['income'] - $summary['expense'],
            'transfer_in' => $transferIn,
            'transfer_out' => $transferOut,
        ];

        $wallets = [];
        foreach (['bank', 'cash'] as $walletKey) {
            $wallets[$walletKey] = [
                'account' => $walletKey,
                'label' => app_wallet_account_label($walletKey),
                'balance' => app_wallet_balance($pdo, $walletKey, $periodEnd),
                'opening_balance' => app_wallet_balance($pdo, $walletKey, $periodStart),
            ];
        }

        app_json([
            'ok' => true,
            'month' => $month,
            'account' => $account,
            'wallet_start_month' => app_wallet_start_month($pdo),
            'target' => $targetAmount === false ? 0 : (int) $targetAmount,
            'summary' => $summary,
            'summary_total' => $summaryTotal,
            'wallets' => $wallets,
            'transactions' => array_map('app_clean_transaction', app_attach_receipts($pdo, $query->fetchAll(), 'transaction')),
        ]);
    }

    if ($action === 'report' && $method === 'GET') {
        $period = trim((string) ($_GET['period'] ?? 'month_to_date'));
        $allowedPeriods = ['today', 'month_to_date', 'last_month_to_date', 'last_month', 'year_to_date', 'last_year_to_date', 'last_year', 'custom'];
        if (!in_array($period, $allowedPeriods, true)) {
            app_json(['ok' => false, 'message' => 'Periode laporan tidak dikenali.'], 422);
        }
        $kind = trim((string) ($_GET['kind'] ?? 'all'));
        if (!in_array($kind, ['all', 'income', 'expense'], true)) {
            app_json(['ok' => false, 'message' => 'Jenis transaksi tidak dikenali.'], 422);
        }
        $category = trim((string) ($_GET['category'] ?? ''));
        if (strlen($category) > 40) {
            app_json(['ok' => false, 'message' => 'Nama kategori terlalu panjang.'], 422);
        }
        $compare = (string) ($_GET['compare'] ?? '1') !== '0';
        $comparePeriod = trim((string) ($_GET['compare_period'] ?? 'previous'));
        $allowedComparePeriods = ['previous', 'today', 'month_to_date', 'year_to_date', 'last_month_to_date', 'last_year_to_date', 'custom'];
        if (!in_array($comparePeriod, $allowedComparePeriods, true)) {
            app_json(['ok' => false, 'message' => 'Periode pembanding tidak dikenali.'], 422);
        }
        $timezone = new DateTimeZone(date_default_timezone_get());
        $today = new DateTimeImmutable('today', $timezone);
        $anchorText = trim((string) ($_GET['anchor_date'] ?? ''));
        if ($anchorText !== '' && !app_valid_date($anchorText)) {
            app_json(['ok' => false, 'message' => 'Tanggal acuan laporan tidak valid.'], 422);
        }
        $anchorDate = $anchorText !== '' ? new DateTimeImmutable($anchorText, $timezone) : $today;
        $year = (int) $today->format('Y');
        $currentStart = $today;
        $currentEnd = $today->modify('+1 day');
        $comparisonStart = null;
        $comparisonEnd = null;
        $periodLabel = '';
        $comparisonLabel = '';

        if ($period === 'today') {
            $comparisonStart = $today->modify('-1 day');
            $comparisonEnd = $today;
            $periodLabel = 'Hari ini';
            $comparisonLabel = 'Kemarin';
        } elseif ($period === 'month_to_date') {
            $currentStart = $today->modify('first day of this month');
            $currentEnd = $today->modify('+1 day');
            $comparisonStart = $currentStart->modify('-1 month');
            $comparisonDay = min((int) $today->format('j'), (int) $comparisonStart->format('t'));
            $comparisonEnd = $comparisonStart->setDate(
                (int) $comparisonStart->format('Y'),
                (int) $comparisonStart->format('n'),
                $comparisonDay
            )->modify('+1 day');
            $periodLabel = 'Bulan ini sampai hari ini';
            $comparisonLabel = 'Bulan lalu sampai tanggal yang sepadan';
        } elseif ($period === 'last_month_to_date') {
            $currentStart = $today->modify('first day of last month');
            $currentDay = min((int) $today->format('j'), (int) $currentStart->format('t'));
            $currentEnd = $currentStart->setDate((int) $currentStart->format('Y'), (int) $currentStart->format('n'), $currentDay)->modify('+1 day');
            $comparisonStart = $currentStart->modify('-1 month');
            $comparisonDay = min($currentDay, (int) $comparisonStart->format('t'));
            $comparisonEnd = $comparisonStart->setDate((int) $comparisonStart->format('Y'), (int) $comparisonStart->format('n'), $comparisonDay)->modify('+1 day');
            $periodLabel = 'Bulan lalu sampai tanggal yang sama';
            $comparisonLabel = 'Dua bulan lalu sampai tanggal yang sama';
        } elseif ($period === 'last_month') {
            $currentStart = $today->modify('first day of last month');
            $currentEnd = $today->modify('first day of this month');
            $comparisonStart = $currentStart->modify('-1 month');
            $comparisonEnd = $currentStart;
            $periodLabel = 'Bulan lalu';
            $comparisonLabel = 'Dua bulan lalu';
        } elseif ($period === 'year_to_date') {
            $currentStart = $today->setDate($year, 1, 1);
            $currentEnd = $today->modify('+1 day');
            $previousYearStart = $today->setDate($year - 1, 1, 1);
            $comparisonStart = $previousYearStart;
            $comparisonMonthStart = $previousYearStart->setDate($year - 1, (int) $today->format('n'), 1);
            $comparisonDay = min((int) $today->format('j'), (int) $comparisonMonthStart->format('t'));
            $comparisonEnd = $comparisonMonthStart->setDate($year - 1, (int) $today->format('n'), $comparisonDay)->modify('+1 day');
            $periodLabel = 'Tahun ini sampai hari ini';
            $comparisonLabel = 'Tahun lalu sampai tanggal yang sepadan';
        } elseif ($period === 'last_year_to_date') {
            $previousYearStart = $today->setDate($year - 1, 1, 1);
            $currentMonthStart = $today->setDate($year - 1, (int) $today->format('n'), 1);
            $currentDay = min((int) $today->format('j'), (int) $currentMonthStart->format('t'));
            $currentStart = $previousYearStart;
            $currentEnd = $currentMonthStart->setDate($year - 1, (int) $today->format('n'), $currentDay)->modify('+1 day');
            $comparisonStart = $today->setDate($year - 2, 1, 1);
            $comparisonMonthStart = $today->setDate($year - 2, (int) $today->format('n'), 1);
            $comparisonDay = min((int) $today->format('j'), (int) $comparisonMonthStart->format('t'));
            $comparisonEnd = $comparisonMonthStart->setDate($year - 2, (int) $today->format('n'), $comparisonDay)->modify('+1 day');
            $periodLabel = 'Tahun lalu sampai tanggal yang sama';
            $comparisonLabel = 'Dua tahun lalu sampai tanggal yang sama';
        } elseif ($period === 'last_year') {
            $currentStart = $today->setDate($year - 1, 1, 1);
            $currentEnd = $today->setDate($year, 1, 1);
            $comparisonStart = $today->setDate($year - 2, 1, 1);
            $comparisonEnd = $currentStart;
            $periodLabel = 'Tahun lalu';
            $comparisonLabel = 'Dua tahun lalu';
        } else {
            $startText = trim((string) ($_GET['start'] ?? ''));
            $endText = trim((string) ($_GET['end'] ?? ''));
            if (!app_valid_date($startText) || !app_valid_date($endText)) {
                app_json(['ok' => false, 'message' => 'Tanggal awal dan akhir laporan wajib diisi dengan benar.'], 422);
            }
            $currentStart = new DateTimeImmutable($startText, $timezone);
            $inclusiveEnd = new DateTimeImmutable($endText, $timezone);
            if ($inclusiveEnd < $currentStart) {
                app_json(['ok' => false, 'message' => 'Tanggal akhir tidak boleh sebelum tanggal awal.'], 422);
            }
            $currentEnd = $inclusiveEnd->modify('+1 day');
            $duration = (int) $currentStart->diff($currentEnd)->days;
            if ($duration < 1 || $duration > 3660) {
                app_json(['ok' => false, 'message' => 'Rentang laporan maksimal 10 tahun.'], 422);
            }
            $comparisonEnd = $currentStart;
            $comparisonStart = $currentStart->sub(new DateInterval('P' . $duration . 'D'));
            $periodLabel = 'Rentang khusus';
            $comparisonLabel = 'Rentang sebelumnya dengan durasi yang sama';
        }

        if ($anchorText !== '') {
            $currentStart = $anchorDate;
            $currentEnd = $anchorDate->modify('+1 day');
            $comparisonStart = $anchorDate->modify('-1 day');
            $comparisonEnd = $anchorDate;
            $periodLabel = 'Tanggal pilihan';
            $comparisonLabel = 'Hari sebelumnya';
        }

        // Periode pembanding bisa dipilih terpisah dari periode laporan utama.
        if ($compare && $comparePeriod !== 'previous') {
            if ($comparePeriod === 'today') {
                $comparisonStart = $today;
                $comparisonEnd = $today->modify('+1 day');
                $comparisonLabel = 'Hari ini';
            } elseif ($comparePeriod === 'month_to_date') {
                $comparisonStart = $today->modify('first day of this month');
                $comparisonEnd = $today->modify('+1 day');
                $comparisonLabel = 'Bulan ini sampai hari ini';
            } elseif ($comparePeriod === 'year_to_date') {
                $comparisonStart = $today->setDate($year, 1, 1);
                $comparisonEnd = $today->modify('+1 day');
                $comparisonLabel = 'Tahun ini sampai hari ini';
            } elseif ($comparePeriod === 'last_month_to_date') {
                $comparisonStart = $today->modify('first day of last month');
                $comparisonDay = min((int) $today->format('j'), (int) $comparisonStart->format('t'));
                $comparisonEnd = $comparisonStart->setDate((int) $comparisonStart->format('Y'), (int) $comparisonStart->format('n'), $comparisonDay)->modify('+1 day');
                $comparisonLabel = 'Bulan lalu sampai tanggal yang sama';
            } elseif ($comparePeriod === 'last_year_to_date') {
                $comparisonStart = $today->setDate($year - 1, 1, 1);
                $comparisonMonthStart = $today->setDate($year - 1, (int) $today->format('n'), 1);
                $comparisonDay = min((int) $today->format('j'), (int) $comparisonMonthStart->format('t'));
                $comparisonEnd = $comparisonMonthStart->setDate($year - 1, (int) $today->format('n'), $comparisonDay)->modify('+1 day');
                $comparisonLabel = 'Tahun lalu sampai tanggal yang sama';
            } elseif ($comparePeriod === 'custom') {
                $compareStartText = trim((string) ($_GET['compare_start'] ?? ''));
                $compareEndText = trim((string) ($_GET['compare_end'] ?? ''));
                if (!app_valid_date($compareStartText) || !app_valid_date($compareEndText)) {
                    app_json(['ok' => false, 'message' => 'Tanggal awal dan akhir pembanding wajib diisi dengan benar.'], 422);
                }
                $comparisonStart = new DateTimeImmutable($compareStartText, $timezone);
                $compareInclusiveEnd = new DateTimeImmutable($compareEndText, $timezone);
                if ($compareInclusiveEnd < $comparisonStart) {
                    app_json(['ok' => false, 'message' => 'Tanggal akhir pembanding tidak boleh sebelum tanggal awal.'], 422);
                }
                $comparisonEnd = $compareInclusiveEnd->modify('+1 day');
                $comparisonDuration = (int) $comparisonStart->diff($comparisonEnd)->days;
                if ($comparisonDuration < 1 || $comparisonDuration > 3660) {
                    app_json(['ok' => false, 'message' => 'Rentang tanggal pembanding maksimal 10 tahun.'], 422);
                }
                $comparisonLabel = 'Rentang pembanding pilihan';
            }
        }

        // Laporan hanya menghitung pemasukan/pengeluaran nyata; tarik/setor
        // tunai adalah pemindahan antar-akun dan tidak masuk laporan.
        $filterSql = " AND (transfer_id IS NULL OR transfer_id = '')";
        $filterParams = [];
        if ($category !== '') {
            $filterSql .= ' AND LOWER(category) = LOWER(:category)';
            $filterParams[':category'] = $category;
        }
        if ($kind !== 'all') {
            $filterSql .= ' AND kind = :kind';
            $filterParams[':kind'] = $kind;
        }

        $bindRange = static function (array $filterParams, DateTimeImmutable $start, DateTimeImmutable $end): array {
            $params = [':start' => $start->format('Y-m-d'), ':end' => $end->format('Y-m-d')];
            foreach ($filterParams as $key => $value) {
                $params[$key] = $value;
            }
            return $params;
        };

        $summaryStatement = $pdo->prepare("SELECT kind, COUNT(*) AS records, COALESCE(SUM(amount), 0) AS total FROM transactions WHERE transaction_date >= :start AND transaction_date < :end{$filterSql} GROUP BY kind");
        $summaryFor = static function (DateTimeImmutable $start, DateTimeImmutable $end) use ($summaryStatement, $filterParams, $bindRange): array {
            $summaryStatement->execute($bindRange($filterParams, $start, $end));
            $summary = ['income' => 0, 'expense' => 0, 'income_count' => 0, 'expense_count' => 0, 'count' => 0];
            foreach ($summaryStatement->fetchAll() as $row) {
                $rowKind = (string) $row['kind'];
                if (!in_array($rowKind, ['income', 'expense'], true)) {
                    continue;
                }
                $summary[$rowKind] = (int) $row['total'];
                $summary[$rowKind . '_count'] = (int) $row['records'];
                $summary['count'] += (int) $row['records'];
            }
            $summary['net'] = $summary['income'] - $summary['expense'];
            return $summary;
        };

        $categoryStatement = $pdo->prepare("SELECT category, COUNT(*) AS records, COALESCE(SUM(CASE WHEN kind = 'income' THEN amount ELSE 0 END), 0) AS income, COALESCE(SUM(CASE WHEN kind = 'expense' THEN amount ELSE 0 END), 0) AS expense FROM transactions WHERE transaction_date >= :start AND transaction_date < :end{$filterSql} GROUP BY category");
        $mergeCategories = static function (array $rows): array {
            $merged = [];
            foreach ($rows as $row) {
                $label = trim((string) ($row['category'] ?? ''));
                $key = strtolower($label);
                if ($key === '') {
                    $key = 'tanpa kategori';
                    $label = 'Tanpa kategori';
                }
                if (!isset($merged[$key])) {
                    $merged[$key] = ['category' => $label, 'income' => 0, 'expense' => 0, 'count' => 0];
                } elseif (strlen($label) > strlen((string) $merged[$key]['category'])) {
                    $merged[$key]['category'] = $label;
                }
                $merged[$key]['income'] += (int) $row['income'];
                $merged[$key]['expense'] += (int) $row['expense'];
                $merged[$key]['count'] += (int) $row['count'];
            }
            return $merged;
        };
        $categoriesFor = static function (DateTimeImmutable $start, DateTimeImmutable $end) use ($categoryStatement, $filterParams, $bindRange, $mergeCategories): array {
            $categoryStatement->execute($bindRange($filterParams, $start, $end));
            $rows = [];
            foreach ($categoryStatement->fetchAll() as $row) {
                $rows[] = [
                    'category' => (string) $row['category'],
                    'income' => (int) $row['income'],
                    'expense' => (int) $row['expense'],
                    'count' => (int) $row['records'],
                ];
            }
            return $mergeCategories($rows);
        };

        $activeDaysStatement = $pdo->prepare("SELECT COUNT(DISTINCT transaction_date) FROM transactions WHERE transaction_date >= :start AND transaction_date < :end{$filterSql}");
        $activeDaysFor = static function (DateTimeImmutable $start, DateTimeImmutable $end) use ($activeDaysStatement, $filterParams, $bindRange): int {
            $activeDaysStatement->execute($bindRange($filterParams, $start, $end));
            return (int) $activeDaysStatement->fetchColumn();
        };

        $largestStatement = $pdo->prepare("SELECT id, kind, title, category, amount, transaction_date FROM transactions WHERE transaction_date >= :start AND transaction_date < :end{$filterSql} ORDER BY amount DESC, transaction_date DESC, id DESC LIMIT 5");
        $largestFor = static function (DateTimeImmutable $start, DateTimeImmutable $end) use ($largestStatement, $filterParams, $bindRange): array {
            $largestStatement->execute($bindRange($filterParams, $start, $end));
            $items = [];
            foreach ($largestStatement->fetchAll() as $row) {
                $items[] = [
                    'id' => (int) $row['id'],
                    'kind' => (string) $row['kind'],
                    'title' => (string) $row['title'],
                    'category' => (string) $row['category'],
                    'amount' => (int) $row['amount'],
                    'transaction_date' => (string) $row['transaction_date'],
                ];
            }
            return $items;
        };

        $currentSummary = $summaryFor($currentStart, $currentEnd);
        $currentCategories = $categoriesFor($currentStart, $currentEnd);
        $previousSummary = $compare ? $summaryFor($comparisonStart, $comparisonEnd) : null;
        $previousCategories = $compare ? $categoriesFor($comparisonStart, $comparisonEnd) : [];
        $categoryKeys = array_values(array_unique(array_merge(array_keys($currentCategories), array_keys($previousCategories))));
        usort($categoryKeys, static fn (string $a, string $b): int => strcasecmp($a, $b));
        $categoryRows = [];
        foreach ($categoryKeys as $key) {
            $current = $currentCategories[$key] ?? ['income' => 0, 'expense' => 0, 'count' => 0];
            $previous = $previousCategories[$key] ?? ['income' => 0, 'expense' => 0, 'count' => 0];
            $categoryRows[] = [
                'category' => $currentCategories[$key]['category'] ?? $previousCategories[$key]['category'] ?? $key,
                'income' => (int) ($current['income'] ?? 0),
                'expense' => (int) ($current['expense'] ?? 0),
                'count' => (int) ($current['count'] ?? 0),
                'previous' => $compare ? ['income' => (int) ($previous['income'] ?? 0), 'expense' => (int) ($previous['expense'] ?? 0), 'count' => (int) ($previous['count'] ?? 0)] : null,
            ];
        }

        $optionRows = $pdo->query("SELECT DISTINCT category FROM transactions WHERE TRIM(category) <> '' ORDER BY category")->fetchAll(PDO::FETCH_COLUMN);
        $categoryOptions = [];
        $seenOptions = [];
        foreach ($optionRows as $option) {
            $label = trim((string) $option);
            $key = strtolower($label);
            if ($key === '' || isset($seenOptions[$key])) {
                continue;
            }
            $seenOptions[$key] = true;
            $categoryOptions[] = $label;
        }

        $rangeData = static function (DateTimeImmutable $start, DateTimeImmutable $end, string $label): array {
            $days = (int) $start->diff($end)->days;
            return [
                'label' => $label,
                'start' => $start->format('Y-m-d'),
                'end' => $end->modify('-1 day')->format('Y-m-d'),
                'days' => $days,
            ];
        };

        $currentPeriod = $rangeData($currentStart, $currentEnd, $periodLabel);
        $currentPeriod['active_days'] = $activeDaysFor($currentStart, $currentEnd);

        $matrixDate = $anchorDate;
        $matrixEnd = $matrixDate->modify('+1 day');
        $matrixMonthStart = $matrixDate->modify('first day of this month');
        $matrixLastMonthStart = $matrixDate->modify('first day of last month');
        $matrixLastMonthDay = min((int) $matrixDate->format('j'), (int) $matrixLastMonthStart->format('t'));
        $matrixYearStart = $matrixDate->setDate((int) $matrixDate->format('Y'), 1, 1);
        $matrixLastYearStart = $matrixDate->setDate((int) $matrixDate->format('Y') - 1, 1, 1);
        $matrixLastYearMonthStart = $matrixDate->setDate((int) $matrixDate->format('Y') - 1, (int) $matrixDate->format('n'), 1);
        $matrixLastYearDay = min((int) $matrixDate->format('j'), (int) $matrixLastYearMonthStart->format('t'));
        $matrixRangesRaw = [
            'today' => [$matrixDate, $matrixEnd, 'Today'],
            'yesterday' => [$matrixDate->modify('-1 day'), $matrixDate, 'Yesterday'],
            'mtd' => [$matrixMonthStart, $matrixEnd, 'MTD'],
            'lmtd' => [$matrixLastMonthStart, $matrixLastMonthStart->setDate((int) $matrixLastMonthStart->format('Y'), (int) $matrixLastMonthStart->format('n'), $matrixLastMonthDay)->modify('+1 day'), 'LMTD'],
            'ytd' => [$matrixYearStart, $matrixEnd, 'YTD'],
            'lytd' => [$matrixLastYearStart, $matrixLastYearMonthStart->setDate((int) $matrixLastYearMonthStart->format('Y'), (int) $matrixLastYearMonthStart->format('n'), $matrixLastYearDay)->modify('+1 day'), 'LYTD'],
        ];
        $matrixRanges = [];
        $matrixSummaries = [];
        $matrixCategoryMap = [];
        foreach ($matrixRangesRaw as $key => [$rangeStart, $rangeEnd, $label]) {
            $matrixRanges[$key] = $rangeData($rangeStart, $rangeEnd, $label);
            $matrixSummaries[$key] = $summaryFor($rangeStart, $rangeEnd);
            foreach ($categoriesFor($rangeStart, $rangeEnd) as $categoryKey => $categoryValue) {
                if (!isset($matrixCategoryMap[$categoryKey])) {
                    $matrixCategoryMap[$categoryKey] = ['category' => $categoryValue['category'] ?? $categoryKey];
                }
                $matrixCategoryMap[$categoryKey][$key] = [
                    'income' => (int) ($categoryValue['income'] ?? 0),
                    'expense' => (int) ($categoryValue['expense'] ?? 0),
                    'count' => (int) ($categoryValue['count'] ?? 0),
                ];
            }
        }
        foreach ($matrixCategoryMap as &$matrixCategory) {
            foreach (array_keys($matrixRangesRaw) as $rangeKey) {
                $matrixCategory[$rangeKey] ??= ['income' => 0, 'expense' => 0, 'count' => 0];
            }
        }
        unset($matrixCategory);
        $matrixCategories = array_values($matrixCategoryMap);
        usort($matrixCategories, static function (array $a, array $b): int {
            $ytdDifference = (int) ($b['ytd']['expense'] ?? 0) <=> (int) ($a['ytd']['expense'] ?? 0);
            return $ytdDifference !== 0 ? $ytdDifference : strcasecmp((string) $a['category'], (string) $b['category']);
        });
        $periodMatrix = [
            'anchor_date' => $matrixDate->format('Y-m-d'),
            'ranges' => $matrixRanges,
            'summary' => $matrixSummaries,
            'categories' => $matrixCategories,
        ];
        $previousPeriod = null;
        if ($compare) {
            $previousPeriod = $rangeData($comparisonStart, $comparisonEnd, $comparisonLabel);
            $previousPeriod['active_days'] = $activeDaysFor($comparisonStart, $comparisonEnd);
        }

        $weekdayPeriod = null;
        $weekdaySummary = null;
        if ($period === 'today') {
            $weekdayStart = $today->modify('-7 days');
            $weekdayEnd = $weekdayStart->modify('+1 day');
            $weekdayPeriod = $rangeData($weekdayStart, $weekdayEnd, 'Hari yang sama minggu lalu');
            $weekdaySummary = $summaryFor($weekdayStart, $weekdayEnd);
        }

        $projection = null;
        if ($period === 'month_to_date') {
            $daysInMonth = (int) $today->format('t');
            $elapsed = max(1, (int) $currentPeriod['days']);
            $daily = (int) round($currentSummary['expense'] / $elapsed);
            $monthKey = $today->format('Y-m');
            $targetQuery = $pdo->prepare('SELECT amount FROM monthly_targets WHERE month_key = :month LIMIT 1');
            $targetQuery->execute([':month' => $monthKey]);
            $targetValue = $targetQuery->fetchColumn();
            $projection = [
                'days_elapsed' => $elapsed,
                'days_in_month' => $daysInMonth,
                'days_remaining' => max(0, $daysInMonth - $elapsed),
                'daily_expense' => $daily,
                'projected_expense' => $daily * $daysInMonth,
                'target' => $targetValue === false ? 0 : (int) $targetValue,
            ];
        }

        app_json([
            'ok' => true,
            'filters' => ['period' => $period, 'kind' => $kind, 'category' => $category, 'compare' => $compare, 'compare_period' => $comparePeriod, 'anchor_date' => $matrixDate->format('Y-m-d')],
            'period_matrix' => $periodMatrix,
            'current_period' => $currentPeriod,
            'previous_period' => $previousPeriod,
            'weekday_period' => $weekdayPeriod,
            'summary' => $currentSummary,
            'previous_summary' => $previousSummary,
            'weekday_summary' => $weekdaySummary,
            'projection' => $projection,
            'highlights' => $largestFor($currentStart, $currentEnd),
            'categories' => $categoryRows,
            'category_options' => $categoryOptions,
        ]);
    }

    if ($action === 'transaction/create' && $method === 'POST') {
        $kind = app_scalar_string($input['kind'] ?? '');
        $title = trim(app_scalar_string($input['title'] ?? ''));
        $category = trim(app_scalar_string($input['category'] ?? 'Lainnya', 'Lainnya'));
        $amount = filter_var($input['amount'] ?? null, FILTER_VALIDATE_INT);
        $date = trim(app_scalar_string($input['date'] ?? ''));
        $note = trim(app_scalar_string($input['note'] ?? ''));
        $account = app_wallet_normalize_account($input['account'] ?? null, 'bank');
        if (!in_array($kind, ['income', 'expense'], true) || $account === null || $title === '' || strlen($title) > 100 || $category === '' || strlen($category) > 40 || $amount === false || $amount < 1 || $amount > 999999999999 || !app_valid_date($date) || strlen($note) > 500) {
            app_json(['ok' => false, 'message' => 'Periksa lagi detail transaksi. Nominal harus lebih dari Rp 0.'], 422);
        }
        try {
            // Bukti gambar boleh dilewati (null) dan diproses lebih dulu supaya gambarnya tervalidasi sebelum disimpan.
            $receipt = app_receipt_payload($input);
        } catch (RuntimeException $error) {
            app_json(['ok' => false, 'message' => 'Bukti gambar belum bisa dipakai: ' . $error->getMessage()], 422);
        }
        // Tarik tunai dari bank / setor tunai dari cash memicu baris pasangan
        // otomatis di akun tujuan dengan nominal dan tanggal yang sama.
        // Berlaku hanya sejak bulan awal fitur ini aktif; tanggal sebelum
        // itu tidak dibuatkan pasangan dan tidak masuk ke Mutasi Cash.
        $role = $date >= app_wallet_start_month($pdo) ? app_wallet_role($account, $kind, $category) : null;
        $isTransferSource = $role !== null && $role['side'] === 'source';
        $transferId = $isTransferSource ? bin2hex(random_bytes(16)) : null;
        $insert = $pdo->prepare('INSERT INTO transactions (kind, title, category, amount, transaction_date, note, user_id, created_at, account, transfer_id) VALUES (:kind, :title, :category, :amount, :date, :note, :user, :created, :account, :transfer_id)');
        $pdo->beginTransaction();
        try {
            $category = app_category_name($pdo, $kind, $category);
            if ($isTransferSource) $category = app_category_name($pdo, $kind, $role['category']);
            $insert->execute([
                ':kind' => $kind, ':title' => $title, ':category' => $category,
                ':amount' => $amount, ':date' => $date, ':note' => $note === '' ? null : $note,
                ':user' => $user['id'], ':created' => $now,
                ':account' => $account, ':transfer_id' => $transferId,
            ]);
            $transactionId = (int) $pdo->lastInsertId();
            if ($receipt !== null) {
                app_save_receipt($pdo, 'transaction', $transactionId, $receipt, (int) $user['id'], $now);
            }
            if ($isTransferSource) {
                app_wallet_insert_mirror($pdo, [
                    'title' => $title, 'amount' => $amount, 'date' => $date,
                    'note' => $note, 'user_id' => (int) $user['id'],
                ], $role, $transferId, $now);
            }
            $pdo->commit();
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $error;
        }
        $transferText = '';
        if ($isTransferSource) {
            $transferText = $account === 'bank'
                ? ' Saldo Mutasi Bank berkurang ' . app_format_amount($amount) . ' dan Mutasi Cash bertambah ' . app_format_amount($amount) . ' (tarik tunai, bukan pengeluaran).'
                : ' Saldo Mutasi Cash berkurang ' . app_format_amount($amount) . ' dan Mutasi Bank bertambah ' . app_format_amount($amount) . ' (setor tunai, bukan pengeluaran).';
        }
        // Kirim notifikasi keuangan jika diaktifkan di pengaturan
        $notifyTypes = app_wa_notify_settings()['types'] ?? ['reminders'];
        if (in_array('finance', $notifyTypes, true) && $kind) {
            if ($isTransferSource) {
                $financeMsg = '🔁 ' . ($account === 'bank' ? 'Tarik tunai Bank → Cash' : 'Setor tunai Cash → Bank') . "\n"
                    . $title . ' • ' . app_format_amount($amount) . "\n"
                    . 'Kategori: ' . $category . ' • ' . $date . "\n"
                    . 'Oleh: ' . $user['display_name'];
            } else {
                $financeMsg = '💰 Transaksi baru • ' . ($kind === 'income' ? 'Uang masuk' : 'Uang keluar') . ' (' . app_wallet_account_label($account) . ")\n"
                    . $title . ' • ' . app_format_amount($amount) . "\n"
                    . 'Kategori: ' . $category . ' • ' . $date . "\n"
                    . 'Oleh: ' . $user['display_name']
                    . ($note !== '' ? "\nCatatan: " . $note : '')
                    . ($receipt !== null ? "\nBukti gambar tersimpan di website." : '');
            }
            try { app_send_whatsapp_broadcast($financeMsg); } catch (Throwable $e) { /* jangan gagalkan transaksi */ }
        }
        app_json([
            'ok' => true,
            'message' => ($receipt === null
                ? 'Transaksi berhasil disimpan.'
                : 'Transaksi dan bukti gambar (' . app_format_bytes((int) strlen((string) $receipt['bytes'])) . ') berhasil disimpan.') . $transferText,
            'has_receipt' => $receipt !== null,
            'account' => $account,
            'is_transfer' => $isTransferSource,
            'transfer_to' => $isTransferSource ? $role['other_account'] : null,
            'transfer_amount' => $isTransferSource ? $amount : 0,
            'month' => substr($date, 0, 7),
        ]);
    }

    // Mengubah transaksi yang sudah tercatat: jenis, akun, nama, kategori, nominal, tanggal, catatan.
    // Baris pasangan tarik/setor tunai selalu disinkronkan; mengubah kategori
    // menjauh dari tarik/setor tunai melepas pasangan (baris lawan dihapus).
    if ($action === 'transaction/update' && $method === 'POST') {
        $id = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);
        if (!$id || $id < 1) {
            app_json(['ok' => false, 'message' => 'Transaksi tidak ditemukan.'], 422);
        }
        $existingQuery = $pdo->prepare('SELECT id, kind, title, category, amount, transaction_date, note, user_id, account, transfer_id FROM transactions WHERE id = :id LIMIT 1');
        $existingQuery->execute([':id' => $id]);
        $existing = $existingQuery->fetch();
        if (!$existing) {
            app_json(['ok' => false, 'message' => 'Transaksi sudah tidak ada.'], 404);
        }
        $owner = (int) $existing['user_id'];
        if (!app_can_manage_entity($user, $owner)) {
            app_json(['ok' => false, 'message' => 'Kamu hanya bisa mengubah transaksi yang kamu catat.'], 403);
        }
        $existingAccount = app_wallet_normalize_account($existing['account'] ?? null, 'bank') ?? 'bank';
        $existingTransferId = trim((string) ($existing['transfer_id'] ?? ''));
        $kind = app_scalar_string($input['kind'] ?? '');
        $title = trim(app_scalar_string($input['title'] ?? ''));
        $category = trim(app_scalar_string($input['category'] ?? 'Lainnya', 'Lainnya'));
        $amount = filter_var($input['amount'] ?? null, FILTER_VALIDATE_INT);
        $date = trim(app_scalar_string($input['date'] ?? ''));
        $note = trim(app_scalar_string($input['note'] ?? ''));
        // Klien lama yang tidak mengirim akun mempertahankan akun baris ini.
        $account = app_wallet_normalize_account($input['account'] ?? null, $existingAccount);
        if (!in_array($kind, ['income', 'expense'], true) || $account === null || $title === '' || strlen($title) > 100 || $category === '' || strlen($category) > 40 || $amount === false || $amount < 1 || $amount > 999999999999 || !app_valid_date($date) || strlen($note) > 500) {
            app_json(['ok' => false, 'message' => 'Periksa lagi detail transaksi. Nominal harus lebih dari Rp 0.'], 422);
        }

        // Di luar bulan awal fitur, baris diperlakukan sebagai transaksi
        // biasa (tanpa pasangan) — termasuk bila tanggalnya digeser ke
        // sebelum bulan awal, pasangannya ikut dilepas.
        $role = $date >= app_wallet_start_month($pdo) ? app_wallet_role($account, $kind, $category) : null;
        $pdo->beginTransaction();
        try {
            $category = app_category_name($pdo, $kind, $category);
            if ($role !== null) $category = app_category_name($pdo, $kind, $role['category']);

            $sibling = null;
            if ($existingTransferId !== '') {
                $siblingQuery = $pdo->prepare('SELECT id, kind, account FROM transactions WHERE transfer_id = :transfer_id AND id <> :id ORDER BY id LIMIT 1');
                $siblingQuery->execute([':transfer_id' => $existingTransferId, ':id' => (int) $id]);
                $sibling = $siblingQuery->fetch() ?: null;
            }

            $keepPair = $role !== null && $sibling !== null
                && app_wallet_normalize_account($sibling['account'] ?? null, 'bank') === $role['other_account']
                && (string) $sibling['kind'] === $role['other_kind'];
            $createPair = $role !== null && $role['side'] === 'source' && !$keepPair;
            $breakPair = $sibling !== null && !$keepPair && !$createPair;
            // Pasangan lama yang akun/jenisnya tidak lagi cocok dengan sisi
            // baru juga dilepas, kecuali baris ini sendiri yang kini menjadi
            // sumber pasangan baru (mis. sisi mirror diubah jadi sumber).
            if ($sibling !== null && !$keepPair && $createPair) $breakPair = true;

            $transferId = $existingTransferId !== '' && ($keepPair || $createPair) ? $existingTransferId : null;
            if ($createPair && $sibling === null) {
                $transferId = bin2hex(random_bytes(16));
            } elseif ($createPair && $existingTransferId === '') {
                $transferId = bin2hex(random_bytes(16));
            }

            if ($sibling !== null && ($breakPair || $createPair)) {
                $dropReceipt = $pdo->prepare("DELETE FROM attachments WHERE entity_type = 'transaction' AND entity_id = :id");
                $dropReceipt->execute([':id' => (int) $sibling['id']]);
                $dropSibling = $pdo->prepare('DELETE FROM transactions WHERE id = :id');
                $dropSibling->execute([':id' => (int) $sibling['id']]);
            }

            $update = $pdo->prepare('UPDATE transactions SET kind = :kind, title = :title, category = :category, amount = :amount, transaction_date = :date, note = :note, account = :account, transfer_id = :transfer_id WHERE id = :id');
            $update->execute([
                ':kind' => $kind, ':title' => $title, ':category' => $category,
                ':amount' => $amount, ':date' => $date, ':note' => $note === '' ? null : $note,
                ':account' => $account, ':transfer_id' => $transferId, ':id' => $id,
            ]);

            if ($keepPair && $transferId !== null) {
                $otherCategory = app_category_name($pdo, $role['other_kind'], $role['other_category']);
                $syncSibling = $pdo->prepare('UPDATE transactions SET title = :title, category = :category, amount = :amount, transaction_date = :date, note = :note WHERE id = :id');
                $syncSibling->execute([
                    ':title' => $title, ':category' => $otherCategory,
                    ':amount' => $amount, ':date' => $date,
                    ':note' => $note === '' ? null : $note, ':id' => (int) $sibling['id'],
                ]);
            } elseif ($createPair && $transferId !== null) {
                app_wallet_insert_mirror($pdo, [
                    'title' => $title, 'amount' => $amount, 'date' => $date,
                    'note' => $note, 'user_id' => $owner,
                ], $role, $transferId, $now);
            }
            $pdo->commit();
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $error;
        }

        $pairText = '';
        if ($keepPair) {
            $pairText = ' Pasangan ' . ($role['other_account'] === 'cash' ? 'Mutasi Cash' : 'Mutasi Bank') . ' ikut diperbarui sebesar ' . app_format_amount($amount) . '.';
        } elseif ($createPair) {
            $pairText = ' Pasangan otomatis dibuat di Mutasi ' . app_wallet_account_label($role['other_account']) . ' sebesar ' . app_format_amount($amount) . '.';
        } elseif ($breakPair) {
            $pairText = ' Pasangan transfernya dilepas karena baris ini bukan lagi tarik/setor tunai.';
        }
        app_json([
            'ok' => true,
            'message' => 'Transaksi berhasil diperbarui.' . $pairText,
            'transaction_date' => $date,
            'month' => substr($date, 0, 7),
            'account' => $account,
            'is_transfer' => $keepPair || $createPair,
        ]);
    }

    if ($action === 'transactions/import' && $method === 'POST') {
        $rows = $input['rows'] ?? null;
        if (!is_array($rows) || $rows === [] || count($rows) > 500) {
            app_json(['ok' => false, 'message' => 'Pilih 1–500 baris transaksi untuk diimpor.'], 422);
        }
        $validRows = [];
        $errors = [];
        foreach ($rows as $index => $row) {
            $rowNumber = filter_var(is_array($row) ? ($row['source_row'] ?? null) : null, FILTER_VALIDATE_INT);
            if ($rowNumber === false || $rowNumber < 1) $rowNumber = $index + 2;
            if (!is_array($row)) {
                $errors[] = ['row' => $rowNumber, 'message' => 'Baris tidak terbaca.'];
                continue;
            }
            $kind = trim(app_scalar_string($row['kind'] ?? ''));
            $title = trim(app_scalar_string($row['title'] ?? ''));
            $category = trim(app_scalar_string($row['category'] ?? 'Lainnya', 'Lainnya'));
            $amount = filter_var($row['amount'] ?? null, FILTER_VALIDATE_INT);
            $date = trim(app_scalar_string($row['date'] ?? ''));
            $note = trim(app_scalar_string($row['note'] ?? ''));
            $account = app_wallet_normalize_account($row['account'] ?? null, 'bank');
            $problems = [];
            if (!in_array($kind, ['income', 'expense'], true)) $problems[] = 'jenis tidak valid';
            if ($account === null) $problems[] = 'akun tidak valid (isi Bank atau Cash)';
            if ($title === '' || strlen($title) > 100) $problems[] = 'nama transaksi wajib diisi (maks. 100 karakter)';
            if ($category === '' || strlen($category) > 40) $problems[] = 'kategori tidak valid';
            if ($amount === false || $amount < 1 || $amount > 999999999999) $problems[] = 'nominal tidak valid';
            if (!app_valid_date($date)) $problems[] = 'tanggal tidak valid';
            if (strlen($note) > 500) $problems[] = 'catatan maksimal 500 karakter';
            if ($problems !== []) {
                $errors[] = ['row' => $rowNumber, 'message' => implode('; ', $problems)];
                continue;
            }
            $validRows[] = ['kind' => $kind, 'title' => $title, 'category' => $category, 'amount' => $amount, 'date' => $date, 'note' => $note, 'account' => $account];
        }
        if ($validRows === []) {
            app_json(['ok' => false, 'message' => 'Tidak ada transaksi valid untuk diimpor.', 'imported' => 0, 'skipped' => count($errors), 'errors' => array_slice($errors, 0, 20)], 422);
        }
        $insert = $pdo->prepare('INSERT INTO transactions (kind, title, category, amount, transaction_date, note, user_id, created_at, account, transfer_id) VALUES (:kind, :title, :category, :amount, :date, :note, :user, :created, :account, :transfer_id)');
        $transferCount = 0;
        $pdo->beginTransaction();
        try {
            $walletStartMonth = app_wallet_start_month($pdo);
            foreach ($validRows as $row) {
                $row['category'] = app_category_name($pdo, $row['kind'], $row['category']);
                $role = $row['date'] >= $walletStartMonth ? app_wallet_role($row['account'], $row['kind'], $row['category']) : null;
                $isTransferSource = $role !== null && $role['side'] === 'source';
                if ($isTransferSource) $row['category'] = app_category_name($pdo, $row['kind'], $role['category']);
                $transferId = $isTransferSource ? bin2hex(random_bytes(16)) : null;
                $insert->execute([
                    ':kind' => $row['kind'], ':title' => $row['title'], ':category' => $row['category'],
                    ':amount' => $row['amount'], ':date' => $row['date'], ':note' => $row['note'] === '' ? null : $row['note'],
                    ':user' => $user['id'], ':created' => $now,
                    ':account' => $row['account'], ':transfer_id' => $transferId,
                ]);
                if ($isTransferSource) {
                    app_wallet_insert_mirror($pdo, [
                        'title' => $row['title'], 'amount' => $row['amount'], 'date' => $row['date'],
                        'note' => $row['note'], 'user_id' => (int) $user['id'],
                    ], $role, $transferId, $now);
                    $transferCount++;
                }
            }
            $pdo->commit();
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $error;
        }
        app_json(['ok' => true, 'message' => 'Transaksi berhasil diimpor.' . ($transferCount > 0 ? ' Sebanyak ' . $transferCount . ' tarik/setor tunai juga dibuat pasangannya di akun tujuan.' : ''), 'imported' => count($validRows), 'transfers' => $transferCount, 'skipped' => count($errors), 'errors' => array_slice($errors, 0, 20)]);
    }

    if ($action === 'transaction/delete' && $method === 'POST') {
        $id = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);
        if (!$id || $id < 1) {
            app_json(['ok' => false, 'message' => 'Transaksi tidak ditemukan.'], 422);
        }
        $query = $pdo->prepare('SELECT user_id, transfer_id FROM transactions WHERE id = :id');
        $query->execute([':id' => $id]);
        $row = $query->fetch();
        if (!$row) {
            app_json(['ok' => false, 'message' => 'Transaksi sudah tidak ada.'], 404);
        }
        if ($user['role'] !== 'admin' && (int) $row['user_id'] !== $user['id']) {
            app_json(['ok' => false, 'message' => 'Kamu hanya bisa menghapus transaksi yang kamu catat.'], 403);
        }
        // Baris pasangan tarik/setor tunai dihapus sekalian supaya kedua
        // akun tetap seimbang; bukti gambar kedua baris ikut terhapus.
        $transferId = trim((string) ($row['transfer_id'] ?? ''));
        $ids = [(int) $id];
        if ($transferId !== '') {
            $siblingQuery = $pdo->prepare('SELECT id FROM transactions WHERE transfer_id = :transfer_id AND id <> :id');
            $siblingQuery->execute([':transfer_id' => $transferId, ':id' => (int) $id]);
            foreach ($siblingQuery->fetchAll() as $sibling) {
                $ids[] = (int) $sibling['id'];
            }
        }
        $pdo->beginTransaction();
        try {
            $dropReceipt = $pdo->prepare("DELETE FROM attachments WHERE entity_type = 'transaction' AND entity_id = :id");
            $delete = $pdo->prepare('DELETE FROM transactions WHERE id = :id');
            foreach ($ids as $deleteId) {
                $dropReceipt->execute([':id' => $deleteId]);
                $delete->execute([':id' => $deleteId]);
            }
            $pdo->commit();
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $error;
        }
        app_json([
            'ok' => true,
            'message' => $transferId !== '' ? 'Transaksi dan pasangan transfernya dihapus.' : 'Transaksi dihapus.',
            'deleted_pair' => $transferId !== '',
        ]);
    }

    if ($action === 'target/save' && $method === 'POST') {
        app_require_admin($user);
        $month = trim(app_scalar_string($input['month'] ?? ''));
        $amount = filter_var($input['amount'] ?? null, FILTER_VALIDATE_INT);
        if (!app_valid_month($month) || $amount === false || $amount < 1 || $amount > 999999999999) {
            app_json(['ok' => false, 'message' => 'Bulan dan target harus diisi dengan benar.'], 422);
        }
        app_save_monthly_target($pdo, $month, $amount, (int) $user['id'], $now);
        app_json(['ok' => true, 'message' => 'Target bulan ini berhasil diperbarui.']);
    }

    if ($action === 'reminders' && $method === 'GET') {
        $status = trim((string) ($_GET['status'] ?? 'all'));
        if (!in_array($status, ['all', 'pending', 'done', 'cancel'], true)) {
            $status = 'all';
        }
        if ($status === 'all') {
            $query = $pdo->query('SELECT r.id, r.title, r.category, r.reminder_at, r.has_time, r.note, r.status, r.created_by, r.created_at, r.completed_at, u.display_name AS created_by_name FROM reminders r LEFT JOIN users u ON u.id = r.created_by ORDER BY CASE WHEN r.status = \'pending\' THEN 0 ELSE 1 END, CASE WHEN r.status = \'pending\' THEN r.reminder_at END ASC, CASE WHEN r.status = \'done\' THEN r.completed_at END DESC LIMIT 1000');
        } else {
            $query = $pdo->prepare('SELECT r.id, r.title, r.category, r.reminder_at, r.has_time, r.note, r.status, r.created_by, r.created_at, r.completed_at, u.display_name AS created_by_name FROM reminders r LEFT JOIN users u ON u.id = r.created_by WHERE r.status = :status ORDER BY reminder_at ASC LIMIT 1000');
            $query->execute([':status' => $status]);
        }
        app_json(['ok' => true, 'reminders' => array_map('app_clean_reminder', app_attach_receipts($pdo, $query->fetchAll(), 'reminder'))]);
    }

    if ($action === 'reminder/create' && $method === 'POST') {
        $title = trim(app_scalar_string($input['title'] ?? ''));
        $category = trim(app_scalar_string($input['category'] ?? 'Lainnya', 'Lainnya'));
        // Jam bersifat opsional: tanggal saja disimpan sebagai pengingat "sepanjang hari".
        $when = app_resolve_reminder_when($input);
        $note = trim(app_scalar_string($input['note'] ?? ''));
        if ($title === '' || strlen($title) > 120 || $category === '' || strlen($category) > 40 || $when === null || strlen($note) > 500) {
            app_json(['ok' => false, 'message' => 'Isi judul dan tanggal pengingat dengan benar.'], 422);
        }
        $reminderAt = $when['at'];
        $hasTime = (int) $when['has_time'];
        try {
            $receipt = app_receipt_payload($input);
        } catch (RuntimeException $error) {
            app_json(['ok' => false, 'message' => 'Bukti gambar belum bisa dipakai: ' . $error->getMessage()], 422);
        }
        $insert = $pdo->prepare('INSERT INTO reminders (title, category, reminder_at, has_time, note, status, created_by, created_at) VALUES (:title, :category, :at, :has_time, :note, :status, :user, :created)');
        $pdo->beginTransaction();
        try {
            $category = app_category_name($pdo, 'reminder', $category);
            $insert->execute([
                ':title' => $title, ':category' => $category, ':at' => $reminderAt, ':has_time' => $hasTime,
                ':note' => $note === '' ? null : $note, ':status' => 'pending',
                ':user' => $user['id'], ':created' => $now,
            ]);
            $reminderId = (int) $pdo->lastInsertId();
            if ($receipt !== null) {
                app_save_receipt($pdo, 'reminder', $reminderId, $receipt, (int) $user['id'], $now);
            }
            $pdo->commit();
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $error;
        }
        $googleCalendar = app_gc_create($reminderId);
        $notifyTypes = app_wa_notify_settings()['types'] ?? ['reminders'];
        $whatsapp = in_array('reminders', $notifyTypes, true)
            ? app_send_whatsapp_broadcast(app_reminder_message([
                'title' => $title, 'category' => $category, 'reminder_at' => $reminderAt, 'has_time' => $hasTime,
                'note' => $note, 'created_by_name' => $user['display_name'],
            ]) . ($receipt !== null ? "\n\nBukti gambar tersimpan di website." : ''))
            : ['ok' => false, 'description' => 'Notifikasi pengingat dimatikan di pengaturan.'];
        app_json([
            'ok' => true,
            'message' => trim(($receipt === null ? 'Pengingat berhasil disimpan.' : 'Pengingat dan bukti gambarnya berhasil disimpan.')
                . (empty($googleCalendar['skipped']) ? ' ' . $googleCalendar['message'] : '')
                . ($hasTime === 0 ? ' Tanpa jam khusus, kabarnya dikirim sekitar ' . app_default_reminder_time() . '.' : '')
                . ' (' . (string) ($whatsapp['description'] ?? '') . ')'),
            'whatsapp_sent' => (bool) ($whatsapp['ok'] ?? false),
            'whatsapp_message' => (string) ($whatsapp['description'] ?? ''),
            'whatsapp_sent_count' => (int) ($whatsapp['sent'] ?? 0),
            'google_calendar' => $googleCalendar,
            'has_receipt' => $receipt !== null,
            'has_time' => $hasTime,
        ]);
    }

    if ($action === 'reminders/import' && $method === 'POST') {
        $rows = $input['rows'] ?? null;
        if (!is_array($rows) || $rows === [] || count($rows) > 500) {
            app_json(['ok' => false, 'message' => 'Pilih 1–500 baris pengingat untuk diimpor.'], 422);
        }
        $validRows = [];
        $errors = [];
        foreach ($rows as $index => $row) {
            $rowNumber = filter_var(is_array($row) ? ($row['source_row'] ?? null) : null, FILTER_VALIDATE_INT);
            if ($rowNumber === false || $rowNumber < 1) $rowNumber = $index + 2;
            if (!is_array($row)) {
                $errors[] = ['row' => $rowNumber, 'message' => 'Baris tidak terbaca.'];
                continue;
            }
            $title = trim(app_scalar_string($row['title'] ?? ''));
            $category = trim(app_scalar_string($row['category'] ?? 'Lainnya', 'Lainnya'));
            // Jam boleh kosong pada file impor: barisnya menjadi pengingat "sepanjang hari".
            $when = app_resolve_reminder_when(is_array($row) ? $row : []);
            $note = trim(app_scalar_string($row['note'] ?? ''));
            $problems = [];
            if ($title === '' || strlen($title) > 120) $problems[] = 'judul wajib diisi (maks. 120 karakter)';
            if ($category === '' || strlen($category) > 40) $problems[] = 'kategori tidak valid';
            if ($when === null) $problems[] = 'tanggal atau waktu tidak valid';
            if (strlen($note) > 500) $problems[] = 'catatan maksimal 500 karakter';
            if ($problems !== []) {
                $errors[] = ['row' => $rowNumber, 'message' => implode('; ', $problems)];
                continue;
            }
            $validRows[] = ['title' => $title, 'category' => $category, 'reminder_at' => $when['at'], 'has_time' => (int) $when['has_time'], 'note' => $note];
        }
        if ($validRows === []) {
            app_json(['ok' => false, 'message' => 'Tidak ada pengingat valid untuk diimpor.', 'imported' => 0, 'skipped' => count($errors), 'errors' => array_slice($errors, 0, 20)], 422);
        }
        $insert = $pdo->prepare('INSERT INTO reminders (title, category, reminder_at, has_time, note, status, created_by, created_at) VALUES (:title, :category, :at, :has_time, :note, :status, :user, :created)');
        $pdo->beginTransaction();
        try {
            foreach ($validRows as $row) {
                $row['category'] = app_category_name($pdo, 'reminder', $row['category']);
                $insert->execute([
                    ':title' => $row['title'], ':category' => $row['category'], ':at' => $row['reminder_at'], ':has_time' => $row['has_time'],
                    ':note' => $row['note'] === '' ? null : $row['note'], ':status' => 'pending',
                    ':user' => $user['id'], ':created' => $now,
                ]);
            }
            $pdo->commit();
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $error;
        }
        app_json(['ok' => true, 'message' => 'Pengingat berhasil diimpor.', 'imported' => count($validRows), 'skipped' => count($errors), 'errors' => array_slice($errors, 0, 20)]);
    }

    // Mengubah pengingat yang sudah ada: judul, tanggal, jam (opsional), kategori, catatan.
    if ($action === 'reminder/update' && $method === 'POST') {
        $id = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);
        if (!$id || $id < 1) {
            app_json(['ok' => false, 'message' => 'Pengingat tidak ditemukan.'], 422);
        }
        $existingQuery = $pdo->prepare('SELECT reminder_at, status, due_notified_at FROM reminders WHERE id = :id LIMIT 1');
        $existingQuery->execute([':id' => $id]);
        $existing = $existingQuery->fetch();
        if (!$existing) {
            app_json(['ok' => false, 'message' => 'Pengingat sudah tidak ada.'], 404);
        }
        if (!app_can_manage_entity($user, app_entity_owner_id($pdo, 'reminder', (int) $id))) {
            app_json(['ok' => false, 'message' => 'Kamu hanya bisa mengubah pengingat yang kamu buat.'], 403);
        }
        $title = trim(app_scalar_string($input['title'] ?? ''));
        $category = trim(app_scalar_string($input['category'] ?? 'Lainnya', 'Lainnya'));
        $when = app_resolve_reminder_when($input);
        $note = trim(app_scalar_string($input['note'] ?? ''));
        if ($title === '' || strlen($title) > 120 || $category === '' || strlen($category) > 40 || $when === null || strlen($note) > 500) {
            app_json(['ok' => false, 'message' => 'Isi judul dan tanggal pengingat dengan benar.'], 422);
        }
        $reminderAt = $when['at'];
        $hasTime = (int) $when['has_time'];
        // Kalau waktunya dipindah ke masa depan, cron boleh mengirim kabar lagi pada jadwal baru.
        // Kalau masih di masa lalu, status "sudah dikabari" dibiarkan supaya tidak mengirim ulang.
        $timeChanged = (string) $existing['reminder_at'] !== $reminderAt;
        $resetNotify = $timeChanged && $reminderAt > $now && (string) $existing['status'] === 'pending';
        $category = app_category_name($pdo, 'reminder', $category);
        $update = $pdo->prepare('UPDATE reminders SET title = :title, category = :category, reminder_at = :at, has_time = :has_time, note = :note' . ($resetNotify ? ', due_notified_at = NULL' : '') . ' WHERE id = :id');
        $update->execute([
            ':title' => $title, ':category' => $category, ':at' => $reminderAt, ':has_time' => $hasTime,
            ':note' => $note === '' ? null : $note, ':id' => $id,
        ]);
        app_json([
            'ok' => true,
            'message' => $hasTime === 0
                ? 'Pengingat diperbarui (sepanjang hari, kabar dikirim sekitar ' . app_default_reminder_time() . ').'
                : 'Pengingat berhasil diperbarui.',
            'has_time' => $hasTime,
            'renotified' => $resetNotify,
        ]);
    }

    if ($action === 'reminder/toggle' && $method === 'POST') {
        $id = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);
        if (!$id || $id < 1) {
            app_json(['ok' => false, 'message' => 'Pengingat tidak ditemukan.'], 422);
        }
        $query = $pdo->prepare('SELECT status, created_by FROM reminders WHERE id = :id');
        $query->execute([':id' => $id]);
        $row = $query->fetch();
        $status = $row['status'] ?? false;
        if ($status === false) {
            app_json(['ok' => false, 'message' => 'Pengingat sudah tidak ada.'], 404);
        }
        $nextStatus = $input['status'] ?? ($status === 'pending' ? 'done' : 'pending');
        if (!is_string($nextStatus) || !in_array($nextStatus, ['pending', 'done', 'cancel'], true)) {
            app_json(['ok' => false, 'message' => 'Status pengingat tidak valid.'], 422);
        }
        if (($nextStatus === 'cancel' || $status === 'cancel') && !app_can_manage_entity($user, (int) $row['created_by'])) {
            app_json(['ok' => false, 'message' => 'Hanya pembuat atau admin yang dapat membatalkan/mengaktifkan kembali pengingat ini.'], 403);
        }
        $update = $pdo->prepare('UPDATE reminders SET status = :status, completed_at = :completed WHERE id = :id');
        $update->execute([':status' => $nextStatus, ':completed' => $nextStatus === 'done' ? $now : null, ':id' => $id]);
        app_json(['ok' => true, 'message' => $nextStatus === 'cancel' ? 'Pengingat dibatalkan.' : ($nextStatus === 'done' ? 'Pengingat ditandai selesai.' : 'Pengingat dikembalikan ke daftar aktif.')]);
    }

    if ($action === 'reminder/delete' && $method === 'POST') {
        $id = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);
        if (!$id || $id < 1) {
            app_json(['ok' => false, 'message' => 'Pengingat tidak ditemukan.'], 422);
        }
        $query = $pdo->prepare('SELECT created_by FROM reminders WHERE id = :id');
        $query->execute([':id' => $id]);
        $owner = $query->fetchColumn();
        if ($owner === false) {
            app_json(['ok' => false, 'message' => 'Pengingat sudah tidak ada.'], 404);
        }
        if ($user['role'] !== 'admin' && (int) $owner !== $user['id']) {
            app_json(['ok' => false, 'message' => 'Kamu hanya bisa menghapus pengingat yang kamu buat.'], 403);
        }
        $dropReceipt = $pdo->prepare("DELETE FROM attachments WHERE entity_type = 'reminder' AND entity_id = :id");
        $dropReceipt->execute([':id' => $id]);
        $delete = $pdo->prepare('DELETE FROM reminders WHERE id = :id');
        $delete->execute([':id' => $id]);
        app_json(['ok' => true, 'message' => 'Pengingat dihapus.']);
    }

    // Kirim kabar satu pengingat ke WhatsApp secara manual: untuk menguji notifikasi
    // atau menyampaikan ulang pengingat yang cron-nya belum jalan.
    if ($action === 'reminder/send' && $method === 'POST') {
        $id = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);
        if (!$id || $id < 1) {
            app_json(['ok' => false, 'message' => 'Pengingat tidak ditemukan.'], 422);
        }
        $query = $pdo->prepare('SELECT r.id, r.title, r.category, r.reminder_at, r.has_time, r.note, r.status, r.created_by, r.due_notified_at, u.display_name AS created_by_name
            FROM reminders r LEFT JOIN users u ON u.id = r.created_by WHERE r.id = :id LIMIT 1');
        $query->execute([':id' => $id]);
        $reminder = $query->fetch();
        if (!$reminder) {
            app_json(['ok' => false, 'message' => 'Pengingat sudah tidak ada.'], 404);
        }
        if (!app_can_manage_entity($user, (int) $reminder['created_by'])) {
            app_json(['ok' => false, 'message' => 'Hanya pembuat atau admin yang dapat mengirim pengingat ini.'], 403);
        }
        if ($reminder['status'] === 'cancel') app_json(['ok' => false, 'message' => 'Pengingat dibatalkan. Aktifkan kembali sebelum mengirim.'], 422);
        app_notification_reject_if_limited(app_notification_budget('whatsapp', 'reminder:' . $id));
        $result = app_send_whatsapp_broadcast(app_reminder_message($reminder, '🔔 Pengingat rumah • dikirim manual oleh ' . (string) $user['display_name']));
        app_notification_reject_if_limited($result);
        if (!($result['ok'] ?? false)) {
            app_json(['ok' => false, 'message' => (string) ($result['description'] ?? 'Pesan tidak dapat dikirim.')], 422);
        }
        // Pengingat yang sudah jatuh tempo dianggap sudah dikabari, supaya cron tidak mengirim dua kali.
        $markedNotified = false;
        if ((string) $reminder['status'] === 'pending' && $reminder['due_notified_at'] === null && (string) $reminder['reminder_at'] <= $now) {
            $update = $pdo->prepare('UPDATE reminders SET due_notified_at = :notified WHERE id = :id AND due_notified_at IS NULL');
            $update->execute([':notified' => $now, ':id' => $id]);
            $markedNotified = true;
        }
        app_json([
            'ok' => true,
            'message' => 'Kabar pengingat “' . (string) $reminder['title'] . '” dikirim ke WhatsApp.',
            'marked_notified' => $markedNotified,
        ]);
    }

    // Uji bentuk pesan pengingat tanpa membuat catatan baru (untuk admin, dari menu Pengaturan).
    if ($action === 'reminder/test' && $method === 'POST') {
        app_require_admin($user);
        $sample = [
            'title' => 'Contoh pengingat: bayar tagihan listrik',
            'category' => 'Tagihan',
            'reminder_at' => date('Y-m-d H:i:s', strtotime('+2 hours')),
            'has_time' => 1,
            'note' => 'Ini pesan uji coba dari menu Pengaturan. Pengingat sungguhan dikirim otomatis saat waktunya tiba.',
            'created_by_name' => (string) $user['display_name'],
        ];
        $result = app_send_whatsapp_broadcast(app_reminder_message($sample, '🧪 Tes kirim pengingat'));
        app_notification_reject_if_limited($result);
        if (!($result['ok'] ?? false)) {
            app_json(['ok' => false, 'message' => (string) ($result['description'] ?? 'Pesan tidak dapat dikirim.')], 422);
        }
        $sent = (int) ($result['sent'] ?? 1);
        app_json(['ok' => true, 'message' => 'Contoh pesan pengingat berhasil dikirim ke ' . $sent . ' perangkat WhatsApp.']);
    }

    // Menambah atau mengganti bukti gambar pada transaksi/pengingat yang sudah ada.
    if ($action === 'attachment/save' && $method === 'POST') {
        $entityType = app_scalar_string($input['entity_type'] ?? '');
        $entityId = filter_var($input['entity_id'] ?? null, FILTER_VALIDATE_INT);
        if (!in_array($entityType, ['transaction', 'reminder'], true) || !$entityId || $entityId < 1) {
            app_json(['ok' => false, 'message' => 'Bukti harus dipasang pada transaksi atau pengingat yang jelas.'], 422);
        }
        $owner = app_entity_owner_id($pdo, $entityType, (int) $entityId);
        if ($owner === null) {
            app_json(['ok' => false, 'message' => 'Catatan yang mau diberi bukti sudah tidak ada.'], 404);
        }
        if (!app_can_manage_entity($user, $owner)) {
            app_json(['ok' => false, 'message' => 'Kamu hanya bisa menambah bukti pada catatanmu sendiri.'], 403);
        }
        try {
            $receipt = app_receipt_payload($input);
        } catch (RuntimeException $error) {
            app_json(['ok' => false, 'message' => 'Bukti gambar belum bisa dipakai: ' . $error->getMessage()], 422);
        }
        if ($receipt === null) {
            app_json(['ok' => false, 'message' => 'Pilih foto bukti terlebih dahulu.'], 422);
        }
        $pdo->beginTransaction();
        try {
            $attachmentId = app_save_receipt($pdo, $entityType, (int) $entityId, $receipt, (int) $user['id'], $now);
            $pdo->commit();
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $error;
        }
        app_json([
            'ok' => true,
            'message' => 'Bukti gambar (' . app_format_bytes((int) strlen((string) $receipt['bytes'])) . ') berhasil disimpan.',
            'attachment' => [
                'id' => $attachmentId,
                'mime' => (string) $receipt['mime'],
                'bytes' => strlen((string) $receipt['bytes']),
                'width' => (int) $receipt['width'],
                'height' => (int) $receipt['height'],
                'url' => '/api.php?action=attachment&id=' . $attachmentId,
            ],
        ]);
    }

    if ($action === 'attachment/delete' && $method === 'POST') {
        $id = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);
        if (!$id || $id < 1) {
            app_json(['ok' => false, 'message' => 'Bukti tidak ditemukan.'], 422);
        }
        $query = $pdo->prepare('SELECT entity_type, entity_id, uploaded_by FROM attachments WHERE id = :id LIMIT 1');
        $query->execute([':id' => $id]);
        $record = $query->fetch();
        if (!$record) {
            app_json(['ok' => false, 'message' => 'Bukti sudah tidak ada.'], 404);
        }
        $owner = app_entity_owner_id($pdo, (string) $record['entity_type'], (int) $record['entity_id']);
        if ((int) $record['uploaded_by'] !== (int) $user['id'] && !app_can_manage_entity($user, $owner)) {
            app_json(['ok' => false, 'message' => 'Kamu hanya bisa menghapus bukti milik catatanmu sendiri.'], 403);
        }
        $delete = $pdo->prepare('DELETE FROM attachments WHERE id = :id');
        $delete->execute([':id' => $id]);
        app_json(['ok' => true, 'message' => 'Bukti gambar dihapus. Catatan keuangannya tetap tersimpan.']);
    }

    if ($action === 'password/change' && $method === 'POST') {
        $current = app_scalar_string($input['current_password'] ?? '');
        $new = app_scalar_string($input['new_password'] ?? '');
        if (!app_valid_new_password($new)) {
            app_json(['ok' => false, 'message' => 'Kata sandi baru harus 12–72 byte (huruf ASCII: 12–72 karakter).'], 422);
        }
        $query = $pdo->prepare('SELECT password_hash FROM users WHERE id = :id');
        $query->execute([':id' => $user['id']]);
        $hash = $query->fetchColumn();
        if ($hash === false || !password_verify($current, (string) $hash)) {
            app_json(['ok' => false, 'message' => 'Kata sandi lama tidak sesuai.'], 422);
        }
        $update = $pdo->prepare('UPDATE users SET password_hash = :hash WHERE id = :id');
        $newHash = password_hash($new, PASSWORD_DEFAULT);
        $update->execute([':hash' => $newHash, ':id' => $user['id']]);
        session_regenerate_id(true);
        app_bind_auth_session($newHash);
        app_json(['ok' => true, 'message' => 'Kata sandi berhasil diganti.']);
    }

    if ($action === '2fa/setup' && $method === 'POST') {
        $current = app_scalar_string($input['current_password'] ?? '');
        $query = $pdo->prepare('SELECT password_hash, totp_enabled_at FROM users WHERE id = :id LIMIT 1');
        $query->execute([':id' => $user['id']]);
        $uRow = $query->fetch();
        if (!$uRow || !password_verify($current, (string) $uRow['password_hash'])) {
            app_json(['ok' => false, 'message' => 'Kata sandi saat ini tidak sesuai.'], 422);
        }
        if (!empty($uRow['totp_enabled_at'])) {
            app_json(['ok' => false, 'message' => 'Verifikasi 2 langkah sudah aktif. Nonaktifkan dulu jika ingin mengganti perangkat Authenticator.'], 422);
        }
        $secret = app_totp_generate_secret(20);
        $_SESSION['totp_setup'] = [
            'secret' => $secret,
            'expires_at' => time() + 600,
        ];
        $uri = app_totp_otpauth_uri((string) $user['username'], $secret, 'Rumahku');
        app_json([
            'ok' => true,
            'secret' => $secret,
            'secret_formatted' => app_totp_format_secret($secret),
            'otpauth_uri' => $uri,
            'qr_svg' => app_qr_svg_data_uri($uri),
            'message' => 'Scan QR Code atau salin kunci rahasia ke aplikasi Authenticator, lalu masukkan 6 digit kodenya.',
        ]);
    }

    if ($action === '2fa/enable' && $method === 'POST') {
        $setup = $_SESSION['totp_setup'] ?? null;
        if (!is_array($setup) || empty($setup['secret']) || (int) ($setup['expires_at'] ?? 0) < time()) {
            unset($_SESSION['totp_setup']);
            app_json(['ok' => false, 'message' => 'Sesi pengaturan 2FA sudah kedaluwarsa. Klik mulai persiapan 2FA lagi.'], 422);
        }
        $code = trim(app_scalar_string($input['code'] ?? ''));
        $secret = (string) $setup['secret'];
        $matchedSlice = app_totp_verify($secret, $code);
        if ($matchedSlice === null) {
            app_json(['ok' => false, 'message' => 'Kode 6 digit belum cocok. Pastikan jam HP otomatis, lalu ketik kode terbaru dari Authenticator.'], 422);
        }
        app_notification_slot($pdo, 'totp_used:' . (int) $user['id'] . ':' . $matchedSlice, 1, 120, time());
        $backups = app_totp_generate_backup_codes(8);
        $encryptedSecret = app_totp_encrypt_for_user((int) $user['id'], $secret);
        $update = $pdo->prepare('UPDATE users SET totp_secret = :secret, totp_backup_hashes = :backups, totp_enabled_at = :enabled_at WHERE id = :id');
        $update->execute([
            ':secret' => $encryptedSecret,
            ':backups' => json_encode($backups['hashes']),
            ':enabled_at' => $now,
            ':id' => $user['id'],
        ]);
        unset($_SESSION['totp_setup']);
        app_json([
            'ok' => true,
            'backup_codes' => $backups['plain'],
            'message' => 'Verifikasi 2 langkah (2FA) berhasil diaktifkan! Simpan 8 kode pemulihan darurat ini di tempat aman.',
        ]);
    }

    if ($action === '2fa/disable' && $method === 'POST') {
        $current = app_scalar_string($input['current_password'] ?? '');
        $code = trim(app_scalar_string($input['code'] ?? ''));
        $query = $pdo->prepare('SELECT password_hash, totp_secret, totp_backup_hashes, totp_enabled_at FROM users WHERE id = :id LIMIT 1');
        $query->execute([':id' => $user['id']]);
        $uRow = $query->fetch();
        if (!$uRow || !password_verify($current, (string) $uRow['password_hash'])) {
            app_json(['ok' => false, 'message' => 'Kata sandi saat ini tidak sesuai.'], 422);
        }
        if (empty($uRow['totp_enabled_at']) || empty($uRow['totp_secret'])) {
            app_json(['ok' => false, 'message' => 'Verifikasi 2 langkah memang belum aktif.'], 422);
        }
        $tfaBucket = '2fa_disable:id:' . (int) $user['id'];
        app_limit_login($pdo, $tfaBucket);
        $plainSecret = app_totp_decrypt_for_user((int) $user['id'], (string) $uRow['totp_secret']);
        $matchedSlice = app_totp_verify($plainSecret, $code);
        if ($matchedSlice === null) {
            $hashes = json_decode((string) ($uRow['totp_backup_hashes'] ?? '[]'), true);
            $consumed = app_totp_consume_backup_code($code, is_array($hashes) ? $hashes : []);
            if (!$consumed['matched']) {
                app_record_login_failure($pdo, $tfaBucket);
                app_json(['ok' => false, 'message' => 'Kode OTP atau kode pemulihan tidak sesuai.'], 422);
            }
        }
        app_clear_login_pair($pdo, $tfaBucket);
        $update = $pdo->prepare('UPDATE users SET totp_secret = NULL, totp_backup_hashes = NULL, totp_enabled_at = NULL WHERE id = :id');
        $update->execute([':id' => $user['id']]);
        unset($_SESSION['totp_setup']);
        app_json(['ok' => true, 'message' => 'Verifikasi 2 langkah berhasil dinonaktifkan.']);
    }

    if ($action === 'users/list' && $method === 'GET') {
        app_require_admin($user);
        $query = $pdo->query('SELECT id, username, display_name, role, phone, totp_enabled_at, created_at FROM users ORDER BY CASE WHEN role = \'admin\' THEN 0 ELSE 1 END, display_name ASC');
        app_json(['ok' => true, 'users' => array_map(static function (array $row): array {
            return ['id' => (int) $row['id'], 'username' => $row['username'], 'name' => $row['display_name'], 'role' => $row['role'], 'phone' => (string) ($row['phone'] ?? ''), 'totp_enabled' => !empty($row['totp_enabled_at']), 'created_at' => $row['created_at']];
        }, $query->fetchAll())]);
    }

    if ($action === 'users/create' && $method === 'POST') {
        app_require_admin($user);
        $username = trim(app_scalar_string($input['username'] ?? ''));
        $name = trim(app_scalar_string($input['name'] ?? ''));
        $password = app_scalar_string($input['password'] ?? '');
        $phoneRaw = trim(app_scalar_string($input['phone'] ?? ''));
        $phone = $phoneRaw !== '' ? app_normalize_whatsapp_target($phoneRaw) : null;
        if (!preg_match('/^[A-Za-z0-9._-]{3,32}$/', $username) || $name === '' || strlen($name) > 80 || !app_valid_new_password($password)) {
            app_json(['ok' => false, 'message' => 'Username 3–32 karakter, nama wajib diisi, dan password 12–72 byte.'], 422);
        }
        if ($phoneRaw !== '' && $phone === null) {
            app_json(['ok' => false, 'message' => 'Nomor HP tidak valid. Contoh: 08123456789'], 422);
        }
        $exists = $pdo->prepare('SELECT COUNT(*) FROM users WHERE LOWER(username) = LOWER(:username)');
        $exists->execute([':username' => $username]);
        if ((int) $exists->fetchColumn() > 0) {
            app_json(['ok' => false, 'message' => 'Username tersebut sudah digunakan.'], 409);
        }
        $insert = $pdo->prepare('INSERT INTO users (username, display_name, password_hash, role, phone, created_at) VALUES (:username, :name, :hash, :role, :phone, :created)');
        $insert->execute([
            ':username' => $username, ':name' => $name,
            ':hash' => password_hash($password, PASSWORD_DEFAULT),
            ':role' => 'member', ':phone' => $phone ?? '', ':created' => $now,
        ]);
        app_json(['ok' => true, 'message' => 'Akun anggota berhasil dibuat.' . ($phone ? ' Nomor HP tersimpan.' : '')]);
    }

    if ($action === 'users/reset-password' && $method === 'POST') {
        app_require_admin($user);
        $id = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);
        $password = app_scalar_string($input['password'] ?? '');
        if (!$id || $id < 1 || $id === $user['id'] || !app_valid_new_password($password)) {
            app_json(['ok' => false, 'message' => 'Pilih anggota dan kata sandi baru (12–72 byte).'], 422);
        }
        $query = $pdo->prepare("SELECT id FROM users WHERE id = :id AND role = 'member'");
        $query->execute([':id' => $id]);
        if (!$query->fetchColumn()) {
            app_json(['ok' => false, 'message' => 'Akun anggota tidak ditemukan.'], 404);
        }
        $update = $pdo->prepare('UPDATE users SET password_hash = :hash WHERE id = :id');
        $update->execute([':hash' => password_hash($password, PASSWORD_DEFAULT), ':id' => $id]);
        app_json(['ok' => true, 'message' => 'Kata sandi anggota berhasil diatur ulang.']);
    }

    if ($action === 'users/reset-2fa' && $method === 'POST') {
        app_require_admin($user);
        $id = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);
        if (!$id || $id < 1 || $id === $user['id']) {
            app_json(['ok' => false, 'message' => 'Pilih anggota rumah yang ingin direset 2FA-nya.'], 422);
        }
        $query = $pdo->prepare("SELECT id FROM users WHERE id = :id AND role = 'member'");
        $query->execute([':id' => $id]);
        if (!$query->fetchColumn()) {
            app_json(['ok' => false, 'message' => 'Akun anggota tidak ditemukan.'], 404);
        }
        $update = $pdo->prepare('UPDATE users SET totp_secret = NULL, totp_backup_hashes = NULL, totp_enabled_at = NULL WHERE id = :id');
        $update->execute([':id' => $id]);
        app_json(['ok' => true, 'message' => '2FA anggota berhasil direset. Anggota dapat masuk kembali dengan kata sandi.']);
    }

    if ($action === 'settings/get' && $method === 'GET') {
        $credentials = app_whatsapp_credentials();
        $isAdmin = $user['role'] === 'admin';
        $database = null;
        if ($isAdmin) {
            $summary = app_database_summary();
            $database = [
                'driver' => $summary['driver'],
                'file' => $summary['file'],
                'total_rows' => $summary['total_rows'],
                'attachment_count' => $summary['attachment_count'],
                'attachment_size' => app_format_bytes((int) $summary['attachment_bytes']),
                'tables' => $summary['tables'],
                'secrets_encrypted' => app_encryption_key_bytes() !== null,
            ];
        }
        $whatsappBot = null;
        if ($isAdmin) {
            $contacts = [];
            foreach (app_wa_contacts() as $contact) {
                $contacts[] = [
                    'id' => (int) $contact['id'],
                    'phone' => (string) $contact['phone'],
                    'name' => (string) $contact['name'],
                    'access' => (string) $contact['access'],
                    'active' => (int) $contact['active'] === 1,
                    'last_message_at' => $contact['last_message_at'] !== null ? (string) $contact['last_message_at'] : '',
                ];
            }
            $monthly = app_wa_monthly_settings();
            $whatsappBot = [
                'webhook_url' => app_wa_webhook_url(),
                'contacts' => $contacts,
                'monthly' => [
                    'enabled' => $monthly['enabled'],
                    'day' => $monthly['day'],
                    'time' => $monthly['time'],
                    'last_key' => (string) app_setting('wa_monthly_last_key', ''),
                    'last_label' => (string) app_setting('wa_monthly_last_key', '') !== '' ? app_wa_month_label((string) app_setting('wa_monthly_last_key', '')) : '',
                    'last_at' => (string) app_setting('wa_monthly_last_at', ''),
                ],
            ];
        }
        // Pengaturan penerima notifikasi (batas device & pilihan user)
        $notify = null;
        $notifyPreview = null;
        $houseUsers = null;
        if ($isAdmin) {
            $notify = app_wa_notify_settings();
            $notifyPreview = app_wa_notify_targets();
            // Daftar anggota rumah beserta nomor HP untuk dipilih
            $list = $pdo->query('SELECT id, username, display_name, phone FROM users ORDER BY display_name ASC')->fetchAll();
            $houseUsers = array_map(static fn(array $r) => [
                'id' => (int) $r['id'],
                'username' => (string) $r['username'],
                'name' => (string) $r['display_name'],
                'phone' => (string) ($r['phone'] ?? ''),
                'phone_normalized' => app_normalize_whatsapp_target((string) ($r['phone'] ?? '')),
            ], $list);
        }
        $tfaQuery = $pdo->prepare('SELECT totp_enabled_at, totp_backup_hashes FROM users WHERE id = :id LIMIT 1');
        $tfaQuery->execute([':id' => $user['id']]);
        $tfaRow = $tfaQuery->fetch() ?: [];
        $backupArr = json_decode((string) ($tfaRow['totp_backup_hashes'] ?? '[]'), true);
        app_json([
            'ok' => true,
            'two_factor' => [
                'enabled' => !empty($tfaRow['totp_enabled_at']),
                'enabled_at' => (string) ($tfaRow['totp_enabled_at'] ?? ''),
                'backup_remaining' => is_array($backupArr) ? count($backupArr) : 0,
            ],
            'google_calendar' => $isAdmin ? app_gc_status() : null,
            'gemini' => $isAdmin ? app_gemini_status() : null,
            'can_manage_whatsapp' => $isAdmin,
            'whatsapp' => [
                'connected' => $credentials['token'] !== '' && $credentials['target'] !== '',
                'target' => $isAdmin ? $credentials['target'] : '',
                'token_hint' => $isAdmin && $credentials['token'] !== '' ? '••••••••' . substr($credentials['token'], -4) : '',
            ],
            'whatsapp_bot' => $whatsappBot,
            'whatsapp_notify' => $notify,
            'whatsapp_notify_targets' => $notifyPreview,
            'house_users' => $houseUsers,
            'database' => $database,
        ]);
    }

    // Memeriksa token Fonnte dan status perangkat WhatsApp tanpa menyimpan apa pun.
    if ($action === 'whatsapp/device' && $method === 'POST') {
        app_require_admin($user);
        $token = trim(app_scalar_string($input['token'] ?? ''));
        if ($token === '') {
            $token = app_whatsapp_credentials()['token'];
        }
        if ($token === '') {
            app_json(['ok' => false, 'message' => 'Masukkan token perangkat Fonnte terlebih dahulu.'], 422);
        }
        $device = app_whatsapp_device($token);
        if (!($device['ok'] ?? false)) {
            app_json(['ok' => false, 'message' => (string) ($device['description'] ?? 'Perangkat tidak bisa diperiksa.')], 422);
        }
        $label = (string) ($device['device'] ?? '');
        $message = (string) ($device['description'] ?? '');
        if ($device['connected'] ?? false) {
            $details = [];
            if ($device['name'] !== '') {
                $details[] = 'nama perangkat: ' . $device['name'];
            }
            if ($device['quota'] !== '') {
                $details[] = 'sisa kuota: ' . $device['quota'];
            }
            if ($device['package'] !== '') {
                $details[] = 'paket: ' . $device['package'];
            }
            $message = 'Perangkat WhatsApp ' . ($label !== '' ? $label . ' ' : '') . 'terhubung.'
                . ($details !== [] ? ' (' . implode(' · ', $details) . ')' : '');
        }
        app_json([
            'ok' => true,
            'connected' => (bool) ($device['connected'] ?? false),
            'device' => $label,
            'device_status' => (string) ($device['device_status'] ?? ''),
            'quota' => (string) ($device['quota'] ?? ''),
            'package' => (string) ($device['package'] ?? ''),
            'message' => $message,
        ]);
    }

    if ($action === 'whatsapp/save' && $method === 'POST') {
        app_require_admin($user);
        $currentCredentials = app_whatsapp_credentials();
        $token = trim(app_scalar_string($input['token'] ?? ''));
        $targetInput = trim(app_scalar_string($input['target'] ?? ''));
        if ($token === '') {
            $token = $currentCredentials['token'];
        }
        if ($targetInput === '') {
            $targetInput = $currentCredentials['target'];
        }
        if ($token === '' || $targetInput === '') {
            app_json(['ok' => false, 'message' => 'Token perangkat Fonnte dan nomor WhatsApp tujuan harus diisi.'], 422);
        }
        $device = app_whatsapp_device($token);
        if (!($device['ok'] ?? false)) {
            app_json(['ok' => false, 'message' => (string) ($device['description'] ?? 'Token Fonnte tidak bisa diverifikasi.')], 422);
        }
        if (!($device['connected'] ?? false)) {
            $deviceNumber = (string) ($device['device'] ?? '');
            app_json([
                'ok' => false,
                'message' => 'Token valid, tetapi perangkat WhatsApp'
                    . ($deviceNumber !== '' ? ' ' . $deviceNumber : '')
                    . ' belum terhubung. Buka dashboard Fonnte lalu scan QR untuk menyambungkannya, kemudian simpan lagi.',
            ], 422);
        }
        $target = app_normalize_whatsapp_target($targetInput);
        if ($target === null) {
            app_json(['ok' => false, 'message' => 'Nomor WhatsApp tujuan tidak valid. Contoh: 08123456789 atau 628123456789.'], 422);
        }
        if (app_whatsapp_number_registered($token, $target) === false) {
            app_json(['ok' => false, 'message' => 'Nomor ' . $target . ' tidak terdaftar di WhatsApp. Periksa nomornya lalu coba lagi.'], 422);
        }
        app_set_setting('fonnte_token', $token);
        app_set_setting('fonnte_target', $target);
        $deviceNumber = app_normalize_whatsapp_target((string) ($device['device'] ?? ''));
        if ($deviceNumber !== null) {
            app_set_setting('wa_device_number', $deviceNumber);
        }
        // Bersihkan pengaturan bot Telegram dari versi lama supaya token lamanya tidak tertinggal.
        $delete = $pdo->prepare("DELETE FROM app_settings WHERE setting_key IN ('telegram_bot_token', 'telegram_chat_id')");
        $delete->execute();
        $deviceLabel = (string) ($device['device'] ?? '');
        $test = app_send_whatsapp("✅ Notifikasi WhatsApp rumah berhasil terhubung.\nKabar pengingat akan dikirim ke nomor ini.");
        app_json([
            'ok' => true,
            'message' => ($test['ok'] ?? false)
                ? 'Perangkat WhatsApp' . ($deviceLabel !== '' ? ' ' . $deviceLabel : '') . ' tersambung. Pesan percobaan sudah dikirim.'
                : 'Token dan nomor tersimpan, tetapi pesan percobaan gagal: ' . (string) ($test['description'] ?? 'periksa koneksi perangkat Fonnte.'),
            'whatsapp_sent' => (bool) ($test['ok'] ?? false),
            'target' => $target,
        ]);
    }

    if ($action === 'whatsapp/test' && $method === 'POST') {
        app_require_admin($user);
        $test = app_send_whatsapp("✅ Pesan percobaan notifikasi pengingat rumah.\nPerangkat Fonnte dan nomor tujuan sudah terhubung.");
        app_notification_reject_if_limited($test);
        if (!($test['ok'] ?? false)) {
            app_json(['ok' => false, 'message' => (string) ($test['description'] ?? 'Pesan tidak dapat dikirim.')], 422);
        }
        app_json(['ok' => true, 'message' => 'Pesan percobaan berhasil dikirim ke WhatsApp.']);
    }

    if ($action === 'whatsapp/contact/save' && $method === 'POST') {
        app_require_admin($user);
        $result = app_wa_save_contact([
            'id' => $input['id'] ?? null,
            'phone' => $input['phone'] ?? '',
            'name' => $input['name'] ?? '',
            'access' => $input['access'] ?? 'member',
            'active' => $input['active'] ?? 1,
        ]);
        if (!($result['ok'] ?? false)) {
            app_json(['ok' => false, 'message' => (string) ($result['message'] ?? 'Nomor tidak bisa disimpan.')], 422);
        }
        app_json(['ok' => true, 'message' => (string) $result['message'], 'id' => (int) ($result['id'] ?? 0)]);
    }

    if ($action === 'whatsapp/contact/toggle' && $method === 'POST') {
        app_require_admin($user);
        $id = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);
        if (!$id || $id < 1) {
            app_json(['ok' => false, 'message' => 'Nomor bot tidak ditemukan.'], 422);
        }
        $active = app_wa_toggle_contact((int) $id);
        if ($active === null) {
            app_json(['ok' => false, 'message' => 'Nomor bot sudah tidak ada.'], 404);
        }
        app_json(['ok' => true, 'message' => $active ? 'Nomor diaktifkan kembali.' : 'Akses nomor dinonaktifkan.']);
    }

    if ($action === 'whatsapp/contact/delete' && $method === 'POST') {
        app_require_admin($user);
        $id = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);
        if (!$id || $id < 1 || !app_wa_delete_contact((int) $id)) {
            app_json(['ok' => false, 'message' => 'Nomor bot tidak ditemukan.'], 404);
        }
        app_json(['ok' => true, 'message' => 'Nomor dihapus dari daftar bot.']);
    }

    if ($action === 'whatsapp/monthly/save' && $method === 'POST') {
        app_require_admin($user);
        $enabled = app_scalar_string($input['enabled'] ?? '0', '0') === '1';
        $result = app_wa_save_monthly_settings($enabled, trim(app_scalar_string($input['day'] ?? 'last', 'last')), trim(app_scalar_string($input['time'] ?? '20:00', '20:00')));
        if (!($result['ok'] ?? false)) {
            app_json(['ok' => false, 'message' => (string) $result['message']], 422);
        }
        app_json(['ok' => true, 'message' => (string) $result['message']]);
    }

    // Kirim laporan satu bulan sekarang juga ke semua nomor tujuan.
    if ($action === 'whatsapp/report/send' && $method === 'POST') {
        app_require_admin($user);
        $month = trim(app_scalar_string($input['month'] ?? ''));
        if ($month === '') {
            $month = date('Y-m');
        }
        if (!app_valid_month($month)) {
            app_json(['ok' => false, 'message' => 'Format bulan harus YYYY-MM, misalnya 2026-10.'], 422);
        }
        $result = app_wa_send_monthly_report($month, true);
        app_json([
            'ok' => (int) ($result['sent'] ?? 0) > 0,
            'message' => (string) ($result['message'] ?? 'Laporan tidak terkirim.'),
            'sent' => (int) ($result['sent'] ?? 0),
            'failed' => (int) ($result['failed'] ?? 0),
            'recipients' => (int) ($result['recipients'] ?? 0),
        ], (int) ($result['sent'] ?? 0) > 0 ? 200 : 422);
    }

    if ($action === 'whatsapp/webhook/reset' && $method === 'POST') {
        app_require_admin($user);
        app_wa_reset_webhook_secret();
        app_json(['ok' => true, 'message' => 'Kunci webhook diganti. Tempel alamat baru di dashboard Fonnte.', 'webhook_url' => app_wa_webhook_url()]);
    }

    // Simpan pengaturan penerima notifikasi: batas device & pilihan user yang dapat notif
    if ($action === 'whatsapp/notify/save' && $method === 'POST') {
        app_require_admin($user);
        // Input bisa berupa array targets/user_ids/types atau JSON string
        $payload = $input;
        // Normalisasi: frontend mengirim { max_devices, targets, user_ids, types }
        if (isset($payload['targets']) && is_string($payload['targets'])) {
            $payload['targets'] = json_decode($payload['targets'], true) ?? preg_split('/[\\s,;\\n]+/', $payload['targets']);
        }
        $result = app_wa_notify_save_settings([
            'max_devices' => $payload['max_devices'] ?? $payload['maxDevices'] ?? 5,
            'targets' => $payload['targets'] ?? $payload['extraTargets'] ?? [],
            'user_ids' => $payload['user_ids'] ?? $payload['userIds'] ?? [],
            'types' => $payload['types'] ?? ['reminders', 'finance'],
        ]);
        if (!($result['ok'] ?? false)) {
            app_json(['ok' => false, 'message' => (string) $result['message']], 422);
        }
        app_json(['ok' => true, 'message' => (string) $result['message'], 'settings' => app_wa_notify_settings(), 'targets_preview' => app_wa_notify_targets()]);
    }

    // Update nomor HP milik anggota rumah (untuk penerima notifikasi)
    if ($action === 'users/phone/save' && $method === 'POST') {
        app_require_admin($user);
        $id = filter_var($input['id'] ?? $input['user_id'] ?? null, FILTER_VALIDATE_INT);
        $phoneRaw = trim(app_scalar_string($input['phone'] ?? ''));
        if (!$id || $id < 1) app_json(['ok' => false, 'message' => 'Pilih anggota rumah yang akan diatur nomornya.'], 422);
        $query = $pdo->prepare('SELECT id FROM users WHERE id = :id LIMIT 1');
        $query->execute([':id' => $id]);
        if (!$query->fetchColumn()) app_json(['ok' => false, 'message' => 'Anggota tidak ditemukan.'], 404);
        if ($phoneRaw === '') {
            $update = $pdo->prepare('UPDATE users SET phone = :phone WHERE id = :id');
            $update->execute([':phone' => '', ':id' => $id]);
            app_json(['ok' => true, 'message' => 'Nomor HP dihapus. User ini tidak akan menerima notifikasi via HP.']);
        }
        $phone = app_normalize_whatsapp_target($phoneRaw);
        if ($phone === null) app_json(['ok' => false, 'message' => 'Format nomor HP tidak valid. Contoh: 08123456789'], 422);
        $update = $pdo->prepare('UPDATE users SET phone = :phone WHERE id = :id');
        $update->execute([':phone' => $phone, ':id' => $id]);
        app_json(['ok' => true, 'message' => 'Nomor HP disimpan: ' . $phone]);
    }

    // Tes kirim ke semua penerima notifikasi (untuk cek multi-device)
    if ($action === 'whatsapp/notify/test' && $method === 'POST') {
        app_require_admin($user);
        $text = trim(app_scalar_string($input['message'] ?? ''));
        if ($text === '') $text = '🧪 Tes notifikasi multi-perangkat: jika kamu menerima ini, pengaturan penerima notifikasi sudah benar.';
        $result = app_send_whatsapp_broadcast($text);
        app_notification_reject_if_limited($result);
        if (!($result['ok'] ?? false)) app_json(['ok' => false, 'message' => (string) ($result['description'] ?? 'Gagal mengirim')], 422);
        app_json(['ok' => true, 'message' => (string) $result['description'], 'sent' => (int) ($result['sent'] ?? 0), 'failed' => (int) ($result['failed'] ?? 0)]);
    }

    if ($action === 'whatsapp/disconnect' && $method === 'POST') {
        app_require_admin($user);
        $delete = $pdo->prepare("DELETE FROM app_settings WHERE setting_key IN ('fonnte_token', 'fonnte_target', 'telegram_bot_token', 'telegram_chat_id')");
        $delete->execute();
        app_json(['ok' => true, 'message' => 'Koneksi WhatsApp (Fonnte) sudah dilepas.']);
    }

    app_json(['ok' => false, 'message' => 'Aksi tidak dikenal.'], 404);
} catch (Throwable $error) {
    error_log('[Keuangan rumah] ' . $error->getMessage());
    app_json(['ok' => false, 'message' => 'Terjadi kendala di server. Periksa konfigurasi database lalu coba lagi.'], 500);
}

function app_clean_transaction(array $row): array
{
    $row['id'] = (int) $row['id'];
    $row['amount'] = (int) $row['amount'];
    $row['user_id'] = (int) $row['user_id'];
    $row['account'] = app_wallet_normalize_account($row['account'] ?? null, 'bank') ?? 'bank';
    $row['transfer_id'] = isset($row['transfer_id']) && trim((string) $row['transfer_id']) !== '' ? (string) $row['transfer_id'] : null;
    $row['is_transfer'] = $row['transfer_id'] !== null;
    return $row;
}

function app_clean_reminder(array $row): array
{
    $row['id'] = (int) $row['id'];
    $row['created_by'] = (int) $row['created_by'];
    // has_time 0 = pengingat sepanjang hari (jam tidak ditentukan pengguna).
    $row['has_time'] = isset($row['has_time']) && (int) $row['has_time'] === 0 ? 0 : 1;
    return $row;
}
