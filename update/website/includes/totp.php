<?php
declare(strict_types=1);

/**
 * RFC 6238 TOTP (Google Authenticator / Authy compatible), Base32,
 * recovery backup codes, and self-contained ISO/IEC 18004 QR SVG generator
 * (no external image requests; secrets never leave the server).
 */

const APP_TOTP_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function app_totp_generate_secret(int $bytes = 20): string
{
    $raw = random_bytes(max(16, min(32, $bytes)));
    $bits = '';
    for ($i = 0, $len = strlen($raw); $i < $len; $i++) {
        $bits .= str_pad(decbin(ord($raw[$i])), 8, '0', STR_PAD_LEFT);
    }
    $out = '';
    for ($i = 0, $len = strlen($bits); $i < $len; $i += 5) {
        $chunk = str_pad(substr($bits, $i, 5), 5, '0', STR_PAD_RIGHT);
        $out .= APP_TOTP_ALPHABET[bindec($chunk)];
    }
    return $out;
}

function app_totp_base32_decode(string $secret): ?string
{
    $clean = strtoupper((string) preg_replace('/[\s=-]+/', '', $secret));
    if ($clean === '' || strlen($clean) < 16 || strlen($clean) > 128) {
        return null;
    }
    $bits = '';
    for ($i = 0, $len = strlen($clean); $i < $len; $i++) {
        $pos = strpos(APP_TOTP_ALPHABET, $clean[$i]);
        if ($pos === false) {
            return null;
        }
        $bits .= str_pad(decbin($pos), 5, '0', STR_PAD_LEFT);
    }
    $out = '';
    for ($i = 0, $len = intdiv(strlen($bits), 8) * 8; $i < $len; $i += 8) {
        $out .= chr((int) bindec(substr($bits, $i, 8)));
    }
    return $out === '' ? null : $out;
}

function app_totp_code(string $base32Secret, int $timeSlice): ?string
{
    $key = app_totp_base32_decode($base32Secret);
    if ($key === null || $timeSlice < 0) {
        return null;
    }
    $high = PHP_INT_SIZE >= 8 ? (($timeSlice >> 32) & 0xFFFFFFFF) : 0;
    $low = $timeSlice & 0xFFFFFFFF;
    $counter = pack('N2', $high, $low);
    $hmac = hash_hmac('sha1', $counter, $key, true);
    $offset = ord($hmac[19]) & 0x0F;
    $binary = ((ord($hmac[$offset]) & 0x7F) << 24)
        | ((ord($hmac[$offset + 1]) & 0xFF) << 16)
        | ((ord($hmac[$offset + 2]) & 0xFF) << 8)
        | (ord($hmac[$offset + 3]) & 0xFF);
    return str_pad((string) ($binary % 1000000), 6, '0', STR_PAD_LEFT);
}

function app_totp_at(string $base32Secret, ?int $timestamp = null): ?string
{
    return app_totp_code($base32Secret, intdiv($timestamp ?? time(), 30));
}

/**
 * Verifies a 6-digit TOTP code within +/- $window 30-second slices.
 * Returns the matched timeSlice integer on success (for replay blocking), or null on failure.
 */
function app_totp_verify(string $base32Secret, string $code, ?int $now = null, int $window = 1): ?int
{
    $normalized = (string) preg_replace('/[\s-]+/', '', $code);
    if (!preg_match('/^\d{6}$/', $normalized)) {
        return null;
    }
    $currentSlice = intdiv($now ?? time(), 30);
    $matchedSlice = null;
    for ($delta = -$window; $delta <= $window; $delta++) {
        $slice = $currentSlice + $delta;
        $expected = app_totp_code($base32Secret, $slice);
        if ($expected !== null && hash_equals($expected, $normalized)) {
            $matchedSlice = $slice;
        }
    }
    return $matchedSlice;
}

function app_totp_format_secret(string $secret): string
{
    return trim(chunk_split(strtoupper((string) preg_replace('/\s+/', '', $secret)), 4, ' '));
}

