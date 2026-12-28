-- =====================================================================
--  Pembaruan database untuk instalasi lama (MySQL / MariaDB)
-- =====================================================================
--  Jalankan file ini kalau database kamu sudah pernah dibuat oleh versi
--  aplikasi sebelumnya dan kamu ingin memastikan semua tabel/kolom baru
--  tersedia (termasuk tabel "attachments" untuk bukti gambar dan
--  "wa_contacts" untuk nomor bot WhatsApp).
--
--  Semua perintah aman diulang: tabel dibuat hanya jika belum ada, dan
--  kolom ditambahkan hanya jika belum ada. Tidak ada data yang dihapus.
--
--  Cara pakai: phpMyAdmin -> pilih database rumah -> tab SQL -> tempel
--  isi file ini -> Go. (Aplikasi juga menjalankan pembaruan ini sendiri
--  secara otomatis setiap kali dibuka.)
-- =====================================================================

-- 1. Tabel bukti gambar (transaksi & pengingat) -----------------------
CREATE TABLE IF NOT EXISTS attachments (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    entity_type VARCHAR(16) NOT NULL,
    entity_id INT UNSIGNED NOT NULL,
    mime VARCHAR(40) NOT NULL,
    file_name VARCHAR(140) NOT NULL DEFAULT '',
    byte_size INT UNSIGNED NOT NULL,
    width INT UNSIGNED NOT NULL DEFAULT 0,
    height INT UNSIGNED NOT NULL DEFAULT 0,
    image_data MEDIUMBLOB NOT NULL,
    uploaded_by INT UNSIGNED NOT NULL,
    created_at DATETIME NOT NULL,
    KEY attachment_lookup (entity_type, entity_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Kolom pengingat yang dipakai notifikasi WhatsApp terjadwal -------
--    (abaikan pesan galat "Duplicate column name" bila kolomnya sudah ada)

ALTER TABLE reminders ADD COLUMN completed_at DATETIME NULL;
ALTER TABLE reminders ADD COLUMN due_notified_at DATETIME NULL;

-- 2b. Jam pada pengingat bersifat opsional. Kolom ini menandai apakah
--     penggunanya menentukan jam (1) atau hanya tanggal / sepanjang hari (0).
ALTER TABLE reminders ADD COLUMN has_time TINYINT(1) NOT NULL DEFAULT 1;

-- 3. Indeks bantu laporan (abaikan bila sudah ada) --------------------
--    Berguna saat isi tabel sudah banyak.

ALTER TABLE transactions ADD KEY transaction_date_lookup (transaction_date);
ALTER TABLE transactions ADD KEY transaction_user_lookup (user_id);
ALTER TABLE reminders ADD KEY reminder_due_lookup (status, reminder_at);


-- 4. Tabel nomor WhatsApp yang boleh memakai bot laporan --------------
CREATE TABLE IF NOT EXISTS wa_contacts (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    phone VARCHAR(60) NOT NULL UNIQUE,
    name VARCHAR(80) NOT NULL DEFAULT '',
    access VARCHAR(10) NOT NULL DEFAULT 'member',
    active TINYINT(1) NOT NULL DEFAULT 1,
    user_id INT UNSIGNED NULL,
    last_message_at DATETIME NULL,
    created_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Nomor HP anggota & Verifikasi 2 Langkah (2FA TOTP) ---------------
ALTER TABLE users ADD COLUMN phone VARCHAR(60) NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN totp_secret TEXT NULL;
ALTER TABLE users ADD COLUMN totp_backup_hashes TEXT NULL;
ALTER TABLE users ADD COLUMN totp_enabled_at DATETIME NULL;

-- 6. Pengaturan penerima notifikasi disimpan di app_settings sebagai JSON
--    (wa_notify_max_devices, wa_notify_targets, wa_notify_user_ids, wa_notify_types)
--    Tidak perlu tabel baru — aplikasi membuatnya otomatis saat menyimpan.

-- 7. Mutasi Bank & Mutasi Cash -------------------------------------------
--    account: 'bank' (default untuk data lama) atau 'cash'.
--    transfer_id: penanda pasangan tarik tunai (bank -> cash) / setor tunai
--    (cash -> bank). Baris lama yang kategorinya "Tarik tunai" akan diberi
--    pasangan cash otomatis oleh aplikasi pada startup berikutnya.
ALTER TABLE transactions ADD COLUMN account VARCHAR(10) NOT NULL DEFAULT 'bank';
ALTER TABLE transactions ADD COLUMN transfer_id VARCHAR(40) NULL;
ALTER TABLE transactions ADD KEY transaction_account_lookup (account, transaction_date);

-- Selesai. Cek di phpMyAdmin: tabel "attachments" harus muncul bersama
-- tabel transactions, reminders, monthly_targets, app_settings, users,
-- dan wa_contacts (nomor bot WhatsApp).

-- Master kategori; data lama di-backfill oleh aplikasi pada startup berikutnya.
CREATE TABLE IF NOT EXISTS categories (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    category_type VARCHAR(12) NOT NULL,
    name VARCHAR(40) NOT NULL,
    name_key VARCHAR(64) NOT NULL,
    UNIQUE (category_type, name_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Rencana pengeluaran per kategori -------------------------------------
-- percent_bp = persentase dari pemasukan dalam basis poin (1% = 100).
CREATE TABLE IF NOT EXISTS budget_plans (
    month_key CHAR(7) NOT NULL PRIMARY KEY,
    income BIGINT UNSIGNED NOT NULL,
    advice_json TEXT NULL,
    updated_by INT UNSIGNED NOT NULL,
    updated_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS budget_items (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    month_key CHAR(7) NOT NULL,
    category VARCHAR(40) NOT NULL,
    category_key VARCHAR(64) NOT NULL,
    basis VARCHAR(8) NOT NULL DEFAULT 'amount',
    percent_bp INT UNSIGNED NOT NULL,
    amount BIGINT UNSIGNED NOT NULL,
    UNIQUE (month_key, category_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