function app_totp_otpauth_uri(string $username, string $secret, string $issuer = 'Rumahku'): string
{
    $safeUser = substr(preg_replace('/[^a-zA-Z0-9._@-]/', '', $username) ?: 'admin', 0, 24);
    $safeIssuer = substr(preg_replace('/[^a-zA-Z0-9._ -]/', '', $issuer) ?: 'Rumahku', 0, 20);
    $label = rawurlencode($safeIssuer) . ':' . rawurlencode($safeUser);
    return 'otpauth://totp/' . $label . '?secret=' . rawurlencode($secret) . '&issuer=' . rawurlencode($safeIssuer) . '&digits=6&period=30';
}

/** @return array{plain: list<string>, hashes: list<string>} */
function app_totp_generate_backup_codes(int $count = 8): array
{
    $chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    $max = strlen($chars) - 1;
    $plain = [];
    $hashes = [];
    for ($i = 0; $i < $count; $i++) {
        $partA = '';
        $partB = '';
        for ($j = 0; $j < 4; $j++) {
            $partA .= $chars[random_int(0, $max)];
            $partB .= $chars[random_int(0, $max)];
        }
        $code = $partA . '-' . $partB;
        $plain[] = $code;
        $hashes[] = password_hash($partA . $partB, PASSWORD_DEFAULT);
    }
    return ['plain' => $plain, 'hashes' => $hashes];
}

/**
 * Checks and consumes a one-time backup recovery code.
 *
 * @param list<string> $hashes
 * @return array{matched: bool, remaining: list<string>}
 */
function app_totp_consume_backup_code(string $givenCode, array $hashes): array
{
    $clean = strtoupper((string) preg_replace('/[^a-zA-Z0-9]/', '', $givenCode));
    if (strlen($clean) !== 8) {
        return ['matched' => false, 'remaining' => $hashes];
    }
    $matchedIndex = null;
    foreach ($hashes as $idx => $hash) {
        if (is_string($hash) && $hash !== '' && password_verify($clean, $hash)) {
            $matchedIndex = $idx;
            break;
        }
    }
    if ($matchedIndex === null) {
        return ['matched' => false, 'remaining' => $hashes];
    }
    unset($hashes[$matchedIndex]);
    return ['matched' => true, 'remaining' => array_values($hashes)];
}

function app_totp_encrypt_for_user(int $userId, string $secret): string
{
    return app_encrypt_setting_value('user_totp:' . $userId, $secret);
}

function app_totp_decrypt_for_user(int $userId, string $stored): string
{
    if ($stored === '') {
        return '';
    }
    if (!str_starts_with($stored, 'enc:v1:')) {
        return $stored;
    }
    return app_decrypt_setting_value('user_totp:' . $userId, $stored);
}

/* ------------------------------------------------------------------ *
 * Pure-PHP ISO/IEC 18004 QR Code SVG Generator (Versions 4–6, EC L)
 * ------------------------------------------------------------------ */

function app_qr_gf_tables(): array
{
    static $tables = null;
    if ($tables !== null) {
        return $tables;
    }
    $exp = array_fill(0, 512, 0);
    $log = array_fill(0, 256, 0);
    $x = 1;
    for ($i = 0; $i < 255; $i++) {
        $exp[$i] = $x;
        $log[$x] = $i;
        $x <<= 1;
        if ($x & 0x100) {
            $x ^= 0x11D;
        }
    }
    for ($i = 255; $i < 512; $i++) {
        $exp[$i] = $exp[$i - 255];
    }
    $tables = [$exp, $log];
    return $tables;
}

/** @param list<int> $data @return list<int> */
function app_qr_rs_encode(array $data, int $ecCount): array
{
    [$exp, $log] = app_qr_gf_tables();
    $gen = [1];
    for ($i = 0; $i < $ecCount; $i++) {
        $next = array_fill(0, count($gen) + 1, 0);
        for ($j = 0, $gLen = count($gen); $j < $gLen; $j++) {
            $next[$j] ^= $gen[$j];
            $next[$j + 1] ^= $gen[$j] === 0 ? 0 : $exp[$log[$gen[$j]] + $i];
        }
        $gen = $next;
    }
    $rem = array_fill(0, $ecCount, 0);
    foreach ($data as $byte) {
        $factor = $byte ^ array_shift($rem);
        $rem[] = 0;
        if ($factor !== 0) {
            $logFactor = $log[$factor];
            for ($j = 0; $j < $ecCount; $j++) {
                $g = $gen[$j + 1];
                if ($g !== 0) {
                    $rem[$j] ^= $exp[$log[$g] + $logFactor];
                }
            }
        }
    }
    return $rem;
}

function app_qr_format_bits(int $ecLevelBits, int $mask): int
{
    $data = ($ecLevelBits << 3) | $mask;
    $rem = $data << 10;
    for ($i = 14; $i >= 10; $i--) {
        if (($rem >> $i) & 1) {
            $rem ^= (0x537 << ($i - 10));
        }
    }
    return (($data << 10) | $rem) ^ 0x5412;
}

function app_qr_svg_data_uri(string $payload): string
{
    $len = strlen($payload);
    // Spec table for EC Level L (ecBits = 0b01), Versions 4–6 (no Version Info block needed):
    // [version, size, totalData, ecPerBlock, blocks, alignCenters]
    $specs = [
        [4, 33, 80, 20, 1, [6, 26]],
        [5, 37, 108, 26, 1, [6, 30]],
        [6, 41, 136, 18, 2, [6, 34]],
    ];
    $spec = null;
    foreach ($specs as $candidate) {
        if ($len + 2 <= $candidate[2]) {
            $spec = $candidate;
            break;
        }
    }
    if ($spec === null) {
        return '';
    }
    [, $size, $totalData, $ecPerBlock, $blocks, $alignCenters] = $spec;

    // Encode byte-mode bit stream: mode 0100 + 8-bit length + payload + terminator
    $bits = '0100' . str_pad(decbin($len), 8, '0', STR_PAD_LEFT);
    for ($i = 0; $i < $len; $i++) {
        $bits .= str_pad(decbin(ord($payload[$i])), 8, '0', STR_PAD_LEFT);
    }
    $maxBits = $totalData * 8;
    $bits .= str_repeat('0', min(4, $maxBits - strlen($bits)));
    if (strlen($bits) % 8 !== 0) {
        $bits .= str_repeat('0', 8 - (strlen($bits) % 8));
    }
    $codewords = [];
    for ($i = 0, $bLen = strlen($bits); $i < $bLen; $i += 8) {
        $codewords[] = (int) bindec(substr($bits, $i, 8));
    }
    $padBytes = [0xEC, 0x11];
    $padIdx = 0;
    while (count($codewords) < $totalData) {
        $codewords[] = $padBytes[$padIdx % 2];
        $padIdx++;
    }

    // Split into blocks & compute Reed-Solomon EC codewords
    $blockLen = intdiv($totalData, $blocks);
    $dataBlocks = [];
    $ecBlocks = [];
    for ($b = 0; $b < $blocks; $b++) {
        $slice = array_slice($codewords, $b * $blockLen, $blockLen);
        $dataBlocks[] = $slice;
        $ecBlocks[] = app_qr_rs_encode($slice, $ecPerBlock);
    }
    $finalBytes = [];
    for ($i = 0; $i < $blockLen; $i++) {
        for ($b = 0; $b < $blocks; $b++) {
            $finalBytes[] = $dataBlocks[$b][$i];
        }
    }
    for ($i = 0; $i < $ecPerBlock; $i++) {
        for ($b = 0; $b < $blocks; $b++) {
            $finalBytes[] = $ecBlocks[$b][$i];
        }
    }

    // Build function patterns & reservation map
    $grid = array_fill(0, $size, array_fill(0, $size, 0));
    $reserved = array_fill(0, $size, array_fill(0, $size, false));

    $placeFinder = static function (int $r0, int $c0) use (&$grid, &$reserved, $size): void {
        for ($dr = -1; $dr <= 7; $dr++) {
            for ($dc = -1; $dc <= 7; $dc++) {
                $r = $r0 + $dr;
                $c = $c0 + $dc;
                if ($r < 0 || $r >= $size || $c < 0 || $c >= $size) {
                    continue;
                }
                $inOuter = $dr >= 0 && $dr <= 6 && $dc >= 0 && $dc <= 6;
                $onBorder = $dr === 0 || $dr === 6 || $dc === 0 || $dc === 6;
                $inInner = $dr >= 2 && $dr <= 4 && $dc >= 2 && $dc <= 4;
                $grid[$r][$c] = ($inOuter && ($onBorder || $inInner)) ? 1 : 0;
                $reserved[$r][$c] = true;
            }
        }
    };
    $placeFinder(0, 0);
    $placeFinder(0, $size - 7);
    $placeFinder($size - 7, 0);

    foreach ($alignCenters as $ar) {
        foreach ($alignCenters as $ac) {
            if ($reserved[$ar][$ac]) {
                continue;
            }
            for ($dr = -2; $dr <= 2; $dr++) {
                for ($dc = -2; $dc <= 2; $dc++) {
                    $dist = max(abs($dr), abs($dc));
                    $grid[$ar + $dr][$ac + $dc] = ($dist === 2 || $dist === 0) ? 1 : 0;
                    $reserved[$ar + $dr][$ac + $dc] = true;
                }
            }
        }
    }

    for ($i = 8; $i < $size - 8; $i++) {
        if (!$reserved[6][$i]) {
            $grid[6][$i] = ($i % 2 === 0) ? 1 : 0;
            $reserved[6][$i] = true;
        }
        if (!$reserved[$i][6]) {
            $grid[$i][6] = ($i % 2 === 0) ? 1 : 0;
            $reserved[$i][6] = true;
        }
    }

    // Dark module & reserve format information strips
    $grid[$size - 8][8] = 1;
    $reserved[$size - 8][8] = true;
    for ($i = 0; $i <= 8; $i++) {
        $reserved[8][$i] = true;
        $reserved[$i][8] = true;
    }
    for ($i = 0; $i < 8; $i++) {
        $reserved[8][$size - 1 - $i] = true;
        $reserved[$size - 1 - $i][8] = true;
    }

    // Zig-zag module placement
    $allBits = '';
    foreach ($finalBytes as $byte) {
        $allBits .= str_pad(decbin($byte), 8, '0', STR_PAD_LEFT);
    }
    $bitIdx = 0;
    $totalBits = strlen($allBits);
    $upward = true;
    for ($col = $size - 1; $col >= 1; $col -= 2) {
        if ($col === 6) {
            $col--;
        }
        for ($step = 0; $step < $size; $step++) {
            $row = $upward ? ($size - 1 - $step) : $step;
            for ($dx = 0; $dx <= 1; $dx++) {
                $c = $col - $dx;
                if ($reserved[$row][$c]) {
                    continue;
                }
                $bit = $bitIdx < $totalBits ? ($allBits[$bitIdx] === '1' ? 1 : 0) : 0;
                $bitIdx++;
                // Mask 0: (row + col) % 2 === 0
                if (($row + $c) % 2 === 0) {
                    $bit ^= 1;
                }
                $grid[$row][$c] = $bit;
            }
        }
        $upward = !$upward;
    }

    // Write format info for EC Level L (0b01) + Mask 0 (MSB bit 14 -> LSB bit 0 per ISO/IEC 18004 Fig. 25)
    $fmt = app_qr_format_bits(0b01, 0);
    $fmtCoordsA = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
    for ($i = 0; $i < 15; $i++) {
        $bit = ($fmt >> (14 - $i)) & 1;
        [$r, $c] = $fmtCoordsA[$i];
        $grid[$r][$c] = $bit;
        if ($i < 7) {
            $grid[$size - 1 - $i][8] = $bit;
        } else {
            $grid[8][$size - 15 + $i] = $bit;
        }
    }

    $margin = 3;
    $view = $size + $margin * 2;
    $path = '';
    for ($r = 0; $r < $size; $r++) {
        for ($c = 0; $c < $size; $c++) {
            if ($grid[$r][$c] === 1) {
                $x = $c + $margin;
                $y = $r + $margin;
                $path .= "M{$x} {$y}h1v1h-1z";
            }
        }
    }
    $svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' . $view . ' ' . $view . '" shape-rendering="crispEdges">'
        . '<rect width="' . $view . '" height="' . $view . '" fill="#ffffff"/>'
        . '<path d="' . $path . '" fill="#10252b"/></svg>';
    return 'data:image/svg+xml;base64,' . base64_encode($svg);
}
