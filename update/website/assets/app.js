(() => {
  'use strict';

  const boot = window.APP_BOOT || { user: null, csrf: '' };
  const appTimeZone = boot.timezone || 'Asia/Jakarta';
  const appRoot = document.getElementById('app');
  const modalRoot = document.getElementById('modal-root');
  const toastRoot = document.getElementById('toast-root');
  function syncBrowserThemeColor() {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = '#f8fafb';
  }
  const state = {
    user: boot.user,
    csrf: boot.csrf,
    page: 'dashboard',
    dashboard: null,
    dashboardMonth: currentMonth(),
    finance: null,
    cash: null,
    cashFilter: 'all',
    walletStartMonth: null,
    importAccount: 'bank',
    financeMonth: currentMonth(),
    budget: null,
    budgetMonth: currentMonth(),
    budgetDraft: null,
    transactionFilter: 'all',
    reminders: null,
    reminderFilter: 'all',
    reminderCategory: '',
    reminderPeriod: localDateValue(),
    members: null,
    settings: null,
    report: null,
    reportKey: '',
    reportAnchorDate: localDateValue(),
    reportCategory: '',
    reportKind: 'all',
    importType: null,
    importPreview: null,
    modalReceipt: null,
    proofContext: null,
    pending2fa: null,
    totpSetup: null,
    totpBackupCodes: null,
  };

  const ICONS = {
    home: '<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2h-4v-6H9v6H5a2 2 0 0 1-2-2z"/><path d="M9 21v-6h6v6"/>',
    wallet: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18M16 15h2"/><path d="M7 5V3h10v2"/>',
    bank: '<path d="M3 21h18M5 18h14M6 18v-7M10 18v-7M14 18v-7M18 18v-7M12 3 3 8h18l-9-5Z"/>',
    cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 12h.01M18 12h.01"/>',
    swap: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.7-1.4-2.4L5.3 15a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.7-1L9 7.4h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.7 1.4 2.4-1.4 1.1a8 8 0 0 1-.1 2z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    up: '<path d="M7 17 17 7M7 7h10v10"/>',
    down: '<path d="M7 7 17 17M17 7v10H7"/>',
    arrowRight: '<path d="M5 12h14M12 5l7 7-7 7"/>',
    arrowUp: '<path d="M12 19V5M5 12l7-7 7 7"/>',
    arrowDown: '<path d="M12 5v14m7-7-7 7-7-7"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    chart: '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-5 5"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    close: '<path d="m18 6-12 12M6 6l12 12"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    spark: '<path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3z"/><path d="m19 14 1 2.5 2.5 1-2.5 1L19 21l-1-2.5-2.5-1 2.5-1L19 14z"/>',
    shield: '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z"/><path d="m9 12 2 2 4-4"/>',
    logout: '<path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    send: '<path d="m22 2-7 20-4-9-9-4 20-7Z"/><path d="M22 2 11 13"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    receipt: '<path d="M4 3h16v18l-3-2-3 2-3-2-3 2-4-2z"/><path d="M8 8h8M8 12h8M8 16h4"/>',
    repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
    moon: '<path d="M20.2 15.7A8.6 8.6 0 0 1 8.3 3.8a8.8 8.8 0 1 0 11.9 11.9Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5M12 3v12"/>',
    clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5V3h6v1.5M9 10h6M9 14h6M9 18h3"/>',
    camera: '<path d="M4 8h3l1.6-2.4h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.4"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  };

  const NAV_ITEMS = [
    { id: 'dashboard', label: 'Ringkasan', icon: 'home' },
    { id: 'finance', label: 'Mutasi Bank', icon: 'bank' },
    { id: 'cash', label: 'Mutasi Cash', icon: 'cash' },
    { id: 'budget', label: 'Anggaran', icon: 'target' },
    { id: 'report', label: 'Laporan', icon: 'chart' },
    { id: 'reminders', label: 'Pengingat', icon: 'bell' },
    { id: 'members', label: 'Anggota', icon: 'users', admin: true },
  ];

  function icon(name, extraClass = '') {
    return `<svg class="${extraClass}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.spark}</svg>`;
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  }

  function zonedDateParts(date = new Date()) {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: appTimeZone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(date);
    return Object.fromEntries(parts.filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]));
  }

  function currentMonth() {
    const parts = zonedDateParts();
    return `${parts.year}-${parts.month}`;
  }

  function shiftMonth(monthValue, delta) {
    const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(monthValue || ''));
    if (!match) return currentMonth();
    const shifted = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1 + delta, 15));
    return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, '0')}`;
  }

  function localDateValue(date = new Date()) {
    const parts = zonedDateParts(date);
    return `${parts.year}-${parts.month}-${parts.day}`;
  }

  function localDateTimeValue(date = new Date()) {
    const parts = zonedDateParts(date);
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
  }

  function money(value) {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value || 0)).replace(/\u00a0/g, ' ');
  }

  // Grouping ribuan saat mengetik nominal: "300000" ditampilkan "300,000".
  // Nilai yang dikirim ke server tetap angka mentah (tanpa pemisah).
  function groupAmountValue(value) {
    const digits = String(value ?? '').replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '');
    if (!digits) return '';
    return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function groupedAmountNumber(value) {
    const digits = String(value ?? '').replace(/[^0-9]/g, '');
    return digits ? Number(digits) : NaN;
  }

  // Format ulang isi input nominal sambil menjaga posisi kursor per digit.
  function applyAmountGrouping(input) {
    if (!input || typeof input.value !== 'string') return;
    const raw = input.value;
    const cursor = typeof input.selectionStart === 'number' ? input.selectionStart : raw.length;
    const digitsBefore = raw.slice(0, cursor).replace(/[^0-9]/g, '').length;
    const grouped = groupAmountValue(raw);
    if (input.value === grouped) return;
    input.value = grouped;
    if (typeof input.setSelectionRange !== 'function') return;
    let pos = 0;
    let seen = 0;
    while (pos < grouped.length && seen < digitsBefore) {
      if (grouped[pos] >= '0' && grouped[pos] <= '9') seen += 1;
      pos += 1;
    }
    try { input.setSelectionRange(pos, pos); } catch (error) { /* posisi kursor tidak tersedia */ }
  }

  // Mutasi Bank & Mutasi Cash. Kategori transfer harus sama dengan server:
  // bank + keluar + "tarik tunai" -> cash + masuk; cash + keluar + "setor tunai" -> bank + masuk.
  function walletKey(value) {
    return String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  }
  function walletAccountOf(item) {
    return walletKey(item?.account) === 'cash' ? 'cash' : 'bank';
  }
  function walletLabel(account) {
    return account === 'cash' ? 'Cash' : 'Bank';
  }
  function walletTransferRole(account, kind, category) {
    const key = walletKey(category);
    const tarik = ['tarik tunai', 'penarikan tunai', 'tarikan tunai', 'ambil tunai'].includes(key);
    const setor = ['setor tunai', 'setoran tunai', 'menyetor tunai'].includes(key);
    if (tarik && account === 'bank' && kind === 'expense') return { side: 'source', otherAccount: 'cash', otherKind: 'income', otherCategory: 'Tarik tunai' };
    if (tarik && account === 'cash' && kind === 'income') return { side: 'mirror', otherAccount: 'bank', otherKind: 'expense', otherCategory: 'Tarik tunai' };
    if (setor && account === 'cash' && kind === 'expense') return { side: 'source', otherAccount: 'bank', otherKind: 'income', otherCategory: 'Setor tunai' };
    if (setor && account === 'bank' && kind === 'income') return { side: 'mirror', otherAccount: 'cash', otherKind: 'expense', otherCategory: 'Setor tunai' };
    return null;
  }
  function walletIsTransfer(item) {
    return !!(item?.is_transfer || item?.transfer_id);
  }
  // Fitur Mutasi Cash dimulai pada wallet_start_month dari server; tanggal
  // sebelum itu tidak dibuatkan pasangan dan tidak masuk Mutasi Cash.
  function walletBeforeStart(value) {
    const start = String(state.walletStartMonth || '');
    const text = String(value || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text) && !/^\d{4}-\d{2}$/.test(text)) return false;
    if (!/^\d{4}-\d{2}-01$/.test(start)) return false;
    return (text.length === 7 ? `${text}-01` : text) < start;
  }
  function walletStartLabel() {
    return state.walletStartMonth ? monthLabel(state.walletStartMonth.slice(0, 7)) : '';
  }
  // Lencana kecil pada baris mutasi transfer agar arah pindahnya terbaca.
  function walletTransferBadge(item) {
    if (!walletIsTransfer(item)) return '';
    const account = walletAccountOf(item);
    const role = walletTransferRole(account, item.kind, item.category);
    let text = 'Transfer antar-akun';
    if (role) text = role.side === 'source' ? `→ Mutasi ${walletLabel(role.otherAccount)}` : `← Mutasi ${walletLabel(role.otherAccount)}`;
    return `<span class="wallet-badge">${icon('swap')} ${escapeHtml(text)}</span>`;
  }

  function monthLabel(value) {
    if (!value) return '';
    const [year, month] = value.split('-').map(Number);
    return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, 15)));
  }

  function shortMonthLabel(value) {
    if (!value) return '';
    const [year, month] = value.split('-').map(Number);
    if (!year || !month) return value;
    return new Intl.DateTimeFormat('id-ID', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, 15)));
  }

  function dateLabel(value, options = { day: 'numeric', month: 'short', year: 'numeric' }) {
    if (!value) return '—';
    const [year, month, day] = String(value).slice(0, 10).split('-').map(Number);
    if (!year || !month || !day) return escapeHtml(value);
    return new Intl.DateTimeFormat('id-ID', { ...options, timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, day, 12)));
  }

  function dateTimeLabel(value) {
    if (!value) return '—';
    const [date, time = ''] = String(value).replace('T', ' ').split(' ');
    return `${dateLabel(date, { day: 'numeric', month: 'short', year: 'numeric' })}${time ? `, ${escapeHtml(time.slice(0, 5))}` : ''}`;
  }

  function initials(name) {
    return String(name || 'R').trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join('').toUpperCase() || 'R';
  }

  function todayGreeting() {
    const hour = Number(zonedDateParts().hour);
    if (hour < 11) return 'Selamat pagi';
    if (hour < 15) return 'Selamat siang';
    if (hour < 18) return 'Selamat sore';
    return 'Selamat malam';
  }

  async function api(action, data, method = data === undefined ? 'GET' : 'POST') {
    const options = { method, credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' } };
    if (method !== 'GET') {
      options.headers['Content-Type'] = 'application/json';
      options.headers['X-CSRF-Token'] = state.csrf;
      options.body = JSON.stringify(data || {});
    }
    // split('&', 2) discards everything after the second segment, including
    // report anchor_date/kind/category. Preserve the complete query suffix.
    const queryStart = action.indexOf('&');
    const actionName = queryStart === -1 ? action : action.slice(0, queryStart);
    const rawQuery = queryStart === -1 ? '' : action.slice(queryStart + 1);
    const endpoint = `/api.php?action=${encodeURIComponent(actionName)}${rawQuery ? `&${rawQuery}` : ''}`;
    let response = await fetch(endpoint, options);

    // Refresh a stale token once, then transparently retry the user's action.
    if (response.status === 419 && method !== 'GET' && actionName !== 'csrf') {
      try {
        const csrfResponse = await fetch('/api.php?action=csrf', {
          method: 'GET', credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' },
        });
        const csrfResult = await csrfResponse.json();
        if (csrfResponse.ok && csrfResult.ok && csrfResult.csrf) {
          state.csrf = csrfResult.csrf;
          options.headers['X-CSRF-Token'] = state.csrf;
          response = await fetch(endpoint, options);
        }
      } catch {
        // The response below will direct the user to reload if token recovery failed.
      }
    }

    let result;
    try { result = await response.json(); } catch { result = { ok: false, message: 'Respons server tidak terbaca.' }; }
    if (response.status === 401 && actionName !== 'login') {
      state.user = null;
      state.dashboard = null;
      render();
    }
    if (!response.ok || result.ok === false) {
      const message = response.status === 419
        ? 'Sesi belum tersinkron. Muat ulang halaman lalu coba sekali lagi.'
        : result.message || `Permintaan gagal (${response.status}).`;
      throw new Error(message);
    }
    return result;
  }

  function showToast(message, type = 'success') {
    const node = document.createElement('div');
    node.className = `toast${type === 'error' ? ' error' : ''}`;
    node.innerHTML = `<span class="toast-icon">${icon(type === 'error' ? 'info' : 'check')}</span><span>${escapeHtml(message)}</span>`;
    toastRoot.appendChild(node);
    // Long explanations (such as network errors) need more reading time than a short confirmation.
    window.setTimeout(() => node.remove(), Math.min(14000, Math.max(4400, String(message).length * 55)));
  }

  function showFormError(form, message) {
    const error = form.querySelector('[data-form-error]');
    if (error) {
      error.textContent = message;
      error.hidden = !message;
    } else if (message) {
      showToast(message, 'error');
    }
  }

  function setFormBusy(form, busy, busyText = 'Menyimpan…') {
    const button = form.querySelector('[type="submit"]');
    if (!button) return;
    if (busy) {
      button.dataset.originalHtml = button.innerHTML;
      button.disabled = true;
      button.textContent = busyText;
    } else {
      button.disabled = false;
      button.innerHTML = button.dataset.originalHtml || 'Simpan';
    }
  }

  // Menjalankan aksi tombol (kirim WhatsApp, dsb.) dengan status sibuk + penanganan galat yang seragam.
  async function withBusyButton(button, task, busyText = '') {
    if (!button) { await task(); return; }
    const original = button.innerHTML;
    button.disabled = true;
    if (busyText) button.textContent = busyText;
    try {
      await task();
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      button.disabled = false;
      button.innerHTML = original;
    }
  }

  function openModal(title, subtitle, body, { widthClass = '' } = {}) {
    modalRoot.innerHTML = `
      <div class="modal-backdrop" data-modal-backdrop>
        <section class="modal-card ${widthClass}" role="dialog" aria-modal="true" aria-labelledby="modal-title">
          <header class="modal-head">
            <div><h2 id="modal-title">${escapeHtml(title)}</h2><p>${escapeHtml(subtitle || '')}</p></div>
            <button class="modal-close" type="button" data-action="close-modal" aria-label="Tutup">${icon('close')}</button>
          </header>
          ${body}
        </section>
      </div>`;
    const firstField = modalRoot.querySelector('input, select, textarea, button');
    if (firstField) window.setTimeout(() => firstField.focus(), 50);
  }

  function closeModal() {
    modalRoot.innerHTML = '';
    state.modalReceipt = null;
    state.proofContext = null;
  }

  /* ---------------------------------------------------------------- *
   * Bukti gambar: kompres di browser, lalu simpan ke database
   * ---------------------------------------------------------------- */

  const RECEIPT_LIMITS = {
    maxSide: 1600,          // sisi terpanjang gambar yang disimpan
    quality: 0.72,          // kualitas awal JPEG
    maxBytes: 550 * 1024,   // target ukuran akhir per bukti
    maxSourceBytes: 25 * 1024 * 1024,
  };

  // Jam yang dipakai server untuk pengingat tanpa jam (sepanjang hari).
  const DEFAULT_REMINDER_TIME = '09:00';

  function formatFileSize(bytes) {
    const value = Math.max(0, Number(bytes || 0));
    if (value < 1024) return `${value} B`;
    if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`;
    return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  }

  function loadImageFile(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
      image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Gambar tidak bisa dibaca. Coba foto lain atau lewati bukti.')); };
      image.src = url;
    });
  }

  function canvasToBlob(canvas, quality) {
    return new Promise((resolve) => {
      if (typeof canvas.toBlob !== 'function') { resolve(null); return; }
      canvas.toBlob((blob) => resolve(blob || null), 'image/jpeg', quality);
    });
  }

  function scaleToCanvas(source, width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Browser ini tidak mendukung pengompresan gambar.');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
      reader.onerror = () => reject(new Error('Gambar gagal diproses di browser.'));
      reader.readAsDataURL(blob);
    });
  }

  // Foto dari HP itu besar (2–8 MB). Di sini gambar diperkecil & dikompres dulu,
  // baru dikirim ke server, jadi database tetap ringan dan kuota hemat.
  async function compressReceiptImage(file) {
    if (!file) throw new Error('Belum ada gambar yang dipilih.');
    if (!/^image\//i.test(file.type || '')) throw new Error('File bukti harus berupa gambar (JPG, PNG, atau WEBP).');
    if (file.size > RECEIPT_LIMITS.maxSourceBytes) throw new Error(`Ukuran foto asli ${formatFileSize(file.size)}; maksimal 25 MB.`);
    const image = await loadImageFile(file);
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    if (!width || !height) throw new Error('Ukuran gambar tidak terbaca.');
    const scale = Math.min(1, RECEIPT_LIMITS.maxSide / Math.max(width, height));
    let canvas = scaleToCanvas(image, width * scale, height * scale);
    let quality = RECEIPT_LIMITS.quality;
    let blob = await canvasToBlob(canvas, quality);
    let attempt = 0;
    while ((!blob || blob.size > RECEIPT_LIMITS.maxBytes) && attempt < 9) {
      attempt += 1;
      if (quality > 0.45) {
        quality = Math.max(0.45, quality - 0.09);
        blob = await canvasToBlob(canvas, quality);
        continue;
      }
      canvas = scaleToCanvas(canvas, canvas.width * 0.8, canvas.height * 0.8);
      blob = await canvasToBlob(canvas, quality);
    }
    if (!blob) throw new Error('Gambar gagal dikompres di browser ini. Coba browser lain atau lewati bukti.');
    if (blob.size > RECEIPT_LIMITS.maxBytes) {
      throw new Error(`Gambar masih ${formatFileSize(blob.size)} setelah dikompres. Pilih foto lain atau lewati bukti.`);
    }
    const data = await blobToBase64(blob);
    return {
      data,
      mime: 'image/jpeg',
      width: canvas.width,
      height: canvas.height,
      name: `${String(file.name || 'bukti').replace(/\.[^.]+$/, '').slice(0, 80) || 'bukti'}.jpg`,
      originalSize: file.size,
      size: blob.size,
      previewUrl: URL.createObjectURL(blob),
    };
  }

  function receiptPayload() {
    const receipt = state.modalReceipt;
    if (!receipt || !receipt.data) return null;
    return { data: receipt.data, mime: receipt.mime, width: receipt.width, height: receipt.height, name: receipt.name };
  }

  function receiptFieldMarkup(inputId, existing = null) {
    const existingNote = existing
      ? `<p class="form-note receipt-existing">${icon('camera')} Bukti sudah tersimpan (${escapeHtml(formatFileSize(existing.bytes))}${existing.width ? ` · ${Number(existing.width)}×${Number(existing.height)} px` : ''}). Pilih foto baru untuk menggantinya, atau lewati kolom ini untuk membiarkan bukti yang lama.</p>`
      : '';
    return `
      <div class="field full-span receipt-field" data-receipt-field>
        <label for="${inputId}">Bukti / foto <span class="text-muted" style="font-weight:400">(opsional, boleh dilewati)</span></label>
        ${existingNote}
        <div class="receipt-empty" data-receipt-empty>
          <label class="receipt-drop" for="${inputId}">
            <input class="receipt-input" id="${inputId}" type="file" accept="image/*" data-receipt-input>
            <span class="receipt-drop-icon">${icon('camera')}</span>
            <span class="receipt-drop-copy"><strong>${existing ? 'Ganti foto bukti' : 'Pilih foto bukti'}</strong><small>Foto nota, struk, atau barangnya</small></span>
          </label>
        </div>
        <div class="receipt-preview" data-receipt-preview hidden>
          <img class="receipt-thumb" data-receipt-thumb alt="Pratinjau bukti">
          <span class="receipt-preview-copy"><strong data-receipt-name>bukti.jpg</strong><small data-receipt-meta></small></span>
          <button class="btn btn-secondary btn-small" type="button" data-action="clear-receipt">Hapus gambar</button>
        </div>
        <p class="form-note receipt-note" data-receipt-note>Gambar dikecilkan & dikompres dulu di HP ini (maksimal 1600 px) sebelum masuk ke database. Tidak ada foto? Cukup simpan tanpa bukti.</p>
      </div>`;
  }

  function paintReceiptPreview(root) {
    const scope = root || modalRoot;
    const preview = scope.querySelector('[data-receipt-preview]');
    const empty = scope.querySelector('[data-receipt-empty]');
    const receipt = state.modalReceipt;
    if (!preview) return;
    if (!receipt) {
      preview.hidden = true;
      if (empty) empty.hidden = false;
      return;
    }
    preview.hidden = false;
    if (empty) empty.hidden = true;
    const thumb = preview.querySelector('[data-receipt-thumb]');
    const name = preview.querySelector('[data-receipt-name]');
    const meta = preview.querySelector('[data-receipt-meta]');
    if (thumb) thumb.src = receipt.previewUrl;
    if (name) name.textContent = receipt.name;
    if (meta) meta.textContent = `${formatFileSize(receipt.size)} · ${receipt.width}×${receipt.height} px`;
  }

  function setReceiptNote(root, text) {
    const note = (root || modalRoot).querySelector('[data-receipt-note]') || modalRoot.querySelector('[data-proof-note]');
    if (note) note.textContent = text;
  }

  async function handleReceiptFile(input) {
    const root = input.closest('[data-receipt-field]') || modalRoot;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setReceiptNote(root, `Mengompres ${formatFileSize(file.size)}…`);
    try {
      const receipt = await compressReceiptImage(file);
      state.modalReceipt = receipt;
      paintReceiptPreview(root);
      setReceiptNote(root, `Foto ${formatFileSize(receipt.originalSize)} → ${formatFileSize(receipt.size)} setelah dikompres (${receipt.width}×${receipt.height} px). Ini yang dikirim ke database.`);
    } catch (error) {
      state.modalReceipt = null;
      paintReceiptPreview(root);
      setReceiptNote(root, error.message);
      showToast(error.message, 'error');
    }
  }

  function clearReceipt(input) {
    const root = input.closest('[data-receipt-field]') || modalRoot;
    state.modalReceipt = null;
    paintReceiptPreview(root);
    setReceiptNote(root, 'Gambar dilepas. Kolom bukti boleh dikosongkan — simpan seperti biasa.');
    const saveButton = modalRoot.querySelector('[data-action="save-proof"]');
    if (saveButton) saveButton.disabled = true;
  }

  function findEntityRecord(entityType, id) {
    const target = Number(id);
    const pools = entityType === 'reminder'
      ? [state.reminders?.reminders, state.dashboard?.reminders]
      : [state.finance?.transactions, state.cash?.transactions, state.dashboard?.transactions];
    for (const pool of pools) {
      const found = (pool || []).find((row) => Number(row.id) === target);
      if (found) return found;
    }
    return null;
  }

  function canManageEntity(entityType, record) {
    if (state.user?.role === 'admin') return true;
    if (!record) return false;
    return entityType === 'reminder'
      ? Number(record.created_by) === Number(state.user?.id)
      : Number(record.user_id) === Number(state.user?.id);
  }

  function proofButton(entityType, record, { compact = false, alwaysShow = false } = {}) {
    const attachment = record?.attachment || null;
    const canManage = canManageEntity(entityType, record);
    if (!attachment && !alwaysShow && !canManage) return '';
    const label = attachment ? 'Lihat bukti gambar' : 'Tambah bukti gambar';
    return `<button class="proof-button${attachment ? ' has-proof' : ''}${compact ? ' compact' : ''}" type="button" data-action="open-proof" data-entity="${entityType}" data-id="${Number(record?.id)}" aria-label="${label}" title="${label}">${icon('camera')}${compact ? '' : `<span>${attachment ? 'Bukti' : 'Tambah bukti'}</span>`}</button>`;
  }

  function openProofModal(entityType, entityId) {
    const record = findEntityRecord(entityType, entityId) || { id: Number(entityId) };
    const attachment = record.attachment || null;
    const canManage = canManageEntity(entityType, record);
    const isReminder = entityType === 'reminder';
    state.modalReceipt = null;
    state.proofContext = { entityType, entityId: Number(entityId), replace: !!attachment };
    const meta = attachment
      ? `${formatFileSize(attachment.bytes)} · ${attachment.width}×${attachment.height} px${attachment.created_at ? ` · ${dateTimeLabel(attachment.created_at)}` : ''}`
      : '';
    const uploadControl = (inputId) => `
      <div class="receipt-empty" data-receipt-empty>
        <label class="receipt-drop" for="${inputId}">
          <input class="receipt-input" id="${inputId}" type="file" accept="image/*" data-proof-input>
          <span class="receipt-drop-icon">${icon('camera')}</span>
          <span class="receipt-drop-copy"><strong>${attachment ? 'Ganti foto bukti' : 'Pilih foto bukti'}</strong><small>Otomatis dikompres sebelum dikirim</small></span>
        </label>
      </div>
      <div class="receipt-preview" data-receipt-preview hidden>
        <img class="receipt-thumb" data-receipt-thumb alt="Pratinjau bukti">
        <span class="receipt-preview-copy"><strong data-receipt-name>bukti.jpg</strong><small data-receipt-meta></small></span>
        <button class="btn btn-secondary btn-small" type="button" data-action="clear-receipt">Hapus gambar</button>
      </div>`;
    const body = attachment
      ? `<div class="modal-body proof-body">
          <figure class="proof-figure"><img class="proof-image" src="${escapeHtml(attachment.url)}" alt="Bukti gambar" loading="lazy"></figure>
          <p class="proof-meta">${escapeHtml(meta)}</p>
          ${canManage ? `${uploadControl('proof-file')}<a class="btn btn-secondary" href="${escapeHtml(attachment.url)}&download=1" download>${icon('download')} Unduh gambar</a>` : ''}
          <p class="proof-note" data-proof-note>${canManage ? 'Pilih foto baru untuk mengganti bukti yang tersimpan.' : 'Hanya pembuat catatan atau admin yang bisa mengubah bukti ini.'}</p>
          <div class="modal-footer"><button class="btn btn-secondary" type="button" data-action="close-modal">Tutup</button>${canManage ? `<button class="btn btn-danger" type="button" data-action="delete-proof" data-id="${Number(attachment.id)}">${icon('trash')} Hapus bukti</button>` : ''}</div>
        </div>`
      : `<div class="modal-body proof-body">
          <div class="proof-empty"><span class="proof-empty-icon">${icon('camera')}</span><strong>Belum ada bukti gambar</strong><p>Bukti bersifat opsional. Kalau tidak ada foto, catatan tetap tersimpan seperti biasa.</p></div>
          ${canManage ? `${uploadControl('proof-file')}<p class="proof-note" data-proof-note>Foto akan dikompres di HP ini sebelum dikirim ke database.</p>
          <div class="modal-footer"><button class="btn btn-secondary" type="button" data-action="close-modal">Tutup</button><button class="btn" type="button" data-action="save-proof" data-entity="${escapeHtml(entityType)}" data-id="${Number(entityId)}" disabled>${icon('check')} Simpan bukti</button></div>`
            : `<p class="proof-note">Hanya pembuat catatan atau admin yang bisa menambahkan bukti.</p><div class="modal-footer"><button class="btn btn-secondary" type="button" data-action="close-modal">Tutup</button></div>`}
        </div>`;
    openModal(isReminder ? 'Bukti pengingat' : 'Bukti transaksi', isReminder ? 'Simpan foto pendukung untuk pengingat ini.' : 'Foto nota, struk, atau transfer sebagai bukti catatan ini.', body, { widthClass: 'modal-proof' });
  }

  async function refreshAfterEntityChange(context = {}) {
    state.dashboard = null;
    if (!context.entityType || context.entityType === 'transaction') {
      state.finance = null;
      state.cash = null;
      state.report = null;
      state.reportKey = '';
    }
    if (!context.entityType || context.entityType === 'reminder') state.reminders = null;
    await refreshPage(true);
  }

  async function handleProofFile(input) {
    const context = state.proofContext || {};
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setReceiptNote(modalRoot, `Mengompres ${formatFileSize(file.size)}…`);
    let receipt;
    try {
      receipt = await compressReceiptImage(file);
    } catch (error) {
      setReceiptNote(modalRoot, error.message);
      showToast(error.message, 'error');
      return;
    }
    state.modalReceipt = receipt;
    paintReceiptPreview(modalRoot);
    setReceiptNote(modalRoot, `Foto ${formatFileSize(receipt.originalSize)} → ${formatFileSize(receipt.size)} setelah dikompres.`);
    const saveButton = modalRoot.querySelector('[data-action="save-proof"]');
    if (!context.replace && saveButton) {
      saveButton.disabled = false;
      return;
    }
    await uploadReceipt(context.entityType, context.entityId);
  }

  // Saat mengedit catatan, bukti baru dikirim terpisah: kalau unggahannya gagal,
  // perubahannya tetap tersimpan dan bukti yang lama tidak hilang.
  async function replaceReceipt(entityType, entityId, receipt) {
    if (!receipt) return '';
    try {
      await api('attachment/save', { entity_type: entityType, entity_id: Number(entityId), receipt });
      return ` Bukti baru ikut tersimpan (${formatFileSize(receipt.size)}).`;
    } catch (error) {
      return ` Catatan tersimpan, tetapi bukti gambar gagal diganti: ${error.message}`;
    }
  }

  async function uploadReceipt(entityType, entityId, button = null) {
    const receipt = receiptPayload();
    if (!receipt) {
      showToast('Pilih foto bukti terlebih dahulu.', 'error');
      return;
    }
    if (button) button.disabled = true;
    setReceiptNote(modalRoot, 'Mengunggah bukti ke database…');
    try {
      const result = await api('attachment/save', { entity_type: entityType, entity_id: Number(entityId), receipt });
      showToast(result.message);
      closeModal();
      await refreshAfterEntityChange({ entityType });
    } catch (error) {
      setReceiptNote(modalRoot, error.message);
      showToast(error.message, 'error');
      if (button) button.disabled = false;
    }
  }

  async function deleteProof(id) {
    if (!window.confirm('Hapus bukti gambar ini? Catatan keuangannya tetap tersimpan.')) return;
    try {
      const result = await api('attachment/delete', { id: Number(id) });
      showToast(result.message);
      const context = state.proofContext || {};
      closeModal();
      await refreshAfterEntityChange(context);
    } catch (error) {
      showToast(error.message, 'error');
    }
  }

  const CLIPBOARD_FALLBACK_COLUMNS = [
    { label: 'Tanggal', sample: '2026-07-30 / 30/07/2026' },
    { label: 'Jenis', sample: 'Masuk / Keluar' },
    { label: 'Kategori', sample: 'Makanan / Payroll dll' },
    { label: 'Jumlah (Rp)', sample: '50000 / 50.000' },
    { label: 'Keterangan', sample: 'Makan siang / Gaji' },
  ];
  // Jumlah baris pratinjau yang bisa diedit langsung (sisanya ikut hasil baca otomatis).
  const IMPORT_PREVIEW_EDIT_LIMIT = 500;
  const IMPORT_PASTE_HINT = 'Belum ada data ditempel. Pemisah kolom boleh tab, titik koma, atau spasi ganda.';
  const IMPORT_DUPLICATE_NOTE = 'Setiap baris ditambahkan sebagai catatan baru; data yang sama diimpor dua kali akan menjadi ganda. ID, user_id, dan created_at lama tidak disalin — transaksi baru tercatat atas akun yang sedang login. Kolom Akun (Bank/Cash) boleh ditambahkan sebagai kolom terakhir; tanpa kolom itu baris masuk ke Mutasi Bank. Baris bank berkategori Tarik tunai otomatis membuat pasangannya di Mutasi Cash.';

  function clipboardColumns() {
    const columns = window.HouseholdClipboard?.columns;
    return Array.isArray(columns) && columns.length ? columns : CLIPBOARD_FALLBACK_COLUMNS;
  }

  function escapeAttribute(value) {
    return escapeHtml(value).replace(/\n/g, '&#10;');
  }

  function importClipboard() {
    return window.HouseholdClipboard || null;
  }

  function importPastePlaceholder() {
    const sample = importClipboard()?.sampleText?.() || '';
    return `Tempel (Ctrl+V) data hasil copy dari Microsoft Excel atau Google Sheets di sini…\n\nContoh:\n${sample}`;
  }

  function downloadImportTemplate(type) {
    const columns = type === 'reminders'
      ? ['Judul', 'Tanggal', 'Jam', 'Kategori', 'Catatan']
      : ['Tanggal', 'Jenis', 'Kategori', 'Jumlah', 'Keterangan'];
    const csv = `\uFEFF${columns.map((value) => `"${value.replace(/"/g, '""')}"`).join(';')}\r\n`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = type === 'reminders' ? 'template-pengingat.csv' : 'template-keuangan.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function clipboardGuideMarkup() {
    const columns = clipboardColumns();
    const head = columns.map((column, index) => `<span role="columnheader">${escapeHtml(`Kolom ${index + 1}`)}</span>`).join('');
    const names = columns.map((column) => `<span role="cell">${escapeHtml(column.label)}</span>`).join('');
    const samples = columns.map((column) => `<span role="cell">${escapeHtml(column.sample)}</span>`).join('');
    return `<div class="clipboard-guide-table" role="table" aria-label="Urutan kolom data Excel">
      <div class="clipboard-guide-row clipboard-guide-head" role="row">${head}</div>
      <div class="clipboard-guide-row clipboard-guide-names" role="row">${names}</div>
      <div class="clipboard-guide-row clipboard-guide-samples" role="row">${samples}</div>
    </div>`;
  }

  function clipboardImportMarkup() {
    return `<section class="clipboard-import">
      <header class="clipboard-import-head">
        <span class="clipboard-import-mark" aria-hidden="true">${icon('clipboard')}</span>
        <div class="clipboard-import-copy">
          <h3>Import data dari copy paste Excel / clipboard</h3>
          <p>Salin (copy) baris data dari Excel atau Google Sheets, tempel (paste) di sini, periksa &amp; edit data sebelum disimpan ke database.</p>
        </div>
        <span class="clipboard-import-badge">${icon('upload')} multi-baris</span>
      </header>
      <div class="clipboard-guide">
        <span class="clipboard-guide-mark" aria-hidden="true">${icon('info')}</span>
        <div class="clipboard-guide-body">
          <strong>Urutan kolom data Excel (wajib disesuaikan):</strong>
          ${clipboardGuideMarkup()}
          <div class="clipboard-guide-foot">
            <p><span class="clipboard-guide-emoji" aria-hidden="true">💡</span> Tips: blok &amp; salin beberapa baris sekaligus dari Excel tanpa menyertakan baris judul kolom.</p>
            <button class="clipboard-sample-button" type="button" data-action="copy-import-sample">${icon('clipboard')} Salin format sample Excel</button>
          </div>
        </div>
      </div>
      <div class="clipboard-paste">
        <label class="clipboard-paste-label" for="import-paste-data">Paste data Excel di sini:</label>
        <textarea class="textarea clipboard-paste-input" id="import-paste-data" data-import-paste spellcheck="false" placeholder="${escapeAttribute(importPastePlaceholder())}"></textarea>
        <p class="clipboard-paste-meta" data-import-paste-meta>${escapeHtml(IMPORT_PASTE_HINT)}</p>
        <div class="clipboard-actions">
          <button class="btn btn-secondary clipboard-paste-button" type="button" data-action="read-import-clipboard">${icon('clipboard')} Tempel dari clipboard <span>(auto paste)</span></button>
          <div class="clipboard-actions-side">
            <button class="btn btn-soft" type="button" data-action="clear-import-paste">${icon('close')} Bersihkan teks</button>
            <button class="btn" type="button" data-action="read-import-paste">${icon('check')} Proses &amp; parse data</button>
          </div>
        </div>
      </div>
    </section>`;
  }

  function importUploadMarkup() {
    return `<label class="import-upload-box" for="import-file"><input class="import-file-input" id="import-file" type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" data-import-file><span class="import-upload-mark">${icon('upload')}</span><span class="import-upload-copy"><strong>Pilih file Excel atau CSV</strong><small data-import-file-name>Format .xlsx atau .csv · maksimal 10 MB</small></span></label>`;
  }

  function openImportModal(type, account = 'bank') {
    if (!['transactions', 'reminders'].includes(type)) return;
    state.importType = type;
    state.importAccount = account === 'cash' ? 'cash' : 'bank';
    state.importPreview = null;
    const reminders = type === 'reminders';
    if (reminders) {
      openModal('Import pengingat', 'Tambahkan banyak baris pengingat sekaligus dari Excel atau CSV.', `
        <div class="modal-body import-modal-body">
          <div class="import-instructions"><p>Kolom wajib: Judul dan Tanggal. Kolom Jam opsional (format 09:30); biarkan kosong bila pengingatnya cukup per tanggal — kabarnya dikirim sekitar 09:00.</p><p>Baris pertama harus berisi judul kolom. Maksimal 500 baris per impor; tanggal boleh berformat YYYY-MM-DD atau DD/MM/YYYY. File .xls lama simpan ulang sebagai .xlsx.</p></div>
          <button class="btn btn-secondary import-template-button" type="button" data-action="download-import-template" data-import-type="reminders">${icon('receipt')} Unduh template CSV</button>
          ${importUploadMarkup()}
          <p class="import-duplicate-note">Setiap baris ditambahkan sebagai catatan baru; file/baris yang sama diimpor lagi bisa membuat data ganda. Pengingat impor tidak mengirim WhatsApp satu per satu; notifikasi jadwal mengikuti cron.</p>
          <p class="error-text import-error" data-import-error hidden></p>
          <div class="import-preview" data-import-preview hidden></div>
          <div class="modal-footer"><button class="btn btn-secondary" type="button" data-action="close-modal">Batal</button><button class="btn" type="button" data-action="confirm-import" disabled>Import</button></div>
        </div>`, { widthClass: 'modal-import' });
      return;
    }
    openModal('Import data dari copy paste Excel / clipboard', 'Salin (copy) baris data dari Excel/Google Sheets, tempel (paste) di sini, periksa & edit data sebelum disimpan ke database.', `
      <div class="modal-body import-modal-body import-modal-body-clipboard">
        ${clipboardImportMarkup()}
        <div class="import-file-row">
          <span class="import-file-label">Atau unggah file</span>
          ${importUploadMarkup()}
          <button class="btn-link" type="button" data-action="download-import-template" data-import-type="transactions">${icon('receipt')} Unduh template CSV</button>
        </div>
        <p class="import-duplicate-note">${escapeHtml(IMPORT_DUPLICATE_NOTE)}</p>
        <p class="error-text import-error" data-import-error hidden></p>
        <div class="import-preview" data-import-preview hidden></div>
        <div class="modal-footer"><button class="btn btn-secondary" type="button" data-action="close-modal">Batal</button><button class="btn" type="button" data-action="confirm-import" disabled>Import</button></div>
      </div>`, { widthClass: 'modal-import modal-import-clipboard' });
  }

  function importPasteTextarea() {
    return modalRoot.querySelector('[data-import-paste]');
  }

  function updateImportPasteMeta() {
    const meta = modalRoot.querySelector('[data-import-paste-meta]');
    const textarea = importPasteTextarea();
    if (!meta || !textarea) return;
    const text = textarea.value;
    if (!text.trim()) {
      meta.textContent = IMPORT_PASTE_HINT;
      meta.classList.remove('is-ready', 'is-error');
      return;
    }
    try {
      const parsed = importClipboard()?.parse?.(text);
      if (!parsed) throw new Error('Pembaca clipboard belum siap. Muat ulang halaman lalu coba lagi.');
      meta.textContent = `${parsed.dataRows} baris · ${parsed.columns} kolom terbaca${parsed.hasHeader ? ' · baris judul kolom otomatis dilewati' : ''}. Klik “Proses & parse data”.`;
      meta.classList.add('is-ready');
      meta.classList.remove('is-error');
    } catch (error) {
      meta.textContent = error.message || 'Tempelan tidak dapat dibaca.';
      meta.classList.add('is-error');
      meta.classList.remove('is-ready');
    }
  }

  function setImportPasteText(text) {
    const textarea = importPasteTextarea();
    if (!textarea) return;
    textarea.value = text;
    updateImportPasteMeta();
  }

  function resetImportPreview() {
    state.importPreview = null;
    const previewNode = modalRoot.querySelector('[data-import-preview]');
    const errorNode = modalRoot.querySelector('[data-import-error]');
    const confirmButton = modalRoot.querySelector('[data-action="confirm-import"]');
    if (previewNode) { previewNode.hidden = true; previewNode.innerHTML = ''; }
    if (errorNode) { errorNode.hidden = true; errorNode.textContent = ''; }
    if (confirmButton) { confirmButton.disabled = true; confirmButton.textContent = 'Import'; }
  }

  function showImportError(message) {
    const errorNode = modalRoot.querySelector('[data-import-error]');
    if (!errorNode) return;
    errorNode.textContent = message;
    errorNode.hidden = !message;
  }

  function clearImportPaste() {
    setImportPasteText('');
    resetImportPreview();
    const textarea = importPasteTextarea();
    if (textarea) textarea.focus();
    showToast('Teks tempelan dibersihkan.');
  }

  async function copyImportSample() {
    const sample = importClipboard()?.sampleText?.() || '';
    if (!sample) {
      showToast('Contoh format belum siap. Muat ulang halaman lalu coba lagi.', 'error');
      return;
    }
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(sample);
        copied = true;
      }
    } catch { copied = false; }
    if (copied) {
      showToast('Format sample Excel disalin ke clipboard. Tempel di Excel atau langsung ke kotak paste.');
      return;
    }
    setImportPasteText(sample);
    showToast('Browser memblokir clipboard otomatis; contoh format sudah diisi ke kotak paste.', 'error');
  }

  async function pasteFromClipboard() {
    showImportError('');
    let text = '';
    try {
      if (!navigator.clipboard?.readText) throw new Error('browser belum mendukung baca clipboard otomatis');
      text = await navigator.clipboard.readText();
    } catch (error) {
      showImportError(`Clipboard tidak bisa dibaca otomatis (${error.message || 'akses ditolak'}). Klik kotak paste di atas lalu tekan Ctrl+V.`);
      return;
    }
    if (!String(text || '').trim()) {
      showImportError('Clipboard kosong. Salin dulu baris data dari Excel, lalu coba lagi.');
      return;
    }
    setImportPasteText(String(text));
    const textarea = importPasteTextarea();
    if (textarea) textarea.focus();
    showToast('Data dari clipboard berhasil ditempel.');
    await handleImportPaste();
  }

  async function handleImportPaste() {
    if (state.importType !== 'transactions') return;
    const textarea = importPasteTextarea();
    const confirmButton = modalRoot.querySelector('[data-action="confirm-import"]');
    const previewNode = modalRoot.querySelector('[data-import-preview]');
    const text = String(textarea?.value || '');
    state.importPreview = null;
    if (previewNode) { previewNode.hidden = true; previewNode.innerHTML = ''; }
    showImportError('');
    if (!text.trim()) {
      if (confirmButton) { confirmButton.disabled = true; confirmButton.textContent = 'Import'; }
      showImportError('Tempel dulu data dari Excel. Salin beberapa baris, lalu tekan Ctrl+V di kotak paste.');
      return;
    }
    if (confirmButton) { confirmButton.disabled = true; confirmButton.textContent = 'Memeriksa…'; }
    try {
      if (!importClipboard()) throw new Error('Pembaca data belum siap. Muat ulang halaman lalu coba lagi.');
      const parsed = importClipboard().parse(text);
      const prepared = prepareImportRows('transactions', parsed.rows);
      state.importPreview = { ...prepared, type: 'transactions', fileName: `Tempelan clipboard · ${parsed.dataRows} baris` };
      renderImportPreview();
      scrollImportPreviewIntoView();
      const stats = transactionPreviewStats(state.importPreview);
      if (!stats.total) {
        showImportError('Belum ada baris data yang terbaca. Periksa lagi isi tempelan.');
        return;
      }
      showToast(
        stats.broken
          ? `${stats.ready} baris siap diimpor; ${stats.broken} baris merah bisa diperbaiki di pratinjau.`
          : `${stats.ready} baris siap diimpor. Tekan tombol Import di bawah pratinjau.`,
      );
    } catch (error) {
      if (confirmButton) { confirmButton.disabled = true; confirmButton.textContent = 'Import'; }
      showImportError(error.message || 'Data tempelan tidak dapat dibaca.');
    }
  }

  function normalizeImportHeader(value) {
    return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  function importColumn(headers, aliases) {
    const normalized = headers.map(normalizeImportHeader);
    for (const alias of aliases) {
      const index = normalized.indexOf(normalizeImportHeader(alias));
      if (index >= 0) return index;
    }
    return -1;
  }

  function importCell(row, index) {
    return index >= 0 ? (row.cells[index] ?? '') : '';
  }

  function excelSerialParts(serial) {
    if (!Number.isFinite(serial) || serial < 20000 || serial > 2958465) return null;
    const wholeDays = Math.floor(serial);
    let minutes = Math.round((serial - wholeDays) * 1440);
    const date = new Date(Date.UTC(1899, 11, 30) + wholeDays * 86400000);
    if (minutes >= 1440) {
      date.setUTCDate(date.getUTCDate() + 1);
      minutes = 0;
    }
    return { date: date.toISOString().slice(0, 10), time: minutes ? `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}` : '' };
  }

  function buildDateParts(year, month, day, hour = 0, minute = 0) {
    year = Number(year); month = Number(month); day = Number(day); hour = Number(hour); minute = Number(minute);
    if (year < 1900 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31 || hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
    return { date: date.toISOString().slice(0, 10), time: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}` };
  }

  function parseImportDate(value) {
    if (typeof value === 'number') return excelSerialParts(value);
    const text = String(value ?? '').trim();
    if (!text) return null;
    if (/^\d+(?:\.\d+)?$/.test(text)) {
      const serial = excelSerialParts(Number(text));
      if (serial) return serial;
    }
    let match = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::\d{2})?)?$/.exec(text);
    if (match) {
      const parts = buildDateParts(match[1], match[2], match[3], match[4] || 0, match[5] || 0);
      if (parts && !match[4]) parts.time = '';
      return parts;
    }
    match = /^(\d{1,2})[/. -](\d{1,2})[/. -](\d{2,4})(?:[T ](\d{1,2}):(\d{2})(?::\d{2})?)?$/.exec(text);
    if (match) {
      let year = Number(match[3]);
      if (year < 100) year += year < 50 ? 2000 : 1900;
      const parts = buildDateParts(year, match[2], match[1], match[4] || 0, match[5] || 0);
      if (parts && !match[4]) parts.time = '';
      return parts;
    }
    const parsed = Date.parse(text);
    if (!Number.isNaN(parsed)) {
      const date = new Date(parsed);
      const parts = buildDateParts(date.getFullYear(), date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes());
      if (parts && !/[T ]\d{1,2}:\d{2}/.test(text)) parts.time = '';
      return parts;
    }
    return null;
  }

  function parseImportTime(value) {
    if (typeof value === 'number' && value >= 0 && value < 1) {
      const minutes = Math.round(value * 1440) % 1440;
      return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
    }
    const text = String(value ?? '').trim();
    if (!text) return '';
    const match = /^(\d{1,2})(?:[:.](\d{2}))?(?:[:.]\d{2})?\s*(am|pm)?$/i.exec(text);
    if (!match) return '';
    let hour = Number(match[1]);
    const minute = Number(match[2] || 0);
    const suffix = (match[3] || '').toLowerCase();
    if (suffix) {
      if (hour < 1 || hour > 12) return '';
      if (suffix === 'pm' && hour < 12) hour += 12;
      if (suffix === 'am' && hour === 12) hour = 0;
    }
    if (hour > 23 || minute > 59) return '';
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  }

  function parseImportAmount(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? Math.round(value) : NaN;
    let text = String(value ?? '').trim().replace(/[^0-9,.-]/g, '');
    if (!text) return NaN;
    const negative = text.startsWith('-');
    text = text.replace(/-/g, '');
    const comma = text.lastIndexOf(',');
    const dot = text.lastIndexOf('.');
    const lastSeparator = Math.max(comma, dot);
    if (lastSeparator >= 0) {
      const trailing = text.length - lastSeparator - 1;
      const separators = (text.match(/[,.]/g) || []).length;
      if (trailing > 0 && trailing <= 2 && (separators === 1 || (comma >= 0 && dot >= 0))) {
        text = `${text.slice(0, lastSeparator).replace(/[,.]/g, '')}.${text.slice(lastSeparator + 1)}`;
      } else {
        text = text.replace(/[,.]/g, '');
      }
    }
    const amount = Number(text);
    return Number.isFinite(amount) ? Math.round(negative ? -amount : amount) : NaN;
  }

  // Jenis transaksi: terima kata Indonesia maupun header umum Excel/Supabase.
  function normalizeTransactionKind(value) {
    const text = normalizeImportHeader(value);
    if (!text) return '';
    if (['pemasukan', 'income', 'masuk', 'uangmasuk', 'credit', 'deposit', 'inflow', 'in'].includes(text)) return 'income';
    if (['pengeluaran', 'expense', 'keluar', 'uangkeluar', 'debit', 'withdrawal', 'outflow', 'out'].includes(text)) return 'expense';
    if (text.startsWith('pemasukan') || text.startsWith('masuk')) return 'income';
    if (text.startsWith('pengeluaran') || text.startsWith('keluar')) return 'expense';
    return '';
  }

  const IMPORT_HEADER_WORDS = new Set([
    'tanggal', 'tgl', 'date', 'tanggaltransaksi', 'transactiondate',
    'jenis', 'tipe', 'type', 'kind', 'transactiontype', 'jenistransaksi',
    'kategori', 'category', 'jumlah', 'jumlahrp', 'nominal', 'nominalrp', 'amount', 'total', 'nilai',
    'keterangan', 'catatan', 'note', 'notes', 'deskripsi', 'description', 'memo',
    'nama', 'namatransaksi', 'transaksi', 'title', 'judul',
    'akun', 'sumber', 'wallet', 'account', 'dompet', 'bankcash',
  ]);

  function looksLikeImportHeaderRow(cells) {
    const matches = (cells || []).filter((cell) => IMPORT_HEADER_WORDS.has(normalizeImportHeader(cell))).length;
    return matches >= 2;
  }

  // Format cepat ala clipboard: Tanggal | Jenis | Kategori | Jumlah | Keterangan.
  // Baris pertama juga dianggap data bila kolom pertamanya tanggal dan
  // bukan tampak seperti baris judul kolom.
  function looksLikeTransactionDataRow(row) {
    const cells = row?.cells || [];
    if (cells.length < 3) return false;
    if (looksLikeImportHeaderRow(cells)) return false;
    if (!parseImportDate(cells[0])) return false;
    return Boolean(normalizeTransactionKind(cells[1])) || Number.isFinite(parseImportAmount(cells[3]));
  }

  // Akun mutasi pada import: "bank" atau "cash" (boleh kosong -> mengikuti
  // halaman tempat import dibuka; server juga menerima "tunai").
  function normalizeWalletAccount(value) {
    const text = walletKey(value);
    if (text === 'cash' || text === 'tunai' || text === 'uang tunai') return 'cash';
    if (text === 'bank') return 'bank';
    // Teks tak dikenal dipertahankan supaya validasi menandai barisnya merah.
    return text || state.importAccount || 'bank';
  }

  function normalizeTransactionData(parts) {
    return {
      kind: normalizeTransactionKind(parts.kind),
      title: String(parts.title ?? '').trim(),
      category: String(parts.category ?? '').trim() || 'Lainnya',
      amount: parseImportAmount(parts.amount),
      date: parseImportDate(parts.date)?.date || '',
      note: String(parts.note ?? '').trim(),
      account: normalizeWalletAccount(parts.account),
    };
  }

  // Satu sumber aturan validasi, dipakai saat parse maupun saat baris diedit di pratinjau.
  function validateTransactionData(data) {
    const reasons = [];
    if (!['income', 'expense'].includes(data?.kind)) reasons.push('Jenis harus Masuk atau Keluar');
    const title = String(data?.title ?? '').trim();
    if (!title) reasons.push('Keterangan transaksi wajib diisi');
    else if (title.length > 100) reasons.push('Keterangan maksimal 100 karakter');
    const category = String(data?.category ?? '').trim();
    if (!category) reasons.push('Kategori wajib diisi');
    else if (category.length > 40) reasons.push('Kategori maksimal 40 karakter');
    const amount = Number(data?.amount);
    if (!Number.isInteger(amount) || amount < 1 || amount > 999999999999) reasons.push('Jumlah tidak valid');
    if (!String(data?.date || '') || !parseImportDate(data.date)) reasons.push('Tanggal tidak valid');
    if (String(data?.note ?? '').length > 500) reasons.push('Catatan maksimal 500 karakter');
    if (data?.account !== undefined && data.account !== null && data.account !== '' && !['bank', 'cash'].includes(data.account)) reasons.push('Akun harus Bank atau Cash');
    return reasons;
  }

  function prepareImportRows(type, workbookRows) {
    const headerPosition = workbookRows.findIndex((row) => row.cells.some((cell) => String(cell ?? '').trim() !== ''));
    if (headerPosition < 0) throw new Error('Belum ada data yang bisa dibaca. Tempel atau pilih file yang berisi baris data.');
    const firstRow = workbookRows[headerPosition];
    // Tempelan tanpa judul kolom tetap diterima selama urutannya sesuai panduan.
    const quickLayout = type === 'transactions' && looksLikeTransactionDataRow(firstRow);
    const headers = quickLayout ? [] : firstRow.cells;
    const rows = (quickLayout ? workbookRows.slice(headerPosition) : workbookRows.slice(headerPosition + 1))
      .filter((row) => row.cells.some((cell) => String(cell ?? '').trim() !== ''));
    if (!rows.length) throw new Error(quickLayout ? 'Tidak ada baris data yang bisa diimpor.' : 'Data hanya berisi judul kolom. Tambahkan baris datanya juga.');
    if (rows.length > 500) throw new Error('Maksimal 500 baris data sekali import. Tempel atau unggah sebagian dulu.');

    const valid = [];
    const invalid = [];
    // Transaksi menyimpan semua baris agar baris bermasalah tetap bisa diperbaiki di pratinjau.
    const items = [];
    if (type === 'transactions') {
      const indexes = quickLayout ? { date: 0, kind: 1, category: 2, amount: 3, title: 4, note: 5, account: 6 } : {
        kind: importColumn(headers, ['jenis', 'tipe', 'jenis transaksi', 'transaction type', 'transaction_type', 'type', 'kind', 'direction']),
        title: importColumn(headers, ['nama transaksi', 'transaksi', 'judul', 'nama', 'title', 'description', 'merchant']),
        amount: importColumn(headers, ['nominal', 'jumlah', 'jumlah (rp)', 'jumlah rp', 'nominal (rp)', 'amount', 'total', 'nilai']),
        date: importColumn(headers, ['tanggal transaksi', 'tanggal', 'date', 'tgl', 'transaction date', 'transaction_date']),
        category: importColumn(headers, ['kategori', 'category']),
        note: importColumn(headers, ['catatan', 'note', 'notes', 'keterangan', 'deskripsi', 'memo']),
        account: importColumn(headers, ['akun', 'sumber', 'wallet', 'account', 'dompet', 'bank/cash']),
      };
      if (!quickLayout) {
        // Kolom "Keterangan" dipakai sebagai nama transaksi bila tidak ada kolom nama khusus.
        if (indexes.title < 0 && indexes.note >= 0) { indexes.title = indexes.note; indexes.note = -1; }
        const missing = Object.entries({ kind: 'Jenis', amount: 'Jumlah', date: 'Tanggal' }).filter(([key]) => indexes[key] < 0).map(([, label]) => label);
        if (indexes.title < 0) missing.push('Keterangan');
        if (missing.length) throw new Error(`Kolom wajib belum ditemukan: ${missing.join(', ')}. Sesuaikan urutan kolom dengan panduan import atau pakai template CSV.`);
      }
      for (const row of rows) {
        const data = normalizeTransactionData({
          kind: importCell(row, indexes.kind),
          title: importCell(row, indexes.title),
          category: importCell(row, indexes.category),
          amount: importCell(row, indexes.amount),
          date: importCell(row, indexes.date),
          note: importCell(row, indexes.note),
          account: indexes.account >= 0 ? importCell(row, indexes.account) : '',
        });
        if (!data.title && data.note) data.title = data.note.slice(0, 100);
        items.push({ row: row.number, data });
      }
    } else {
      const indexes = {
        title: importColumn(headers, ['judul', 'pengingat', 'nama agenda', 'agenda', 'title', 'nama']),
        dateTime: importColumn(headers, ['tanggal dan waktu', 'tanggal waktu', 'tanggal jam', 'waktu pengingat', 'reminder at', 'reminder_at', 'datetime', 'date and time']),
        date: importColumn(headers, ['tanggal', 'date', 'tgl']),
        time: importColumn(headers, ['jam', 'time']),
        timeCombined: importColumn(headers, ['waktu']),
        category: importColumn(headers, ['kategori', 'category']),
        note: importColumn(headers, ['catatan', 'note', 'keterangan', 'detail']),
      };
      if (indexes.title < 0) throw new Error('Kolom Judul belum ditemukan. Gunakan template pengingat.');
      if (indexes.dateTime < 0 && indexes.date < 0 && indexes.timeCombined < 0) throw new Error('Kolom Tanggal belum ditemukan. Gunakan template pengingat.');
      for (const row of rows) {
        const title = String(importCell(row, indexes.title) ?? '').trim();
        const combinedDate = indexes.dateTime >= 0 ? importCell(row, indexes.dateTime)
          : indexes.date >= 0 ? importCell(row, indexes.date) : importCell(row, indexes.timeCombined);
        const dateParts = parseImportDate(combinedDate);
        const separateTime = indexes.time >= 0 ? parseImportTime(importCell(row, indexes.time)) : '';
        // Jam opsional: baris tanpa jam diimpor sebagai pengingat sepanjang hari.
        const time = separateTime || dateParts?.time || '';
        const reminderDate = dateParts?.date || '';
        const category = String(importCell(row, indexes.category) || 'Lainnya').trim();
        const note = String(importCell(row, indexes.note) ?? '').trim();
        const reasons = [];
        if (!title || title.length > 120) reasons.push('Judul wajib diisi (maks. 120 karakter)');
        if (!reminderDate) reasons.push('Tanggal tidak valid');
        if (!category || category.length > 40) reasons.push('Kategori maksimal 40 karakter');
        if (note.length > 500) reasons.push('Catatan maksimal 500 karakter');
        if (reasons.length) invalid.push({ row: row.number, reason: reasons.join('; ') });
        else valid.push({ row: row.number, data: { title, category, reminder_date: reminderDate, reminder_time: time, note } });
      }
    }
    if (type === 'transactions') return { items };
    return { valid, invalid };
  }

  function reminderImportLabel(data) {
    const date = dateLabel(data.reminder_date, { day: 'numeric', month: 'short', year: 'numeric' });
    return data.reminder_time ? `${date}, ${data.reminder_time}` : `${date} · seharian`;
  }

  function importPreviewItems(preview) {
    return Array.isArray(preview?.items) ? preview.items : [];
  }

  function transactionPreviewStats(preview) {
    const items = importPreviewItems(preview);
    let broken = 0;
    for (const item of items) {
      if (validateTransactionData(item.data).length) broken += 1;
    }
    return { items, total: items.length, broken, ready: items.length - broken };
  }

  // Ringkasan alasan penolakan, diurutkan dari yang paling sering muncul.
  function transactionIssueSummary(items) {
    const counts = new Map();
    for (const item of items) {
      for (const reason of validateTransactionData(item.data)) {
        counts.set(reason, (counts.get(reason) || 0) + 1);
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([reason, count]) => `${reason} (${count})`)
      .join(' · ');
  }

  function importRowErrorText(item, index) {
    const reasons = validateTransactionData(item.data);
    if (!reasons.length) return '';
    const sourceRow = Number(item.row) || index + 1;
    return `Baris ${index + 1} (Excel baris ${sourceRow}): ${reasons.join(' · ')}`;
  }

  function importPreviewRowMarkup(item, index) {
    const data = item.data || {};
    const reasons = validateTransactionData(data);
    const field = (name) => `data-preview-field="${name}" data-preview-row="${index}"`;
    const amountValue = Number.isFinite(Number(data.amount)) && Number(data.amount) > 0 ? String(Math.round(Number(data.amount))) : '';
    const kindOption = (value, label) => `<option value="${value}"${data.kind === value ? ' selected' : ''}>${label}</option>`;
    const accountValue = ['bank', 'cash'].includes(data.account) ? data.account : (state.importAccount || 'bank');
    const accountOption = (value, label) => `<option value="${value}"${accountValue === value ? ' selected' : ''}>${label}</option>`;
    const kindPlaceholder = ['income', 'expense'].includes(data.kind) ? '' : '<option value="" selected>—</option>';
    const errorText = importRowErrorText(item, index);
    return `<tr class="${reasons.length ? 'is-invalid' : ''}" data-preview-index="${index}" title="${escapeAttribute(reasons.join('; '))}">
      <td><input class="import-cell-input import-cell-date" type="date" value="${escapeAttribute(data.date || '')}" ${field('date')} aria-label="Tanggal baris ${index + 1}"></td>
      <td><select class="import-cell-input" ${field('kind')} aria-label="Jenis baris ${index + 1}">${kindPlaceholder}${kindOption('income', 'Masuk')}${kindOption('expense', 'Keluar')}</select></td>
      <td><input class="import-cell-input" type="text" maxlength="100" value="${escapeAttribute(data.title || '')}" ${field('title')} aria-label="Keterangan baris ${index + 1}" placeholder="Keterangan"></td>
      <td><input class="import-cell-input" type="text" maxlength="40" value="${escapeAttribute(data.category || '')}" ${field('category')} aria-label="Kategori baris ${index + 1}" placeholder="Kategori"></td>
      <td><input class="import-cell-input import-cell-amount" type="text" inputmode="numeric" autocomplete="off" value="${groupAmountValue(amountValue)}" ${field('amount')} aria-label="Jumlah baris ${index + 1}" placeholder="0"></td>
      <td><select class="import-cell-input" ${field('account')} aria-label="Akun baris ${index + 1}">${accountOption('bank', 'Bank')}${accountOption('cash', 'Cash')}</select></td>
      <td class="import-row-action"><button class="import-row-remove" type="button" data-action="remove-import-row" data-index="${index}" aria-label="Hapus baris ${index + 1}" title="Hapus baris ini">${icon('trash')}</button></td>
    </tr>
    <tr class="import-row-error" data-preview-error="${index}"${errorText ? '' : ' hidden'}><td colspan="7" data-preview-error-text>${escapeHtml(errorText)}</td></tr>`;
  }

  // Menghitung ulang ringkasan + status tombol import tanpa menggambar ulang tabel
  // supaya fokus input yang sedang diedit tidak hilang.
  function refreshImportSummary() {
    const preview = state.importPreview;
    const summary = modalRoot.querySelector('[data-import-summary]');
    const issueNode = modalRoot.querySelector('[data-import-issues]');
    const confirmButton = modalRoot.querySelector('[data-action="confirm-import"]');
    if (!preview) return;
    if (preview.type === 'reminders') {
      const skipped = preview.invalid.length;
      if (summary) {
        summary.innerHTML = `<strong>${preview.valid.length} baris siap diimpor</strong><span>${skipped ? `${skipped} baris dilewati` : 'Semua baris terlihat valid'}</span>`;
        summary.classList.toggle('has-problem', skipped > 0);
      }
      if (confirmButton) {
        confirmButton.disabled = preview.valid.length === 0;
        confirmButton.textContent = preview.valid.length ? `Import ${preview.valid.length} baris` : 'Import';
      }
      return;
    }
    const { items, total, broken, ready } = transactionPreviewStats(preview);
    const issueSummary = transactionIssueSummary(items);
    if (summary) {
      summary.innerHTML = `<strong>${ready} dari ${total} baris siap diimpor</strong><span>${broken ? `${broken} baris bertanda merah perlu diperbaiki` : 'Semua baris valid'}</span>`;
      summary.classList.toggle('has-problem', broken > 0);
    }
    if (issueNode) {
      issueNode.hidden = !issueSummary;
      issueNode.innerHTML = issueSummary ? `${icon('info')} <span>${escapeHtml(issueSummary)}</span>` : '';
    }
    if (confirmButton) {
      confirmButton.disabled = ready === 0;
      confirmButton.textContent = ready ? `Import ${ready} baris` : 'Import';
    }
  }

  function scrollImportPreviewIntoView() {
    window.setTimeout(() => {
      const previewNode = modalRoot.querySelector('[data-import-preview]');
      if (previewNode && !previewNode.hidden) previewNode.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 90);
  }

  function renderImportPreview() {
    const previewNode = modalRoot.querySelector('[data-import-preview]');
    const fileNameNode = modalRoot.querySelector('[data-import-file-name]');
    const preview = state.importPreview;
    if (!previewNode || !preview) return;
    previewNode.hidden = false;
    showImportError('');
    if (preview.type === 'reminders') {
      if (fileNameNode) fileNameNode.textContent = preview.fileName;
      const sample = preview.valid.slice(0, 5).map((item) => `<tr><td>${escapeHtml(reminderImportLabel(item.data))}</td><td>${escapeHtml(item.data.title)}</td><td>${escapeHtml(item.data.category)}</td></tr>`).join('');
      const invalidList = preview.invalid.slice(0, 5).map((item) => `<li>Baris ${Number(item.row)}: ${escapeHtml(item.reason)}</li>`).join('');
      const invalidMarkup = invalidList ? `<details class="import-invalid"><summary>Lihat contoh baris yang dilewati</summary><ul>${invalidList}</ul></details>` : '';
      previewNode.innerHTML = `<div class="import-result-line" data-import-summary></div>${sample ? `<div class="import-table-wrap"><table class="import-table"><thead><tr><th>Tanggal & jam</th><th>Judul</th><th>Kategori</th></tr></thead><tbody>${sample}</tbody></table></div>` : '<p class="import-no-valid">Belum ada baris valid untuk diimpor.</p>'}${invalidMarkup}`;
      refreshImportSummary();
      return;
    }

    const { items, total, broken } = transactionPreviewStats(preview);
    const shown = items.slice(0, IMPORT_PREVIEW_EDIT_LIMIT);
    const missingTitle = items.some((item) => !String(item.data.title || '').trim());
    const restNote = total > shown.length
      ? `<p class="import-preview-note">${total - shown.length} baris lainnya belum ditampilkan, tetapi tetap dihitung saat import.</p>` : '';
    const actions = [
      missingTitle ? `<button class="btn-link" type="button" data-action="autofill-import-titles">Isi keterangan kosong dari kategori</button>` : '',
      broken ? `<button class="btn-link" type="button" data-action="drop-invalid-import">Hapus ${broken} baris merah</button>` : '',
    ].filter(Boolean).join('');
    const table = shown.length
      ? `<div class="import-table-wrap"><table class="import-table import-table-edit"><thead><tr><th>Tanggal</th><th>Jenis</th><th>Keterangan</th><th>Kategori</th><th>Jumlah (Rp)</th><th>Akun</th><th aria-label="Aksi"></th></tr></thead><tbody>${shown.map((item, index) => importPreviewRowMarkup(item, index)).join('')}</tbody></table></div>`
      : '<p class="import-no-valid">Belum ada baris valid untuk diimpor.</p>';
    previewNode.innerHTML = `<div class="import-result-line" data-import-summary></div>
      <p class="import-preview-issues" data-import-issues hidden></p>
      <p class="import-preview-hint">${icon('edit')} <span>Klik sel untuk memperbaiki keterangan, kategori, jumlah, atau tanggal. Baris bertanda merah tidak ikut diimpor sampai diperbaiki.</span>${actions}</p>
      ${table}${restNote}`;
    refreshImportSummary();
  }

  function applyPreviewEdit(input) {
    const preview = state.importPreview;
    if (!preview || preview.type !== 'transactions') return;
    const index = Number(input.dataset.previewRow);
    const item = importPreviewItems(preview)[index];
    if (!item) return;
    const field = input.dataset.previewField;
    if (field === 'amount') item.data.amount = parseImportAmount(input.value);
    else if (field === 'kind') item.data.kind = input.value;
    else if (field) item.data[field] = input.value;
    const reasons = validateTransactionData(item.data);
    const row = input.closest('tr');
    if (row) {
      row.classList.toggle('is-invalid', reasons.length > 0);
      row.title = reasons.join('; ');
    }
    const errorRow = modalRoot.querySelector(`[data-preview-error="${index}"]`);
    if (errorRow) {
      const textNode = errorRow.querySelector('[data-preview-error-text]');
      if (textNode) textNode.textContent = importRowErrorText(item, index);
      errorRow.hidden = reasons.length === 0;
    }
    refreshImportSummary();
  }

  function removeImportRow(index) {
    const preview = state.importPreview;
    const items = importPreviewItems(preview);
    if (!preview || !items[index]) return;
    items.splice(index, 1);
    if (!items.length) {
      resetImportPreview();
      showToast('Semua baris dibersihkan. Tempel data lain untuk melanjutkan.', 'error');
      return;
    }
    renderImportPreview();
  }

  function autofillImportTitles() {
    const preview = state.importPreview;
    if (!preview || preview.type !== 'transactions') return;
    let filled = 0;
    for (const item of importPreviewItems(preview)) {
      if (!String(item.data.title || '').trim()) {
        item.data.title = String(item.data.category || '').trim() || 'Transaksi';
        filled += 1;
      }
    }
    renderImportPreview();
    showToast(filled ? `${filled} keterangan kosong diisi dari kategori. Periksa lagi sebelum import.` : 'Tidak ada keterangan kosong.', filled ? 'success' : 'error');
  }

  function dropInvalidImportRows() {
    const preview = state.importPreview;
    if (!preview || preview.type !== 'transactions') return;
    const items = importPreviewItems(preview);
    const before = items.length;
    preview.items = items.filter((item) => validateTransactionData(item.data).length === 0);
    const removed = before - preview.items.length;
    if (!preview.items.length) {
      resetImportPreview();
      showToast('Semua baris bermasalah dihapus. Tempel atau perbaiki datanya dulu.', 'error');
      return;
    }
    renderImportPreview();
    showToast(`${removed} baris merah dihapus; ${preview.items.length} baris siap diimpor.`);
  }

  async function handleImportFile(file) {
    const fileNameNode = modalRoot.querySelector('[data-import-file-name]');
    const confirmButton = modalRoot.querySelector('[data-action="confirm-import"]');
    resetImportPreview();
    if (confirmButton) { confirmButton.disabled = true; confirmButton.textContent = 'Membaca…'; }
    if (fileNameNode && file) fileNameNode.textContent = `${file.name} · membaca isi file…`;
    try {
      if (!window.HouseholdImport) throw new Error('Pembaca file belum siap. Muat ulang halaman lalu coba lagi.');
      const workbookRows = await window.HouseholdImport.read(file);
      const prepared = prepareImportRows(state.importType, workbookRows);
      state.importPreview = { ...prepared, type: state.importType, fileName: file.name };
      renderImportPreview();
      scrollImportPreviewIntoView();
    } catch (error) {
      showImportError(error.message || 'File tidak dapat dibaca.');
      if (fileNameNode) fileNameNode.textContent = file ? file.name : 'Pilih file Excel atau CSV';
      if (confirmButton) { confirmButton.disabled = true; confirmButton.textContent = 'Import'; }
    }
  }

  async function confirmImport(button) {
    const preview = state.importPreview;
    if (!preview) return;
    showImportError('');

    let rows;
    let redRows = 0;
    if (preview.type === 'reminders') {
      rows = preview.valid.map((item) => ({ ...item.data, source_row: item.row }));
      redRows = preview.invalid.length;
    } else {
      rows = [];
      for (const item of importPreviewItems(preview)) {
        if (validateTransactionData(item.data).length) {
          redRows += 1;
          continue;
        }
        rows.push({
          kind: item.data.kind,
          title: String(item.data.title || '').trim(),
          category: String(item.data.category || '').trim() || 'Lainnya',
          amount: Number(item.data.amount),
          date: item.data.date,
          note: String(item.data.note || '').trim(),
          account: ['bank', 'cash'].includes(item.data.account) ? item.data.account : (state.importAccount || 'bank'),
          source_row: item.row,
        });
      }
    }
    if (!rows.length) {
      showImportError(preview.type === 'reminders'
        ? 'Belum ada pengingat valid untuk diimpor.'
        : 'Semua baris masih bertanda merah. Perbaiki dulu, atau tekan “Hapus baris merah” lalu tempel data lain.');
      refreshImportSummary();
      return;
    }
    if (redRows && !window.confirm(`${redRows} baris bertanda merah akan dilewati. Lanjut import ${rows.length} baris yang valid?`)) return;

    button.disabled = true;
    button.textContent = 'Mengimpor…';
    try {
      const action = preview.type === 'reminders' ? 'reminders/import' : 'transactions/import';
      const result = await api(action, { rows });
      const type = preview.type;
      const skippedRows = Number(result.skipped || 0) + redRows;
      closeModal();
      state.importPreview = null;
      state.dashboard = null;
      if (type === 'reminders') {
        state.reminders = null;
        state.reminderFilter = 'all';
      } else {
        state.finance = null;
        state.cash = null;
        state.report = null;
        state.reportKey = '';
        state.transactionFilter = 'all';
        state.cashFilter = 'all';
        const latestDate = rows.reduce((latest, row) => (row.date > latest ? row.date : latest), '');
        if (latestDate) state.financeMonth = latestDate.slice(0, 7);
      }
      await refreshPage(true);
      const imported = Number(result.imported || 0);
      showToast(
        `${imported} ${type === 'reminders' ? 'pengingat' : 'transaksi'} berhasil diimpor${skippedRows ? `; ${skippedRows} baris dilewati` : ''}.`,
        skippedRows ? 'error' : 'success',
      );
    } catch (error) {
      showImportError(error.message || 'Data gagal diimpor.');
      button.disabled = false;
      button.textContent = `Import ${rows.length} baris`;
    }
  }

  function emptyState(title, description, glyph = 'spark') {
    return `<div class="empty-state"><span class="empty-illustration">${icon(glyph)}</span><strong>${escapeHtml(title)}</strong><p>${escapeHtml(description)}</p></div>`;
  }

  function pageTitle(page = state.page) {
    return ({ dashboard: 'Ringkasan', finance: 'Mutasi Bank', cash: 'Mutasi Cash', budget: 'Anggaran', report: 'Laporan keuangan', reminders: 'Pengingat', members: 'Anggota rumah', settings: 'Pengaturan' })[page] || 'Ringkasan';
  }

  function brandMarkup() {
    return `<a class="brand" href="#" data-page="dashboard" aria-label="Ringkasan"><span class="brand-symbol" aria-hidden="true">${icon('home')}</span></a>`;
  }

  function navLink(item, mobile = false) {
    if (item.admin && state.user?.role !== 'admin') return '';
    const count = item.id === 'reminders' ? Number(state.dashboard?.reminder_counts?.pending || 0) : 0;
    return `<button class="nav-link${state.page === item.id ? ' active' : ''}" type="button" data-page="${item.id}" aria-current="${state.page === item.id ? 'page' : 'false'}">${icon(item.icon)}<span>${item.label}</span>${count > 0 && !mobile ? `<span class="nav-count">${count > 9 ? '9+' : count}</span>` : ''}${count > 0 && mobile ? `<span class="nav-count">${count > 9 ? '9+' : count}</span>` : ''}</button>`;
  }

  function renderLogin() {
    syncBrowserThemeColor();
    if (state.pending2fa) {
      appRoot.innerHTML = `
        <main class="login-page" data-theme="light">
          <section class="login-card" aria-labelledby="login-title">
            <h1 id="login-title" class="sr-only">Verifikasi 2 Langkah</h1>
            <div style="text-align:center"><span class="login-2fa-badge">${icon('shield')} Verifikasi 2 Langkah · @${escapeHtml(state.pending2fa.username || '')}</span></div>
            <p class="login-caption">Masukkan kode 6 digit dari aplikasi Authenticator, atau kode pemulihan darurat.</p>
            <form class="login-form" data-form="login-2fa" autocomplete="off">
              <div class="field"><label for="login-2fa-code">Kode OTP / Pemulihan</label><input class="input totp-code-input" id="login-2fa-code" name="code" type="text" inputmode="text" placeholder="123456 atau XXXX-XXXX" autocomplete="one-time-code" maxlength="16" required></div>
              <p class="error-text" data-form-error hidden></p>
              <button class="btn login-submit" type="submit">Verifikasi &amp; Masuk</button>
              <button class="btn btn-secondary login-cancel-btn" type="button" data-action="cancel-2fa">Ganti akun / kembali</button>
            </form>
          </section>
        </main>`;
      const codeInput = document.getElementById('login-2fa-code');
      if (codeInput) codeInput.focus();
      return;
    }
    appRoot.innerHTML = `
      <main class="login-page" data-theme="light">
        <section class="login-card" aria-labelledby="login-title">
          <h1 id="login-title" class="sr-only">Masuk</h1>
          <p class="login-caption">Masuk untuk melanjutkan.</p>
          <form class="login-form" data-form="login" autocomplete="on">
            <div class="field"><label for="login-username">User ID</label><input class="input" id="login-username" name="username" type="text" placeholder="Masukkan User ID" autocomplete="username" autocapitalize="none" required></div>
            <div class="field"><label for="login-password">Password</label><input class="input" id="login-password" name="password" type="password" placeholder="Masukkan password" autocomplete="current-password" required></div>
            <p class="error-text" data-form-error hidden></p>
            <button class="btn login-submit" type="submit">Login</button>
          </form>
        </section>
      </main>`;
  }

  function renderShell() {
    syncBrowserThemeColor();
    const dateText = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: appTimeZone }).format(new Date());
    const mobileItems = NAV_ITEMS.filter((item) => !item.admin || state.user?.role === 'admin').filter((item) => item.id !== 'members' || state.user?.role === 'admin');
    const mobileColumns = mobileItems.length;
    appRoot.innerHTML = `
      <div class="app-shell">
        <aside class="sidebar">
          ${brandMarkup()}
          <p class="side-label">Menu utama</p>
          <nav class="nav-list" aria-label="Navigasi utama">${NAV_ITEMS.map((item) => navLink(item)).join('')}<button class="nav-link${state.page === 'settings' ? ' active' : ''}" type="button" data-page="settings">${icon('settings')}<span>Pengaturan</span></button></nav>
          <div class="sidebar-spacer"></div>
          <div class="sidebar-user"><span class="avatar">${escapeHtml(initials(state.user?.name))}</span><span class="user-meta"><strong>${escapeHtml(state.user?.name || 'Pengguna')}</strong><span>${state.user?.role === 'admin' ? 'Admin rumah' : 'Anggota rumah'}</span></span><button class="icon-button" data-action="logout" type="button" aria-label="Keluar">${icon('logout')}</button></div>
        </aside>
        <main class="main-area">
          <header class="topbar"><div class="topbar-left"><div><div class="topbar-kicker">Selamat datang di ruangmu</div><div class="topbar-title">${pageTitle()}</div></div></div><div class="topbar-actions"><span class="topbar-date">${escapeHtml(dateText)}</span><button class="icon-button" type="button" data-page="reminders" aria-label="Lihat pengingat">${icon('bell')}</button><button class="topbar-profile" type="button" data-page="settings"><span class="avatar avatar-lime">${escapeHtml(initials(state.user?.name))}</span><span>${escapeHtml(state.user?.name || 'Pengguna')}</span></button></div></header>
          <header class="mobile-topbar">${brandMarkup()}<div class="mobile-topbar-right"><button class="icon-button" type="button" data-page="reminders" aria-label="Lihat pengingat">${icon('bell')}</button><button class="topbar-profile" type="button" data-page="settings" aria-label="Pengaturan akun"><span class="avatar avatar-lime">${escapeHtml(initials(state.user?.name))}</span></button><button class="icon-button" type="button" data-action="logout" aria-label="Keluar">${icon('logout')}</button></div></header>
          <section class="page-content" id="page-content"><div class="skeleton" style="height:150px"></div></section>
        </main>
        <nav class="mobile-nav" style="--mobile-nav-columns:${mobileColumns}" aria-label="Navigasi mobile">${mobileItems.map((item) => navLink(item, true)).join('')}</nav>
      </div>`;
  }

  function loadingMarkup() {
    return `<div class="page-heading"><div><span class="eyebrow"><i class="eyebrow-dot"></i> rumah lebih tertata</span><h1>${escapeHtml(pageTitle())}</h1><p>Sebentar, kami siapkan ringkasanmu…</p></div></div><div class="grid stats-grid"><div class="card skeleton" style="height:130px"></div><div class="card skeleton" style="height:130px"></div><div class="card skeleton" style="height:130px"></div></div><div class="card skeleton" style="height:250px"></div>`;
  }

  async function render() {
    if (!state.user) {
      renderLogin();
      return;
    }
    if (state.page === 'members' && state.user.role !== 'admin') state.page = 'dashboard';
    renderShell();
    await refreshPage(true);
  }

  async function refreshPage(showLoading = false) {
    const content = document.getElementById('page-content');
    if (!content || !state.user) return;
    const requestedPage = state.page;
    const requestedDashboardMonth = requestedPage === 'dashboard' ? (state.dashboardMonth || currentMonth()) : '';
    const requestedReportKey = requestedPage === 'report' ? reportRequestKey() : '';
    const requestedBudgetMonth = state.budgetMonth;
    if (showLoading || !cacheReadyForPage()) content.innerHTML = loadingMarkup();
    try {
      if (state.page === 'dashboard') {
        const dashboard = await api(`dashboard&month=${encodeURIComponent(requestedDashboardMonth)}`);
        if (state.page !== requestedPage || (state.dashboardMonth || currentMonth()) !== requestedDashboardMonth) return;
        state.dashboard = dashboard;
        if (dashboard.summary?.wallet_start_month) state.walletStartMonth = dashboard.summary.wallet_start_month;
      } else if (state.page === 'finance') {
        state.finance = await api(`transactions&month=${encodeURIComponent(state.financeMonth)}&account=bank`);
        if (state.finance.wallet_start_month) state.walletStartMonth = state.finance.wallet_start_month;
      } else if (state.page === 'cash') {
        state.cash = await api(`transactions&month=${encodeURIComponent(state.financeMonth)}&account=cash`);
        if (state.cash.wallet_start_month) state.walletStartMonth = state.cash.wallet_start_month;
      } else if (state.page === 'budget') {
        const budget = await api(`budget&month=${encodeURIComponent(requestedBudgetMonth)}`);
        if (state.page !== requestedPage || state.budgetMonth !== requestedBudgetMonth) return;
        state.budget = budget;
        // Ketikan yang belum disimpan tidak boleh hilang karena data dimuat ulang.
        if (!state.budgetDraft?.dirty || state.budgetDraft.month !== budget.month) state.budgetDraft = budgetDraftFrom(budget);
      } else if (state.page === 'report') {
        const report = await api(`report&${requestedReportKey}`);
        // Ignore a late response after another date/filter was selected or the
        // user navigated away, rather than mixing old totals with new controls.
        if (state.page !== requestedPage || reportRequestKey() !== requestedReportKey) return;
        state.report = report;
        state.reportKey = requestedReportKey;
      } else if (state.page === 'reminders') {
        state.reminders = await api('reminders');
      } else if (state.page === 'members') {
        state.members = await api('users/list');
      } else if (state.page === 'settings') {
        state.settings = await api('settings/get');
      }
      if (state.dashboard && state.page !== 'dashboard') {
        // The compact reminder count in navigation should stay current without an extra request.
      }
      renderPageContent();
    } catch (error) {
      if (state.page !== requestedPage
        || (requestedPage === 'dashboard' && (state.dashboardMonth || currentMonth()) !== requestedDashboardMonth)
        || (requestedPage === 'budget' && state.budgetMonth !== requestedBudgetMonth)
        || (requestedPage === 'report' && reportRequestKey() !== requestedReportKey)) return;
      if (state.user) {
        content.innerHTML = `<div class="page-heading"><div><span class="eyebrow"><i class="eyebrow-dot"></i> ada kendala</span><h1>${escapeHtml(pageTitle())}</h1><p>${escapeHtml(error.message)}</p></div><button class="btn btn-secondary" data-action="retry" type="button">Coba lagi</button></div>`;
      }
    }
  }

  function reportRequestKey() {
    return new URLSearchParams({
      period: 'today',
      anchor_date: state.reportAnchorDate,
      kind: state.reportKind,
      compare: '1',
      compare_period: 'previous',
      ...(state.reportCategory ? { category: state.reportCategory } : {}),
    }).toString();
  }

  function cacheReadyForPage() {
    return (state.page === 'dashboard' && !!state.dashboard && state.dashboard.month === (state.dashboardMonth || currentMonth())) ||
      (state.page === 'finance' && !!state.finance && state.finance.month === state.financeMonth) ||
      (state.page === 'cash' && !!state.cash && state.cash.month === state.financeMonth) ||
      (state.page === 'budget' && !!state.budget && state.budget.month === state.budgetMonth) ||
      (state.page === 'report' && !!state.report && state.reportKey === reportRequestKey()) ||
      (state.page === 'reminders' && !!state.reminders) ||
      (state.page === 'members' && !!state.members) ||
      (state.page === 'settings' && !!state.settings);
  }

  function syncReminderBadges() {
    const reminderRows = state.reminders?.reminders;
    const pending = state.dashboard?.reminder_counts?.pending ?? (Array.isArray(reminderRows) ? reminderRows.filter((item) => item.status === 'pending').length : 0);
    appRoot.querySelectorAll('.nav-link[data-page="reminders"]').forEach((button) => {
      let badge = button.querySelector('.nav-count');
      if (pending > 0 && !badge) {
        badge = document.createElement('span');
        badge.className = 'nav-count';
        button.appendChild(badge);
      } else if (pending === 0 && badge) {
        badge.remove();
      }
      if (badge) badge.textContent = pending > 9 ? '9+' : String(pending);
    });
  }

  function renderPageContent() {
    const content = document.getElementById('page-content');
    if (!content || !state.user) return;
    syncReminderBadges();
    if (state.page === 'dashboard') content.innerHTML = dashboardMarkup();
    else if (state.page === 'finance') content.innerHTML = financeMarkup();
    else if (state.page === 'cash') content.innerHTML = cashMarkup();
    else if (state.page === 'budget') content.innerHTML = budgetMarkup();
    else if (state.page === 'report') content.innerHTML = reportMarkup();
    else if (state.page === 'reminders') content.innerHTML = remindersMarkup();
    else if (state.page === 'members') content.innerHTML = membersMarkup();
    else if (state.page === 'settings') content.innerHTML = settingsMarkup();
    bindPageLocalEvents(content);
  }

  function bindPageLocalEvents(content) {
    content.querySelectorAll('[data-kind-filter]').forEach((button) => button.addEventListener('click', () => {
      if (state.page === 'cash') state.cashFilter = button.dataset.kindFilter;
      else state.transactionFilter = button.dataset.kindFilter;
      renderPageContent();
    }));
    content.querySelectorAll('[data-reminder-filter]').forEach((button) => button.addEventListener('click', () => {
      state.reminderFilter = button.dataset.reminderFilter;
      renderPageContent();
    }));
    content.querySelectorAll('[data-reminder-control]').forEach((control) => control.addEventListener('change', () => {
      const keys = { category: 'reminderCategory', period: 'reminderPeriod' };
      state[keys[control.dataset.reminderControl]] = control.dataset.reminderControl === 'period' ? (control.value || localDateValue()) : control.value;
      renderPageContent();
    }));
    content.querySelector('[data-reminder-reset]')?.addEventListener('click', () => {
      state.reminderFilter = 'all';
      state.reminderCategory = '';
      state.reminderPeriod = localDateValue();
      renderPageContent();
    });
    const dashboardMonthInput = content.querySelector('[data-dashboard-month]');
    if (dashboardMonthInput) dashboardMonthInput.addEventListener('change', () => {
      state.dashboardMonth = dashboardMonthInput.value || currentMonth();
      state.dashboard = null;
      refreshPage(true);
    });
    content.querySelectorAll('[data-dashboard-month-step]').forEach((button) => button.addEventListener('click', () => {
      const delta = Number(button.dataset.dashboardMonthStep || 0);
      if (!delta) return;
      state.dashboardMonth = shiftMonth(state.dashboardMonth || currentMonth(), delta);
      state.dashboard = null;
      refreshPage(true);
    }));
    content.querySelector('[data-dashboard-month-reset]')?.addEventListener('click', () => {
      state.dashboardMonth = currentMonth();
      state.dashboard = null;
      refreshPage(true);
    });
    const budgetMonthInput = content.querySelector('[data-budget-month]');
    if (budgetMonthInput) budgetMonthInput.addEventListener('change', () => changeBudgetMonth(budgetMonthInput.value));
    content.querySelectorAll('[data-budget-month-step]').forEach((button) => button.addEventListener('click', () => changeBudgetMonth(shiftMonth(state.budgetMonth, Number(button.dataset.budgetMonthStep)))));
    const monthInput = content.querySelector('[data-month-filter]');
    if (monthInput) monthInput.addEventListener('change', () => {
      state.financeMonth = monthInput.value || currentMonth();
      state.finance = null;
      state.cash = null;
      refreshPage(true);
    });
    content.querySelectorAll('[data-report-filter]').forEach((control) => control.addEventListener('change', () => {
      const filter = control.dataset.reportFilter;
      if (filter === 'anchor') state.reportAnchorDate = control.value;
      else if (filter === 'category') state.reportCategory = control.value;
      else if (filter === 'kind') state.reportKind = control.value;

      const errorNode = content.querySelector('[data-report-error]');
      if (filter === 'anchor' && (!state.reportAnchorDate || !/^\d{4}-\d{2}-\d{2}$/.test(state.reportAnchorDate))) {
        if (errorNode) {
          errorNode.textContent = 'Pilih tanggal acuan laporan yang valid.';
          errorNode.hidden = false;
        }
        return;
      }
      if (errorNode) errorNode.hidden = true;
      state.report = null;
      state.reportKey = '';
      refreshPage(true);
    }));
  }

  function dashboardMarkup() {
    const data = state.dashboard || {};
    const summary = data.summary || {};
    const selectedMonth = data.month || state.dashboardMonth || currentMonth();
    const isCurrentMonth = selectedMonth === currentMonth();
    const monthName = monthLabel(selectedMonth);
    const prevMonthKey = summary.previous_month || shiftMonth(selectedMonth, -1);
    const prevMonthShort = shortMonthLabel(prevMonthKey);
    const selectedMonthShort = shortMonthLabel(selectedMonth);
    const pending = Number(data.reminder_counts?.pending || 0);
    const target = Number(summary.target || 0);
    const income = Number(summary.income || 0);
    const spent = Number(summary.expense || 0);
    const openingBalance = Number(summary.opening_balance || 0);
    const periodNet = Number(summary.period_net ?? (income - spent));
    const periodBalance = Number(summary.balance ?? (openingBalance + periodNet));
    const bankWallet = summary.wallets?.bank || {};
    const cashWallet = summary.wallets?.cash || {};
    const bankBalance = Number(summary.bank_balance ?? bankWallet.balance ?? periodBalance);
    const cashBalance = Number(summary.cash_balance ?? cashWallet.balance ?? 0);
    const bankTransferOut = Number(bankWallet.transfer_out || 0);
    const cashTransferIn = Number(cashWallet.transfer_in || 0);
    const progress = target ? Math.min(100, Number(summary.target_progress || 0)) : 0;
    const remaining = Math.max(0, target - spent);
    const chart = Array.isArray(data.chart) ? data.chart : [];
    const maxBar = Math.max(1, ...chart.flatMap((item) => [Number(item.income), Number(item.expense)]));
    const transactionRows = (data.transactions || []).map((item) => transactionRow(item, true)).join('');
    const reminderRows = (data.reminders || []).map((item) => dashboardReminderRow(item)).join('');
    const activePageHeading = `
      <div class="page-heading">
        <div><span class="eyebrow"><i class="eyebrow-dot"></i> ringkasan rumah</span><h1>${todayGreeting()}, ${escapeHtml((state.user?.name || 'kamu').split(' ')[0])} 👋</h1><p>Ini ringkasan keuangan dan agenda rumahmu untuk ${escapeHtml(monthName)}.</p></div>
        <div class="heading-actions"><button class="btn btn-secondary" type="button" data-action="open-transaction" data-kind="income">${icon('plus')} Catat transaksi</button><button class="btn" type="button" data-action="open-reminder">${icon('plus')} Buat pengingat</button></div>
      </div>
      <div class="dashboard-period-bar">
        <div class="dashboard-period-controls">
          <span class="dashboard-period-label">${icon('calendar')} Periode</span>
          <button class="period-step-btn" type="button" data-dashboard-month-step="-1" aria-label="Bulan sebelumnya" title="Bulan sebelumnya">‹</button>
          <label class="sr-only" for="dashboard-month">Pilih periode bulan dan tahun</label>
          <input class="month-input" type="month" id="dashboard-month" data-dashboard-month value="${escapeHtml(selectedMonth)}">
          <button class="period-step-btn" type="button" data-dashboard-month-step="1" aria-label="Bulan berikutnya" title="Bulan berikutnya">›</button>
        </div>
        <div class="dashboard-period-meta">
          <span class="dashboard-period-current">${escapeHtml(monthName)}</span>
          ${!isCurrentMonth ? `<button class="btn-link dashboard-period-reset" type="button" data-dashboard-month-reset>Bulan ini</button>` : ''}
        </div>
      </div>`;
    const chartBars = chart.map((item) => {
      const incomeHeight = Math.max(0, Math.min(100, Number(item.income || 0) / maxBar * 100));
      const expenseHeight = Math.max(0, Math.min(100, Number(item.expense || 0) / maxBar * 100));
      const isCurrent = item.month === selectedMonth;
      const chartLabel = item.month ? new Intl.DateTimeFormat('id-ID', { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(Number(item.month.slice(0, 4)), Number(item.month.slice(5, 7)) - 1, 15))) : item.label;
      return `<div class="chart-month${isCurrent ? ' current' : ''}"><div class="chart-tooltip">${escapeHtml(chartLabel)} · ${money(item.income)} masuk · ${money(item.expense)} keluar</div><div class="chart-bars"><span class="chart-bar" style="height:${incomeHeight}%"></span><span class="chart-bar expense" style="height:${expenseHeight}%"></span></div><span class="chart-label">${escapeHtml(chartLabel)}</span></div>`;
    }).join('');

    return `${activePageHeading}
      <div class="grid stats-grid">
        <article class="card stat-card stat-card-primary"><div class="stat-top"><span class="stat-label">Saldo total Bank + Cash · akhir ${escapeHtml(selectedMonthShort)}</span><span class="stat-icon">${icon('wallet')}</span></div><div class="stat-value">${money(periodBalance)}</div><div class="stat-helper">Bank ${money(bankBalance)} · Cash ${money(cashBalance)}<br>Ending ${escapeHtml(prevMonthShort)} (${money(openingBalance)}) ${periodNet >= 0 ? '+' : '−'} selisih ${escapeHtml(selectedMonthShort)} (${money(Math.abs(periodNet))})</div></article>
        <article class="card stat-card"><div class="stat-top"><span class="stat-label">${isCurrentMonth ? 'Uang masuk · bulan ini' : 'Uang masuk · periode ini'}</span><span class="stat-icon">${icon('arrowDown')}</span></div><div class="stat-value">${money(income)}</div><div class="stat-helper"><span class="stat-inline">${icon('calendar')} ${escapeHtml(monthName)}</span></div></article>
        <article class="card stat-card"><div class="stat-top"><span class="stat-label">${isCurrentMonth ? 'Uang keluar · bulan ini' : 'Uang keluar · periode ini'}</span><span class="stat-icon">${icon('arrowUp')}</span></div><div class="stat-value">${money(spent)}</div><div class="stat-helper"><span class="stat-inline">${icon('calendar')} ${escapeHtml(monthName)}</span></div></article>
      </div>
      <div class="grid wallet-strip-grid">
        <article class="card wallet-strip-card"><div class="wallet-strip-head"><span class="wallet-strip-icon">${icon('bank')}</span><div><strong>Saldo Bank</strong><small>Mutasi Bank · akhir ${escapeHtml(selectedMonthShort)}</small></div><button class="btn-link" type="button" data-page="finance" data-sync-month="1">Buka ${icon('arrowRight')}</button></div><div class="stat-value">${money(bankBalance)}</div><p class="wallet-strip-note">${bankTransferOut ? `Tarik tunai bulan ini ${money(bankTransferOut)} — saldo bank berkurang, Mutasi Cash bertambah.` : 'Belum ada tarik tunai pada periode ini.'}</p></article>
        <article class="card wallet-strip-card"><div class="wallet-strip-head"><span class="wallet-strip-icon cash">${icon('cash')}</span><div><strong>Saldo Cash</strong><small>Mutasi Cash · akhir ${escapeHtml(selectedMonthShort)}</small></div><button class="btn-link" type="button" data-page="cash" data-sync-month="1">Buka ${icon('arrowRight')}</button></div><div class="stat-value">${money(cashBalance)}</div><p class="wallet-strip-note">${cashTransferIn ? `Masuk dari tarik tunai bank bulan ini ${money(cashTransferIn)}.` : 'Belum ada uang masuk dari tarik tunai pada periode ini.'}</p></article>
      </div>
      <div class="grid dashboard-grid">
        <article class="card cashflow-card"><div class="card-head"><div><h2 class="card-title">Arus kas rumah</h2><p class="card-subtitle">Perbandingan uang masuk dan keluar, 6 bulan sampai ${escapeHtml(monthName)}</p></div><button class="btn-link" type="button" data-page="finance" data-sync-month="1">Lihat detail ${icon('arrowRight')}</button></div><div class="chart-legend"><span class="legend-item"><i class="legend-dot"></i> Uang masuk</span><span class="legend-item"><i class="legend-dot expense"></i> Uang keluar</span></div><div class="chart-area" role="img" aria-label="Grafik arus kas enam bulan">${chartBars || emptyState('Belum ada data', 'Transaksi yang kamu catat akan muncul di grafik ini.', 'chart')}</div></article>
        <div class="side-column">
          <article class="card target-card"><div class="target-head"><div><h2 class="card-title">Target pengeluaran</h2><p class="card-subtitle">${escapeHtml(monthName)}</p></div><span class="target-glyph">${icon('target')}</span></div>${target ? `<div class="target-amounts"><strong>${money(spent)}</strong><span>dari ${money(target)}</span></div><div class="target-progress"><span style="width:${progress}%"></span></div><div class="target-meta"><span>${spent > target ? 'Target terlampaui' : `${money(remaining)} tersisa`}</span><strong>${progress}%</strong></div>` : `<div class="target-empty">${state.user?.role === 'admin' ? 'Pasang batas belanja bulanan supaya pengeluaran lebih terarah.' : 'Target pengeluaran periode ini belum diatur admin rumah.'}</div>${state.user?.role === 'admin' ? `<button class="btn-link" type="button" data-page="finance" data-sync-month="1" style="margin-top:11px">Atur target ${icon('arrowRight')}</button>` : ''}`}</article>
          <article class="card quick-card"><div class="card-head" style="padding:0"><div><h2 class="card-title">Catat cepat</h2><p class="card-subtitle">Biar nggak lupa nanti</p></div></div><div class="quick-actions"><button class="quick-action" type="button" data-action="open-transaction" data-kind="income" data-account="bank"><span class="quick-action-icon">${icon('arrowDown')}</span><span>Uang<br>masuk</span></button><button class="quick-action" type="button" data-action="open-transaction" data-kind="expense" data-account="bank"><span class="quick-action-icon">${icon('arrowUp')}</span><span>Uang<br>keluar</span></button><button class="quick-action" type="button" data-action="open-reminder"><span class="quick-action-icon">${icon('bell')}</span><span>Pengingat<br>baru</span></button><button class="quick-action" type="button" data-page="settings"><span class="quick-action-icon">${icon('settings')}</span><span>Atur<br>akun</span></button></div></article>
        </div>
      </div>
      <div class="grid lower-grid">
        <article class="card list-card"><div class="card-head"><div><h2 class="card-title">${isCurrentMonth ? 'Transaksi bulan ini' : `Transaksi ${escapeHtml(monthName)}`}</h2><p class="card-subtitle">${isCurrentMonth ? '7 transaksi terbaru pada bulan berjalan' : '7 transaksi terbaru pada periode terpilih'}</p></div><button class="btn-link" type="button" data-page="finance" data-sync-month="1">Semua transaksi ${icon('arrowRight')}</button></div><div class="transaction-list">${transactionRows || (isCurrentMonth ? emptyState('Belum ada transaksi bulan ini', 'Riwayat bulan lain tetap tersedia di menu Mutasi Bank.', 'receipt') : emptyState('Belum ada transaksi pada periode ini', 'Pilih periode lain di atas atau tambahkan transaksi baru.', 'receipt'))}</div></article>
        <article class="card list-card"><div class="card-head"><div><h2 class="card-title">Pengingat mendatang</h2><p class="card-subtitle">${pending} agenda masih aktif</p></div><button class="btn-link" type="button" data-page="reminders">Lihat semua ${icon('arrowRight')}</button></div><div class="reminder-list">${reminderRows || emptyState('Agenda masih kosong', 'Buat pengingat kecil agar hal penting tidak terlewat.', 'bell')}</div></article>
      </div>`;
  }

  function transactionRow(item, compact = false) {
    const income = item.kind === 'income';
    const owner = Number(item.user_id) === Number(state.user?.id);
    const canDelete = state.user?.role === 'admin' || owner;
    const proof = item.attachment ? proofButton('transaction', item, { compact: true }) : '';
    return `<div class="transaction-row">
      <span class="transaction-glyph${income ? '' : ' expense'}">${icon(income ? 'arrowDown' : 'arrowUp')}</span>
      <span class="transaction-main"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.category)} · ${walletLabel(walletAccountOf(item))} · ${escapeHtml(dateLabel(item.transaction_date, { day: 'numeric', month: 'short' }))}${!compact && item.created_by_name ? ` · ${escapeHtml(item.created_by_name)}` : ''}</small>${walletTransferBadge(item)}</span>
      ${proof}
      <span class="transaction-amount${income ? '' : ' expense'}">${income ? '+' : '−'} ${money(item.amount)}</span>
    </div>`;
  }

  function dashboardReminderRow(item) {
    const date = String(item.reminder_at || '').slice(0, 10);
    const [year, month, day] = date.split('-');
    const shortMonth = month ? new Intl.DateTimeFormat('id-ID', { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(Number(year), Number(month) - 1, 15))) : '';
    const allDay = Number(item.has_time ?? 1) === 0;
    const time = allDay ? 'Seharian' : String(item.reminder_at || '').slice(11, 16);
    const proof = item.attachment ? proofButton('reminder', item, { compact: true }) : '';
    return `<div class="reminder-row"><span class="date-tile"><small>${escapeHtml(shortMonth)}</small><strong>${escapeHtml(day || '—')}</strong></span><span class="reminder-main"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(time)}${item.category ? ` · ${escapeHtml(item.category)}` : ''}</small></span>${proof}</div>`;
  }

  // Halaman Mutasi Bank (bank) dan Mutasi Cash (cash) memakai kerangka yang
  // sama; data, saldo, filter, dan tulisan pembedanya mengikuti akunnya.
  function walletMarkup(account) {
    const isCash = account === 'cash';
    const otherAccount = isCash ? 'bank' : 'cash';
    const data = (isCash ? state.cash : state.finance) || { month: state.financeMonth, transactions: [], summary: { income: 0, expense: 0 }, target: 0 };
    const month = data.month || state.financeMonth;
    const kindFilter = isCash ? state.cashFilter : state.transactionFilter;
    const summary = data.summary || { income: 0, expense: 0 };
    const balance = Number(summary.balance ?? data.wallets?.[account]?.balance ?? 0);
    const openingBalance = Number(summary.opening_balance ?? data.wallets?.[account]?.opening_balance ?? 0);
    const otherBalance = Number(data.wallets?.[otherAccount]?.balance ?? 0);
    const transferIn = Number(summary.transfer_in || 0);
    const transferOut = Number(summary.transfer_out || 0);
    // Urutkan dari tanggal terbesar (akhir bulan) ke tanggal terkecil (awal bulan); id terbesar di atas bila tanggal sama.
    const records = (data.transactions || [])
      .filter((item) => kindFilter === 'all' || item.kind === kindFilter)
      .sort((a, b) => String(b.transaction_date || '').slice(0, 10).localeCompare(String(a.transaction_date || '').slice(0, 10)) || Number(b.id || 0) - Number(a.id || 0));
    const rows = records.map((item) => {
      const income = item.kind === 'income';
      const canManage = canManageEntity('transaction', item);
      return `<tr><td><span class="table-title">${escapeHtml(item.title)}</span><span class="table-subtitle">${escapeHtml(item.note || item.created_by_name || ' ')}</span></td><td>${escapeHtml(item.category)}${walletTransferBadge(item)}</td><td class="table-date">${escapeHtml(dateLabel(item.transaction_date, { day: 'numeric', month: 'short', year: 'numeric' }))}</td><td class="table-amount ${income ? 'income' : 'expense'}">${income ? '+' : '−'} ${money(item.amount)}</td><td class="table-actions-cell">${proofButton('transaction', item, { compact: true, alwaysShow: canManage })}${canManage ? `<button class="table-action edit" type="button" data-action="edit-transaction" data-id="${Number(item.id)}" aria-label="Ubah transaksi" title="Ubah transaksi">${icon('edit')}</button><button class="table-action" type="button" data-action="delete-transaction" data-id="${Number(item.id)}" aria-label="Hapus transaksi" title="Hapus transaksi">${icon('trash')}</button>` : ''}</td></tr>`;
    }).join('');
    const target = Number(data.target || 0);
    // Target pengeluaran dihitung dari seluruh pengeluaran nyata (Bank + Cash),
    // sama seperti kartu target di Ringkasan; transfer internal tidak ikut.
    const spent = Number(data.summary_total?.expense ?? summary.expense ?? 0);
    const progress = target ? Math.min(100, Math.round(spent / target * 100)) : 0;
    const transferBanner = (transferIn || transferOut) ? `<div class="wallet-transfer-banner" role="status">${icon('swap')}<span>${
      [
        transferOut ? (isCash
          ? `Setor tunai bulan ini ${money(transferOut)}: saldo Cash berkurang dan Mutasi Bank bertambah.`
          : `Tarik tunai bulan ini ${money(transferOut)}: saldo Mutasi Bank berkurang dan Mutasi Cash bertambah.`)
          : '',
        transferIn ? (isCash
          ? `Uang masuk dari tarik tunai bank bulan ini ${money(transferIn)}.`
          : `Setoran tunai dari cash bulan ini ${money(transferIn)}.`)
          : '',
      ].filter(Boolean).join(' ') + ' Transfer antar-akun ini tidak dihitung sebagai uang masuk/keluar.'
    }</span></div>` : '';
    const beforeStartBanner = walletBeforeStart(month) ? `<div class="wallet-transfer-banner" role="status">${icon('info')}<span>Mutasi Cash dimulai ${escapeHtml(walletStartLabel())}. Bulan ${escapeHtml(monthLabel(month))} diabaikan untuk cash: tarik/setor tunai pada bulan itu tidak dimasukkan ke Mutasi Cash.</span></div>` : '';
    const metrics = isCash ? `
        <article class="card finance-metric"><span class="stat-label">${icon('cash')} Saldo Cash</span><div class="stat-value">${money(balance)}</div><div class="stat-helper">Saldo awal ${money(openingBalance)} · Bank ${money(otherBalance)}</div></article>
        <article class="card finance-metric"><span class="stat-label"><span class="legend-dot"></span> Masuk dari tarik tunai bank</span><div class="stat-value" style="color:#328269">${money(transferIn)}</div><div class="stat-helper">Belum termasuk uang masuk cash lain ${money(summary.income || 0)}</div></article>
        <article class="card finance-metric"><span class="stat-label"><span class="legend-dot expense"></span> Total uang keluar cash</span><div class="stat-value" style="color:#bd6e5c">${money(summary.expense || 0)}</div><div class="stat-helper">Pengeluaran tunai nyata bulan ini</div></article>` : `
        <article class="card finance-metric"><span class="stat-label">${icon('bank')} Saldo Bank</span><div class="stat-value">${money(balance)}</div><div class="stat-helper">Saldo awal ${money(openingBalance)} · Cash ${money(otherBalance)}</div></article>
        <article class="card finance-metric"><span class="stat-label"><span class="legend-dot"></span> Total uang masuk bank</span><div class="stat-value" style="color:#328269">${money(summary.income || 0)}</div><div class="stat-helper">Tidak termasuk setoran tunai dari cash</div></article>
        <article class="card finance-metric"><span class="stat-label"><span class="legend-dot expense"></span> Total uang keluar bank</span><div class="stat-value" style="color:#bd6e5c">${money(summary.expense || 0)}</div><div class="stat-helper">Tidak termasuk tarik tunai ke cash</div></article>`;
    return `<div class="page-heading"><div><span class="eyebrow"><i class="eyebrow-dot"></i> ${isCash ? 'uang tunai di tangan' : 'uang di bank'}</span><h1>${isCash ? 'Mutasi Cash' : 'Mutasi Bank'}</h1><p>${isCash
      ? 'Uang tunai rumah. Tarik tunai dari bank masuk otomatis ke sini, pengeluaran cash mengurangi saldonya.'
      : 'Semua uang masuk dan keluar di bank. Kategori Tarik tunai memindahkan saldo dari bank ke cash.'}</p></div><div class="heading-actions finance-import-actions"><button class="btn btn-secondary" type="button" data-action="open-import" data-import-type="transactions" data-account="${account}">${icon('upload')} Import Excel</button><button class="btn btn-secondary" type="button" data-action="open-transaction" data-kind="income" data-account="${account}">${icon('plus')} Uang masuk</button><button class="btn" type="button" data-action="open-transaction" data-kind="expense" data-account="${account}">${icon('plus')} Uang keluar</button></div></div>
      <div class="finance-filter" style="margin:-5px 0 16px"><label class="sr-only" for="finance-month">Pilih bulan</label><input class="month-input" type="month" id="finance-month" data-month-filter value="${escapeHtml(month)}"><span class="text-muted" style="font-size:10px">${escapeHtml(monthLabel(month))}</span></div>
      <div class="grid finance-top-grid">${metrics}
      </div>
      ${beforeStartBanner}
      ${transferBanner}
      <div class="grid finance-layout">
        <article class="card list-card"><div class="card-head" style="padding-bottom:14px"><div><h2 class="card-title">${isCash ? 'Mutasi cash' : 'Mutasi bank'}</h2><p class="card-subtitle">${records.length} transaksi · ${escapeHtml(monthLabel(month))}</p></div><div class="filter-tabs"><button class="filter-tab${kindFilter === 'all' ? ' active' : ''}" type="button" data-kind-filter="all">Semua</button><button class="filter-tab${kindFilter === 'income' ? ' active' : ''}" type="button" data-kind-filter="income">Masuk</button><button class="filter-tab${kindFilter === 'expense' ? ' active' : ''}" type="button" data-kind-filter="expense">Keluar</button></div></div>
        ${records.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Transaksi</th><th>Kategori</th><th>Tanggal</th><th>Nominal</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : emptyState(isCash ? 'Belum ada mutasi cash' : 'Belum ada mutasi bank', isCash ? 'Tarik tunai dari Mutasi Bank akan muncul di sini, begitu juga pengeluaran cash yang kamu catat.' : 'Pilih bulan lain atau tambahkan transaksi pertamamu. Kategori Tarik tunai akan memindahkan saldo ke Mutasi Cash.', 'receipt')}</article>
        ${isCash ? `<aside class="card target-edit-card"><div class="card-head"><div><h2 class="card-title">Ringkasan cash</h2><p class="card-subtitle">${escapeHtml(monthLabel(month))}</p></div><span class="target-glyph">${icon('cash')}</span></div>
          <dl class="wallet-recap">
            <div><dt>Saldo awal bulan</dt><dd>${money(openingBalance)}</dd></div>
            <div><dt>Tarik tunai masuk</dt><dd>+ ${money(transferIn)}</dd></div>
            <div><dt>Uang masuk cash lain</dt><dd>+ ${money(summary.income || 0)}</dd></div>
            <div><dt>Uang keluar cash</dt><dd>− ${money(summary.expense || 0)}</dd></div>
            <div><dt>Setor tunai ke bank</dt><dd>− ${money(transferOut)}</dd></div>
            <div class="wallet-recap-total"><dt>Saldo akhir bulan</dt><dd>${money(balance)}</dd></div>
          </dl>
          <p class="target-footnote" style="margin-top:11px">Saldo bank saat ini ${money(otherBalance)}. Tarik tunai baru bisa dicatat dari Mutasi Bank agar kedua saldo selalu seimbang.</p>
          <button class="btn btn-soft" type="button" data-action="open-transaction" data-kind="expense" data-account="bank" style="width:100%;margin-top:11px">${icon('swap')} Tarik tunai dari bank</button>
        </aside>` : `<aside class="card target-edit-card"><div class="card-head"><div><h2 class="card-title">Target pengeluaran</h2><p class="card-subtitle">Batas belanja untuk ${escapeHtml(monthLabel(month))}</p></div><span class="target-glyph">${icon('target')}</span></div>
          ${target ? `<div class="target-amounts"><strong>${money(spent)}</strong><span>dari ${money(target)}</span></div><div class="target-progress"><span style="width:${progress}%"></span></div><div class="target-meta"><span>${spent <= target ? `${money(target - spent)} masih tersedia` : `${money(spent - target)} di atas target`}</span><strong>${progress}%</strong></div>` : `<div class="target-empty">${state.user?.role === 'admin' ? 'Tentukan batas pengeluaran agar rencana bulanan lebih terukur.' : 'Target pengeluaran bulan ini belum diatur.'}</div>`}
          ${state.user?.role === 'admin' ? `<form class="target-input-row" data-form="target"><input type="hidden" name="month" value="${escapeHtml(month)}"><div class="field"><label for="target-amount">Nominal target bulan ini</label><div class="input-wrap"><input class="input" id="target-amount" name="amount" type="text" inputmode="numeric" autocomplete="off" value="${target ? groupAmountValue(target) : ''}" placeholder="Contoh: 5,000,000" required></div></div><button class="btn btn-soft" type="submit" style="width:100%;margin-top:11px">${target ? 'Perbarui target' : 'Simpan target'}</button><p class="target-footnote">Persentase target dihitung dari seluruh uang keluar nyata (Bank + Cash) bulan ini, tidak termasuk tarik/setor tunai.</p></form>` : `<p class="target-footnote" style="margin-top:11px">Target pengeluaran bulanan diatur oleh admin rumah.</p>`}
        </aside>`}
      </div>`;
  }

  function financeMarkup() {
    return walletMarkup('bank');
  }

  function cashMarkup() {
    return walletMarkup('cash');
  }

  /* ---------------------------------------------------------------- *
   * Anggaran: estimasi per kategori, persentase, dan saran Gemini
   * ---------------------------------------------------------------- */

  const BUDGET_MAX_ITEMS = 40;

  function budgetKey(name) {
    return String(name ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  }

  // "1.500.000", "Rp 1.500.000" dan "1500000,00" sama-sama 1500000. NaN bila bukan angka.
  function parseRupiah(value) {
    let text = String(value ?? '').replace(/^\s*rp\.?/i, '').replace(/\s/g, '');
    if (!text) return 0;
    if (!/^\d[\d.,]*$/.test(text)) return NaN;
    text = text.replace(/,\d{1,2}$/, '').replace(/^(\d{4,})\.\d{1,2}$/, '$1');
    return Number(text.replace(/[.,]/g, ''));
  }

  // Persentase disimpan sebagai basis poin (12,5% = 1250) supaya tidak ada galat pecahan.
  function parsePercentBp(value) {
    const text = String(value ?? '').trim().replace('%', '').trim().replace(',', '.');
    if (!text) return 0;
    return /^\d{1,3}(\.\d*)?$/.test(text) ? Math.round(Number(text) * 100) : NaN;
  }

  function rupiahInput(value) {
    const amount = Number(value);
    return Number.isFinite(amount) && amount > 0 ? groupAmountValue(Math.round(amount)) : '';
  }

  function percentText(bp) {
    return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(Number(bp || 0) / 100);
  }

  // Pembulatan ke bawah, sama seperti server, agar 100% tidak melebihi pemasukan.
  function budgetItemAmount(item, income) {
    return item.basis === 'percent' ? Math.floor((income || 0) * item.percent_bp / 10000) : item.amount;
  }

  function budgetItemBp(item, income) {
    if (item.basis === 'percent') return item.percent_bp;
    return income > 0 ? Math.round(item.amount / income * 10000) : 0;
  }

  function copyBudgetItems(items) {
    return (items || []).map((item) => ({ category: item.category, basis: item.basis === 'percent' ? 'percent' : 'amount', percent_bp: Number(item.percent_bp || 0), amount: Number(item.amount || 0) }));
  }

  function budgetDraftFrom(view) {
    const items = copyBudgetItems(view.plan?.items);
    const planned = items.reduce((sum, item) => sum + item.amount, 0);
    const target = Number(view.target || 0);
    return { month: view.month, income: Number(view.plan?.income || 0), items, setTarget: target === 0 || target === planned, dirty: false };
  }

  function budgetTotals(draft = state.budgetDraft) {
    const income = Number(draft.income) || 0;
    const planned = draft.items.reduce((sum, item) => sum + (Number(budgetItemAmount(item, income)) || 0), 0);
    // Yang sudah lewat batas atau di luar rencana ikut memakan pemasukan, jadi sisa dihitung dari sini.
    const keys = new Set(draft.items.map((item) => budgetKey(item.category)));
    const extra = draft.items.reduce((sum, item) => sum + Math.max(0, budgetActual(item.category) - (Number(budgetItemAmount(item, income)) || 0)), 0)
      + (state.budget?.actual?.categories || []).reduce((sum, row) => sum + (keys.has(budgetKey(row.category)) ? 0 : Number(row.total)), 0);
    return { income, planned, extra, left: income - planned - extra };
  }

  function budgetActual(category) {
    const key = budgetKey(category);
    return Number((state.budget?.actual?.categories || []).find((row) => budgetKey(row.category) === key)?.total || 0);
  }

  function budgetSummaryMarkup() {
    const { income, planned, extra, left } = budgetTotals();
    const spent = Number(state.budget?.actual?.expense || 0);
    const share = income > 0 ? Math.round(planned / income * 10000) : 0;
    const usage = planned > 0 ? Math.min(100, Math.round(spent / planned * 100)) : 0;
    const over = income > 0 && left < 0;
    let note = '';
    if (!income) note = '';
    else if (planned > income) note = `<div class="budget-alert danger" role="status">${icon('info')}<span><strong>Rencana melebihi pemasukan ${money(planned - income)}.</strong> Tanpa dikurangi, selisih ini harus ditutup dari tabungan atau utang.</span></div>`;
    else if (over) note = `<div class="budget-alert danger" role="status">${icon('info')}<span><strong>Pemasukan kurang ${money(-left)} bila rencana ini dijalankan.</strong> Penyebabnya ${money(extra)} sudah terpakai di luar atau melewati rencana.</span></div>`;
    else if (planned > 0 && left < income * 0.1) note = `<div class="budget-alert" role="status">${icon('info')}<span>Rencana masih cukup, tetapi cadangannya di bawah 10% pemasukan. Biaya tak terduga bisa membuat anggaran jebol.</span></div>`;
    return `<div class="grid finance-top-grid">
        <article class="card finance-metric"><span class="stat-label">${icon('target')} Total rencana</span><div class="stat-value">${money(planned)}</div><div class="stat-helper">${income > 0 ? `${percentText(share)}% dari pemasukan ${money(income)}` : 'Isi estimasi pemasukan dulu'}</div></article>
        <article class="card finance-metric"><span class="stat-label"><span class="legend-dot expense"></span> Sudah terpakai</span><div class="stat-value">${money(spent)}</div><div class="stat-helper">${planned > 0 ? (spent > planned ? `${money(spent - planned)} di atas rencana` : `${usage}% dari rencana`) : 'Dari transaksi yang tercatat'}</div></article>
        <article class="card finance-metric"><span class="stat-label"><span class="legend-dot"></span> ${over ? 'Kekurangan' : 'Sisa untuk cadangan'}</span><div class="stat-value${over ? ' budget-negative' : ''}">${money(Math.abs(income > 0 ? left : 0))}</div><div class="stat-helper">${income > 0 ? `${percentText(Math.round(Math.abs(left) / income * 10000))}% dari pemasukan${extra > 0 ? ` · ${over ? 'termasuk' : 'sudah dikurangi'} ${money(extra)} di luar atau lewat rencana` : ''}` : 'Pemasukan dikurangi rencana'}</div></article>
      </div>${note}`;
  }

  function budgetUsageMarkup(item) {
    const amount = Number(budgetItemAmount(item, state.budgetDraft.income)) || 0;
    const spent = budgetActual(item.category);
    const average = Number((state.budget?.history?.categories || []).find((row) => budgetKey(row.category) === budgetKey(item.category))?.average || 0);
    const over = spent > amount;
    const width = amount > 0 ? Math.min(100, spent / amount * 100) : (spent > 0 ? 100 : 0);
    const status = over ? `<b class="budget-negative">lewat ${money(spent - amount)}</b>` : `sisa ${money(amount - spent)}`;
    return `<div class="report-category-bar${over ? ' over' : ''}"><span style="width:${width}%"></span></div><small>Terpakai ${money(spent)} · ${status}${average > 0 ? ` · biasanya ${money(average)}/bulan` : ''}</small>`;
  }

  function budgetRowMarkup(item, index) {
    const income = state.budgetDraft.income;
    const label = escapeHtml(item.category || `baris ${index + 1}`);
    return `<div class="budget-row">
      <input class="input budget-name" data-budget-field="category" data-index="${index}" list="budget-category-options" maxlength="40" value="${escapeHtml(item.category)}" placeholder="Nama kategori" aria-label="Kategori baris ${index + 1}" autocomplete="off">
      <div class="input-wrap budget-money"><span class="input-prefix">Rp</span><input class="input" data-budget-field="amount" data-index="${index}" inputmode="numeric" value="${rupiahInput(budgetItemAmount(item, income))}" placeholder="0" aria-label="Nominal ${label}" autocomplete="off"></div>
      <div class="input-wrap budget-percent"><input class="input" data-budget-field="percent" data-index="${index}" inputmode="decimal" value="${budgetItemBp(item, income) ? percentText(budgetItemBp(item, income)).replace(/\./g, '') : ''}" placeholder="0" aria-label="Persentase ${label}" autocomplete="off"><span class="input-suffix">%</span></div>
      <button class="table-action" type="button" data-action="budget-remove" data-index="${index}" aria-label="Hapus ${label} dari rencana" title="Hapus dari rencana">${icon('trash')}</button>
      <div class="budget-usage" data-budget-usage="${index}">${budgetUsageMarkup(item)}</div>
    </div>`;
  }

  function budgetUnplannedMarkup(canEdit) {
    const planned = new Set(state.budgetDraft.items.map((item) => budgetKey(item.category)));
    const rows = (state.budget?.actual?.categories || []).filter((row) => Number(row.total) > 0 && !planned.has(budgetKey(row.category)));
    if (!rows.length || !state.budgetDraft.items.length) return '';
    return `<div class="budget-unplanned"><strong>Terpakai di luar rencana</strong>${rows.map((row) => `<div><span>${escapeHtml(row.category)} · ${money(row.total)}</span>${canEdit ? `<button class="btn-link" type="button" data-action="budget-add-unplanned" data-category="${escapeHtml(row.category)}">${icon('plus')} Masukkan</button>` : ''}</div>`).join('')}</div>`;
  }

  function budgetStarterMarkup() {
    const view = state.budget;
    const buttons = [
      view.previous?.items?.length ? `<button class="btn btn-secondary" type="button" data-action="budget-fill" data-source="previous">${icon('repeat')} Salin rencana bulan lalu</button>` : '',
      view.history?.categories?.length ? `<button class="btn btn-secondary" type="button" data-action="budget-fill" data-source="history">${icon('chart')} Pakai rata-rata 3 bulan terakhir</button>` : '',
      `<button class="btn btn-secondary" type="button" data-action="budget-fill" data-source="categories">${icon('clipboard')} Pakai daftar kategori</button>`,
    ].join('');
    return `<div class="budget-starter"><strong>Belum ada kategori untuk bulan ini</strong><p>Pilih titik awal, lalu sesuaikan angkanya.</p><div>${buttons}</div></div>`;
  }

  function budgetEditorMarkup() {
    const draft = state.budgetDraft;
    const view = state.budget;
    const target = Number(view.target || 0);
    const hints = [
      Number(view.actual?.income) > 0 ? `Tercatat masuk bulan ini ${money(view.actual.income)}` : '',
      Number(view.history?.income) > 0 ? `rata-rata sebelumnya ${money(view.history.income)}` : '',
    ].filter(Boolean).join(' · ');
    return `<article class="card budget-card"><form data-form="budget">
      <div class="budget-income field"><label for="budget-income">Estimasi pemasukan ${escapeHtml(monthLabel(draft.month))}</label><div class="input-wrap budget-money"><span class="input-prefix">Rp</span><input class="input" id="budget-income" data-budget-field="income" inputmode="numeric" value="${rupiahInput(draft.income)}" placeholder="Contoh: 8.000.000" autocomplete="off"></div>${hints ? `<p class="form-note">${escapeHtml(hints)}</p>` : ''}</div>
      <div class="budget-list-head"><h2 class="card-title">Estimasi per kategori</h2><p class="card-subtitle">Isi rupiah atau persen; pasangannya dihitung otomatis. Baris yang diisi persen ikut berubah saat pemasukan berubah.</p></div>
      ${draft.items.length ? `<div class="budget-rows">${draft.items.map(budgetRowMarkup).join('')}</div>` : budgetStarterMarkup()}
      <datalist id="budget-category-options">${(view.categories || []).map((name) => `<option value="${escapeHtml(name)}"></option>`).join('')}</datalist>
      <button class="btn-link" type="button" data-action="budget-add">${icon('plus')} Tambah kategori</button>
      ${budgetUnplannedMarkup(true)}
      <label class="notify-check budget-target-check"><input type="checkbox" data-budget-field="target"${draft.setTarget ? ' checked' : ''}> <span>Jadikan total rencana sebagai target pengeluaran bulan ini${target > 0 ? ` (sekarang ${money(target)})` : ''}</span></label>
      <p class="error-text" data-form-error hidden></p>
      <div class="budget-save"><button class="btn" type="submit">${icon('check')} Simpan rencana</button><span class="form-note" data-budget-dirty${draft.dirty ? '' : ' hidden'}>Ada perubahan yang belum disimpan.</span></div>
    </form></article>`;
  }

  function budgetReadonlyMarkup() {
    const draft = state.budgetDraft;
    if (!draft.items.length) return `<article class="card budget-card">${emptyState('Rencana bulan ini belum dibuat', 'Admin rumah dapat mengisi estimasi pengeluaran per kategori.', 'target')}</article>`;
    return `<article class="card budget-card"><div class="budget-list-head"><h2 class="card-title">Estimasi per kategori</h2><p class="card-subtitle">Rencana diatur oleh admin rumah.</p></div><div class="budget-rows">${draft.items.map((item) => `<div class="budget-row readonly"><strong>${escapeHtml(item.category)}</strong><span>${money(item.amount)}</span><span class="text-muted">${percentText(budgetItemBp(item, draft.income))}%</span><div class="budget-usage">${budgetUsageMarkup(item)}</div></div>`).join('')}</div>${budgetUnplannedMarkup(false)}</article>`;
  }

  function budgetAdviceApplied(advice) {
    const amounts = new Map(state.budgetDraft.items.map((item) => [budgetKey(item.category), budgetItemAmount(item, state.budgetDraft.income)]));
    return advice.items.every((item) => amounts.get(budgetKey(item.category)) === item.amount);
  }

  function budgetAdviceMarkup() {
    const view = state.budget;
    const advice = view.advice;
    const canEdit = view.can_edit;
    let action = '';
    if (canEdit && !view.gemini_ready) action = `<p class="form-note">Tambahkan API key Gemini dulu untuk mendapat saran pembagian anggaran.</p><button class="btn btn-soft" type="button" data-page="settings">${icon('settings')} Buka Pengaturan</button>`;
    else if (canEdit) action = `<button class="btn${advice ? ' btn-secondary' : ''}" type="button" data-action="budget-advice">${icon('spark')} ${advice ? 'Minta saran baru' : 'Minta saran Gemini'}</button><p class="form-note">Rencana disimpan dulu. Yang dikirim ke Google: bulan, tanggal hari ini, estimasi pemasukan, serta nama dan total tiap kategori. Judul transaksi, catatan, dan nama anggota tidak dikirim.</p>`;
    let result = canEdit ? '' : (advice ? '' : '<p class="form-note">Belum ada saran untuk bulan ini.</p>');
    if (advice) {
      const applied = budgetAdviceApplied(advice);
      const left = advice.income - advice.total;
      const rows = advice.items.map((item) => {
        const before = item.planned === null ? 'baru' : money(item.planned);
        const change = item.planned === item.amount ? `<b>${money(item.amount)}</b> <span class="text-muted">tetap</span>` : `<span class="text-muted">${before} →</span> <b>${money(item.amount)}</b>`;
        return `<li><div><strong>${escapeHtml(item.category)}</strong><span>${change}</span></div><p>${escapeHtml(item.reason)}</p></li>`;
      }).join('');
      result = `<div class="budget-advice">
        ${advice.stale && !applied ? '<div class="budget-alert">Saran ini dibuat sebelum rencana terakhir diubah.</div>' : ''}
        <p class="budget-advice-summary">${escapeHtml(advice.summary)}</p>
        ${advice.fits_income ? '' : `<div class="budget-alert danger">${icon('info')}<span>Usulan ini masih melebihi pemasukan ${money(-left)}, jadi perlu dikurangi lagi sebelum dipakai.</span></div>`}
        <ul>${rows}</ul>
        <div class="budget-advice-total"><span>Total usulan</span><strong>${money(advice.total)}</strong></div>
        ${left >= 0 ? `<div class="budget-advice-total"><span>Sisa untuk cadangan</span><strong>${money(left)}</strong></div>` : ''}
        ${advice.tips.length ? `<h3>Yang bisa dilakukan</h3><ol class="steps-list">${advice.tips.map((tip) => `<li><span>${escapeHtml(tip)}</span></li>`).join('')}</ol>` : ''}
        ${canEdit ? (applied ? '<p class="form-note">Rencana sudah sama dengan saran ini.</p>' : `<button class="btn btn-soft" type="button" data-action="budget-apply">${icon('check')} Terapkan ke rencana</button>`) : ''}
        <p class="form-note">Dibuat ${escapeHtml(dateTimeLabel(advice.created_at))}. Saran AI bisa keliru; cek lagi terhadap tagihan dan kebutuhan rumahmu.</p>
      </div>`;
    }
    return `<aside class="card budget-card"><div class="target-head"><div><h2 class="card-title">Saran Gemini</h2><p class="card-subtitle">Usulan pembagian agar cukup tanpa berutang</p></div><span class="target-glyph">${icon('spark')}</span></div>${result}<div class="budget-advice-action">${action}</div></aside>`;
  }

  function budgetMarkup() {
    if (!state.budget || !state.budgetDraft) return loadingMarkup();
    const month = state.budget.month;
    return `<div class="page-heading"><div><span class="eyebrow"><i class="eyebrow-dot"></i> rencana bulanan</span><h1>Anggaran</h1><p>Bagi pemasukan ke tiap kategori sebelum uangnya terpakai.</p></div></div>
      <div class="finance-filter" style="margin:-5px 0 16px"><button class="period-step-btn" type="button" data-budget-month-step="-1" aria-label="Bulan sebelumnya">‹</button><label class="sr-only" for="budget-month">Pilih bulan anggaran</label><input class="month-input" type="month" id="budget-month" data-budget-month value="${escapeHtml(month)}"><button class="period-step-btn" type="button" data-budget-month-step="1" aria-label="Bulan berikutnya">›</button></div>
      <div data-budget-summary>${budgetSummaryMarkup()}</div>
      <div class="grid finance-layout">${state.budget.can_edit ? budgetEditorMarkup() : budgetReadonlyMarkup()}${budgetAdviceMarkup()}</div>`;
  }

  function changeBudgetMonth(month) {
    if (state.budgetDraft?.dirty && !window.confirm('Perubahan rencana belum disimpan. Pindah bulan dan buang perubahan?')) {
      renderPageContent();
      return;
    }
    state.budgetMonth = month || currentMonth();
    state.budget = null;
    state.budgetDraft = null;
    refreshPage(true);
  }

  function markBudgetDirty() {
    state.budgetDraft.dirty = true;
    const note = document.querySelector('[data-budget-dirty]');
    if (note) note.hidden = false;
  }

  // Memperbarui hitungan tanpa merender ulang form, supaya kursor tidak lompat saat mengetik.
  function syncBudgetNumbers(source = null) {
    const draft = state.budgetDraft;
    const summary = document.querySelector('[data-budget-summary]');
    if (summary) summary.innerHTML = budgetSummaryMarkup();
    document.querySelectorAll('[data-budget-field][data-index]').forEach((input) => {
      const item = draft.items[Number(input.dataset.index)];
      if (!item || input === source) return;
      if (input.dataset.budgetField === 'amount' && Number.isFinite(budgetItemAmount(item, draft.income))) input.value = rupiahInput(budgetItemAmount(item, draft.income));
      if (input.dataset.budgetField === 'percent' && Number.isFinite(budgetItemBp(item, draft.income))) {
        const bp = budgetItemBp(item, draft.income);
        input.value = bp ? percentText(bp).replace(/\./g, '') : '';
      }
    });
    document.querySelectorAll('[data-budget-usage]').forEach((node) => {
      const item = draft.items[Number(node.dataset.budgetUsage)];
      if (item) node.innerHTML = budgetUsageMarkup(item);
    });
  }

  function applyBudgetInput(input) {
    const draft = state.budgetDraft;
    if (!draft) return;
    const field = input.dataset.budgetField;
    const item = draft.items[Number(input.dataset.index)];
    if (field === 'target') draft.setTarget = input.checked;
    else if (field === 'income') draft.income = parseRupiah(input.value);
    else if (!item) return;
    else if (field === 'category') item.category = input.value;
    else if (field === 'amount') { item.basis = 'amount'; item.amount = parseRupiah(input.value); }
    else if (field === 'percent') { item.basis = 'percent'; item.percent_bp = parsePercentBp(input.value); }
    markBudgetDirty();
    syncBudgetNumbers(input);
  }

  function addBudgetItem(category = '', amount = 0) {
    if (state.budgetDraft.items.length >= BUDGET_MAX_ITEMS) { showToast(`Maksimal ${BUDGET_MAX_ITEMS} kategori per bulan.`, 'error'); return; }
    state.budgetDraft.items.push({ category, basis: 'amount', percent_bp: 0, amount });
    state.budgetDraft.dirty = true;
    renderPageContent();
    const field = category ? 'amount' : 'category';
    document.querySelector(`[data-budget-field="${field}"][data-index="${state.budgetDraft.items.length - 1}"]`)?.focus();
  }

  function fillBudget(source) {
    const view = state.budget;
    const draft = state.budgetDraft;
    if (source === 'previous') {
      draft.items = copyBudgetItems(view.previous?.items);
      if (!draft.income) draft.income = Number(view.previous?.income || 0);
    } else if (source === 'history') {
      draft.items = (view.history?.categories || []).slice(0, BUDGET_MAX_ITEMS).map((row) => ({ category: row.category, basis: 'amount', percent_bp: 0, amount: Number(row.average) }));
      if (!draft.income) draft.income = Number(view.history?.income || 0);
    } else {
      draft.items = (view.categories || []).slice(0, BUDGET_MAX_ITEMS).map((category) => ({ category, basis: 'amount', percent_bp: 0, amount: 0 }));
    }
    draft.dirty = true;
    renderPageContent();
  }

  function budgetPayload() {
    const draft = state.budgetDraft;
    if (!Number.isSafeInteger(draft.income)) throw new Error('Estimasi pemasukan harus berupa angka rupiah, misalnya 8.000.000.');
    if (draft.income < 1) throw new Error('Isi estimasi pemasukan bulan ini lebih dulu.');
    const items = [];
    draft.items.forEach((item, index) => {
      const category = item.category.trim();
      const value = item.basis === 'percent' ? item.percent_bp : item.amount;
      if (!Number.isSafeInteger(value)) throw new Error(`Baris ${index + 1}: ${item.basis === 'percent' ? 'persentase' : 'nominal'} harus berupa angka.`);
      if (!category && value === 0) return; // baris kosong yang belum dipakai
      if (!category) throw new Error(`Baris ${index + 1}: isi nama kategorinya.`);
      items.push(item.basis === 'percent' ? { category, basis: 'percent', percent_bp: value } : { category, basis: 'amount', amount: value });
    });
    return { month: draft.month, income: draft.income, items, set_target: draft.setTarget };
  }

  async function saveBudget() {
    const draft = state.budgetDraft;
    const payload = budgetPayload();
    const result = await api('budget/save', payload);
    // Bila angka diubah lagi selagi menyimpan, perubahan itu tetap dianggap belum tersimpan.
    let current = '';
    try { current = JSON.stringify(budgetPayload()); } catch { /* masih diketik */ }
    if (state.budgetDraft === draft) draft.dirty = current !== JSON.stringify(payload);
    state.dashboard = null;
    state.finance = null;
    return result;
  }

  async function requestBudgetAdvice(button) {
    await withBusyButton(button, async () => {
      const month = state.budgetDraft.month;
      if (state.budgetDraft.dirty || !state.budget.plan) await saveBudget();
      try {
        const result = await api('budget/advice', { month });
        showToast(result.message);
      } finally {
        if (state.page === 'budget' && state.budgetMonth === month) await refreshPage();
      }
    }, 'Gemini sedang menghitung…');
  }

  function applyBudgetAdvice() {
    const draft = state.budgetDraft;
    (state.budget?.advice?.items || []).forEach((suggestion) => {
      const item = draft.items.find((row) => budgetKey(row.category) === budgetKey(suggestion.category));
      if (item) Object.assign(item, { basis: 'amount', percent_bp: 0, amount: suggestion.amount });
      else draft.items.push({ category: suggestion.category, basis: 'amount', percent_bp: 0, amount: suggestion.amount });
    });
    draft.dirty = true;
    renderPageContent();
    showToast('Saran dimasukkan ke rencana. Periksa angkanya, lalu simpan.');
  }

  function geminiSettingsMarkup() {
    if (state.user?.role !== 'admin') return '';
    const g = state.settings?.gemini || {};
    return `<section class="card settings-card"><div class="card-head"><div><h2 class="card-title">Saran AI Gemini</h2><p class="settings-description">Dipakai di halaman Anggaran untuk mengusulkan pembagian pengeluaran.</p></div><span class="target-glyph">${icon('spark')}</span></div>
      <div class="connection-banner${g.configured ? '' : ' disconnected'}"><i class="connection-led"></i><span>${g.configured ? `API key tersimpan · ${escapeHtml(g.key_hint)}` : 'API key belum diisi · Anggaran tetap bisa dipakai tanpa AI'}</span></div>
      <form data-form="gemini-save" class="form-grid">
        <div class="field full-span"><label for="gemini-key">API key Gemini</label><input class="input" id="gemini-key" name="api_key" type="password" maxlength="300" autocomplete="off" placeholder="${g.configured ? 'Kosongkan untuk memakai key tersimpan' : 'Tempel dari Google AI Studio'}"${g.configured ? '' : ' required'}></div>
        <div class="field full-span"><label for="gemini-model">Model</label><input class="input" id="gemini-model" name="model" maxlength="80" autocapitalize="none" spellcheck="false" value="${escapeHtml(g.model || '')}" placeholder="${escapeHtml(g.default_model || '')}"><p class="form-note">Kosongkan untuk memakai ${escapeHtml(g.default_model || 'model bawaan')}. Ganti hanya bila Google menghentikan model ini.</p></div>
        <div class="full-span"><p class="error-text" data-form-error hidden></p><div class="settings-actions"><button class="btn" type="submit">${icon('check')} Simpan</button>${g.configured ? '<button class="btn btn-danger" type="button" data-action="gemini-delete">Hapus API key</button>' : ''}</div></div>
      </form>
      <ol class="steps-list"><li><span>Buka <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">aistudio.google.com/apikey</a> dan buat API key.</span></li><li><span>Tempel key di atas, lalu simpan. Key baru bisa butuh sekitar satu menit sampai aktif.</span></li><li><span>Buka <strong>Anggaran</strong>, isi estimasi, lalu pilih <strong>Minta saran Gemini</strong>.</span></li></ol>
      <div class="security-tip"><strong>Privasi:</strong> yang dikirim ke Google hanya bulan, tanggal hari ini, estimasi pemasukan, serta nama dan total tiap kategori. Pada paket gratis, Google dapat memakai data itu untuk mengembangkan produknya; paket berbayar tidak. Key disimpan di server dan tidak dikirim kembali ke browser.</div>
    </section>`;
  }

  function reportRangeLabel(range) {
    if (!range?.start || !range?.end) return '—';
    const start = dateLabel(range.start, { day: 'numeric', month: 'short', year: 'numeric' });
    const end = dateLabel(range.end, { day: 'numeric', month: 'short', year: 'numeric' });
    return range.start === range.end ? start : `${start} – ${end}`;
  }

  function reportPercentChange(current, previous) {
    const currentValue = Number(current || 0);
    const previousValue = Number(previous || 0);
    if (previousValue === 0) return currentValue === 0 ? '—' : 'Baru';
    const percent = (currentValue - previousValue) / Math.abs(previousValue) * 100;
    const prefix = percent > 0 ? '+' : '';
    return `${prefix}${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(percent)}%`;
  }

  function signedMoney(value) {
    const amount = Number(value || 0);
    return `${amount > 0 ? '+' : amount < 0 ? '−' : ''}${money(Math.abs(amount))}`;
  }

  function reportCategoryValue(item, kind) {
    if (!item) return 0;
    if (kind === 'income') return Number(item.income || 0);
    return Number(item.expense || 0);
  }

  function reportShare(part, total) {
    const amount = Number(part || 0);
    const whole = Number(total || 0);
    if (whole <= 0 || amount <= 0) return '0%';
    return `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(amount / whole * 100)}%`;
  }

  function reportInsightItems(data) {
    const items = [];
    const summary = data.summary || {};
    const previous = data.previous_summary;
    const currentPeriod = data.current_period || {};
    const days = Number(currentPeriod.days || 0);
    const activeDays = Number(currentPeriod.active_days || 0);
    const categories = Array.isArray(data.categories) ? data.categories : [];
    const kind = state.reportKind === 'income' ? 'income' : 'expense';
    const kindLabel = kind === 'income' ? 'uang masuk' : 'uang keluar';
    if (previous) {
      const movers = categories.map((item) => {
        const currentValue = reportCategoryValue(item, kind);
        const previousValue = reportCategoryValue(item.previous, kind);
        return { name: item.category || 'Tanpa kategori', currentValue, previousValue, difference: currentValue - previousValue };
      }).filter((item) => item.difference !== 0);
      const up = [...movers].sort((a, b) => b.difference - a.difference)[0];
      const down = [...movers].sort((a, b) => a.difference - b.difference)[0];
      if (up && up.difference > 0) items.push(`${up.name} paling naik: ${signedMoney(up.difference)} (${reportPercentChange(up.currentValue, up.previousValue)}) dibanding periode sepadan.`);
      if (down && down.difference < 0 && (!up || down.name !== up.name)) items.push(`${down.name} paling turun: ${signedMoney(down.difference)} (${reportPercentChange(down.currentValue, down.previousValue)}).`);
    }
    const projection = data.projection;
    if (projection && kind !== 'income') {
      items.push(`Kalau laju ${money(projection.daily_expense)} per hari berlanjut, uang keluar bulan ini sekitar ${money(projection.projected_expense)}${projection.target ? ` dari target ${money(projection.target)}` : ''}.`);
    }
    if (days > 3 && activeDays < Math.ceil(days * 0.5)) {
      items.push(`Baru ${activeDays} dari ${days} hari ada catatan. Rata-rata harian bisa terasa lebih kecil jika banyak hari belum dicatat.`);
    }
    const total = kind === 'income' ? Number(summary.income || 0) : Number(summary.expense || 0);
    const top = [...categories].sort((a, b) => reportCategoryValue(b, kind) - reportCategoryValue(a, kind))[0];
    if (top && total > 0 && !state.reportCategory) {
      items.push(`${top.category} mengisi ${reportShare(reportCategoryValue(top, kind), total)} ${kindLabel} pada periode ini.`);
    }
    return items.slice(0, 4);
  }

  function reportMarkup() {
    const data = state.report || {};
    const summary = data.summary || { income: 0, expense: 0, net: 0, count: 0, income_count: 0 };
    const currentPeriod = data.current_period || {};
    const matrix = data.period_matrix || { ranges: {}, summary: {}, categories: [] };
    const categoryOptions = Array.isArray(data.category_options) ? [...data.category_options] : [];
    if (state.reportCategory && !categoryOptions.includes(state.reportCategory)) categoryOptions.push(state.reportCategory);
    categoryOptions.sort((a, b) => a.localeCompare(b, 'id'));
    const categoryOptionMarkup = categoryOptions.map((category) => `<option value="${escapeHtml(category)}"${state.reportCategory === category ? ' selected' : ''}>${escapeHtml(category)}</option>`).join('');
    const measureKind = state.reportKind === 'income' ? 'income' : 'expense';
    const measureLabel = measureKind === 'income' ? 'Uang masuk' : 'Uang keluar';
    const rangeDate = (key) => reportRangeLabel(matrix.ranges?.[key]);
    const amountFor = (item, key) => Number(item?.[key]?.[measureKind] || 0);
    const amountCell = (amount) => `<td class="report-matrix-amount">${money(amount)}</td>`;
    const varianceCell = (current, previous) => {
      const difference = current - previous;
      const favorable = difference === 0 || (measureKind === 'income' ? difference > 0 : difference < 0);
      return `<td class="report-matrix-variance ${difference === 0 ? 'is-flat' : favorable ? 'is-favorable' : 'is-unfavorable'}">${signedMoney(difference)}</td>`;
    };
    const categoryRows = [...(Array.isArray(matrix.categories) ? matrix.categories : [])]
      .sort((a, b) => amountFor(b, 'ytd') - amountFor(a, 'ytd') || String(a.category).localeCompare(String(b.category), 'id'))
      .map((item) => {
        const today = amountFor(item, 'today');
        const yesterday = amountFor(item, 'yesterday');
        const mtd = amountFor(item, 'mtd');
        const lmtd = amountFor(item, 'lmtd');
        const ytd = amountFor(item, 'ytd');
        const lytd = amountFor(item, 'lytd');
        return `<tr><th scope="row">${escapeHtml(item.category || 'Tanpa kategori')}</th>${amountCell(today)}${amountCell(yesterday)}${varianceCell(today, yesterday)}${amountCell(mtd)}${amountCell(lmtd)}${varianceCell(mtd, lmtd)}${amountCell(ytd)}${amountCell(lytd)}${varianceCell(ytd, lytd)}</tr>`;
      }).join('');
    const total = matrix.summary || {};
    const totalToday = Number(total.today?.[measureKind] || 0);
    const totalYesterday = Number(total.yesterday?.[measureKind] || 0);
    const totalMtd = Number(total.mtd?.[measureKind] || 0);
    const totalLmtd = Number(total.lmtd?.[measureKind] || 0);
    const totalYtd = Number(total.ytd?.[measureKind] || 0);
    const totalLytd = Number(total.lytd?.[measureKind] || 0);
    const matrixMarkup = `<section class="card report-matrix-card"><div class="card-head"><div><h2 class="card-title">Perbandingan laporan per periode</h2><p class="card-subtitle">Mengikuti tanggal acuan ${escapeHtml(dateLabel(matrix.anchor_date || state.reportAnchorDate, { day: 'numeric', month: 'long', year: 'numeric' }))} · angka yang ditampilkan: ${escapeHtml(measureLabel)}${state.reportKind === 'all' ? ' (pilih jenis transaksi untuk mengganti)' : ''}</p></div><span class="report-comparison-icon">${icon('repeat')}</span></div><div class="report-matrix-wrap"><table class="report-matrix"><thead><tr><th class="report-matrix-description" rowspan="2" scope="col">Deskripsi / kategori</th><th colspan="3" scope="colgroup">HARIAN</th><th colspan="3" scope="colgroup">BULAN BERJALAN</th><th colspan="3" scope="colgroup">TAHUN BERJALAN</th></tr><tr><th scope="col">Today<small>${escapeHtml(rangeDate('today'))}</small></th><th scope="col">Yesterday<small>${escapeHtml(rangeDate('yesterday'))}</small></th><th scope="col">Varian</th><th scope="col">MTD<small>${escapeHtml(rangeDate('mtd'))}</small></th><th scope="col">LMTD<small>${escapeHtml(rangeDate('lmtd'))}</small></th><th scope="col">Varian</th><th scope="col">YTD<small>${escapeHtml(rangeDate('ytd'))}</small></th><th scope="col">LYTD<small>${escapeHtml(rangeDate('lytd'))}</small></th><th scope="col">Varian</th></tr></thead><tbody>${categoryRows || `<tr><td class="report-matrix-empty" colspan="10">Belum ada transaksi di periode ini.</td></tr>`}<tr class="report-matrix-total"><th scope="row">TOTAL</th>${amountCell(totalToday)}${amountCell(totalYesterday)}${varianceCell(totalToday, totalYesterday)}${amountCell(totalMtd)}${amountCell(totalLmtd)}${varianceCell(totalMtd, totalLmtd)}${amountCell(totalYtd)}${amountCell(totalLytd)}${varianceCell(totalYtd, totalLytd)}</tr></tbody></table></div><p class="report-accuracy-note">Today/Yesterday memakai tanggal acuan dan sehari sebelumnya. MTD/LMTD serta YTD/LYTD dihitung sampai tanggal acuan (tanggal akhir bulan/tahun sebelumnya disesuaikan bila bulannya lebih pendek). Varian = periode pertama dikurangi periode kedua.</p></section>`;
    const averageDailySpend = Number(currentPeriod.days) > 0 ? Number(summary.expense || 0) / Number(currentPeriod.days) : 0;
    const insightItems = reportInsightItems(data);
    const insightMarkup = insightItems.length ? `<section class="card report-insight-card"><div class="card-head"><div><h2 class="card-title">Yang perlu dilihat</h2><p class="card-subtitle">Ringkasan otomatis dari catatan pada tanggal acuan</p></div><span class="report-comparison-icon">${icon('spark')}</span></div><ul class="report-insight-list">${insightItems.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul></section>` : '';
    const highlights = Array.isArray(data.highlights) ? data.highlights : [];
    const highlightMarkup = highlights.length ? `<section class="card report-highlight-card"><div class="card-head"><div><h2 class="card-title">Transaksi terbesar pada tanggal acuan</h2><p class="card-subtitle">Catatan untuk ${escapeHtml(dateLabel(matrix.anchor_date || state.reportAnchorDate))}</p></div><span class="report-category-icon">${icon('receipt')}</span></div><div class="report-highlight-list">${highlights.map((item) => `<div class="report-highlight-row"><span class="transaction-glyph${item.kind === 'income' ? '' : ' expense'}">${icon(item.kind === 'income' ? 'arrowDown' : 'arrowUp')}</span><span class="transaction-main"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.category)} · ${escapeHtml(dateLabel(item.transaction_date, { day: 'numeric', month: 'short' }))}</small></span><span class="transaction-amount${item.kind === 'income' ? '' : ' expense'}">${item.kind === 'income' ? '+' : '−'} ${money(item.amount)}</span></div>`).join('')}</div></section>` : '';

    return `<div class="page-heading report-heading"><div><span class="eyebrow"><i class="eyebrow-dot"></i> analisis rumah</span><h1>Laporan keuangan</h1><p>Pilih satu tanggal acuan; seluruh kolom harian, MTD, LMTD, YTD, dan LYTD akan mengikuti tanggal tersebut.</p></div><div class="heading-actions"><button class="btn btn-secondary" type="button" data-action="download-report"${data.summary ? '' : ' disabled'}>${icon('download')} Unduh CSV</button></div></div>
      <section class="card report-filter-card"><div class="report-filter-grid"><div class="field"><label for="report-anchor-date">Tanggal acuan laporan</label><input class="input" id="report-anchor-date" type="date" data-report-filter="anchor" value="${escapeHtml(state.reportAnchorDate)}" required></div><div class="field"><label for="report-kind">Jenis transaksi</label><select class="select" id="report-kind" data-report-filter="kind"><option value="all"${state.reportKind === 'all' ? ' selected' : ''}>Semua jenis</option><option value="income"${state.reportKind === 'income' ? ' selected' : ''}>Uang masuk</option><option value="expense"${state.reportKind === 'expense' ? ' selected' : ''}>Uang keluar</option></select></div><div class="field"><label for="report-category">Kategori</label><select class="select" id="report-category" data-report-filter="category"><option value="">Semua kategori</option>${categoryOptionMarkup}</select></div></div><div class="report-filter-footer"><span class="report-period-meta">Tanggal acuan: <strong>${escapeHtml(dateLabel(matrix.anchor_date || state.reportAnchorDate, { day: 'numeric', month: 'long', year: 'numeric' }))}</strong> · Yesterday otomatis sehari sebelumnya</span></div><p class="error-text report-filter-error" data-report-error hidden></p></section>
      <div class="grid report-summary-grid"><article class="card report-stat-card"><span class="report-stat-label"><i class="legend-dot"></i> Uang masuk tanggal acuan</span><strong>${money(summary.income)}</strong><small>${Number(summary.income_count || 0)} transaksi masuk</small></article><article class="card report-stat-card"><span class="report-stat-label"><i class="legend-dot expense"></i> Uang keluar tanggal acuan</span><strong>${money(summary.expense)}</strong><small>Rata-rata ${money(averageDailySpend)} / hari</small></article><article class="card report-stat-card"><span class="report-stat-label">Selisih tercatat tanggal acuan</span><strong class="${Number(summary.net || 0) < 0 ? 'negative' : ''}">${money(summary.net)}</strong><small>Masuk dikurangi keluar</small></article><article class="card report-stat-card"><span class="report-stat-label">Hari acuan tercatat</span><strong>${Number(currentPeriod.active_days || 0) ? 'Ya' : 'Belum'}</strong><small>${Number(summary.count || 0)} transaksi</small></article></div>
      ${matrixMarkup}
      ${insightMarkup}
      ${highlightMarkup}`;
  }

  function downloadReportCsv() {
    const data = state.report;
    const matrix = data?.period_matrix;
    if (!matrix) return;
    const kind = state.reportKind === 'income' ? 'income' : 'expense';
    const valueFor = (item, key) => Number(item?.[key]?.[kind] || 0);
    const headers = ['Deskripsi / kategori', 'Today', 'Yesterday', 'Varian harian', 'MTD', 'LMTD', 'Varian bulanan', 'YTD', 'LYTD', 'Varian tahunan'];
    const rows = [
      ['Tanggal acuan', matrix.anchor_date || state.reportAnchorDate],
      ['Nilai yang dibandingkan', kind === 'income' ? 'Uang masuk' : 'Uang keluar'],
      [],
      headers,
    ];
    for (const item of matrix.categories || []) {
      const today = valueFor(item, 'today');
      const yesterday = valueFor(item, 'yesterday');
      const mtd = valueFor(item, 'mtd');
      const lmtd = valueFor(item, 'lmtd');
      const ytd = valueFor(item, 'ytd');
      const lytd = valueFor(item, 'lytd');
      rows.push([item.category || 'Tanpa kategori', today, yesterday, today - yesterday, mtd, lmtd, mtd - lmtd, ytd, lytd, ytd - lytd]);
    }
    const total = matrix.summary || {};
    const totalToday = valueFor(total, 'today');
    const totalYesterday = valueFor(total, 'yesterday');
    const totalMtd = valueFor(total, 'mtd');
    const totalLmtd = valueFor(total, 'lmtd');
    const totalYtd = valueFor(total, 'ytd');
    const totalLytd = valueFor(total, 'lytd');
    rows.push(['TOTAL', totalToday, totalYesterday, totalToday - totalYesterday, totalMtd, totalLmtd, totalMtd - totalLmtd, totalYtd, totalLytd, totalYtd - totalLytd]);
    const csv = `\uFEFF${rows.map((row) => row.map((value) => {
      let text = String(value ?? '');
      if (typeof value !== 'number' && /^[\s]*[=+\-@|]/.test(text)) text = `'${text}`;
      return `"${text.replace(/"/g, '""')}"`;
    }).join(';')).join('\r\n')}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `laporan-keuangan-${matrix.anchor_date || localDateValue()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // A selected date means the first of that month through that date, inclusive.
  function reminderDateRange(today = localDateValue()) {
    const selected = state.reminderPeriod;
    const parsed = new Date(`${selected}T00:00:00Z`);
    const valid = /^\d{4}-\d{2}-\d{2}$/.test(selected) && !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === selected;
    const end = valid ? selected : today;
    return [end.slice(0, 7) + '-01', end];
  }

  function filterReminderRows(rows, today = localDateValue()) {
    const [start, end] = reminderDateRange(today);
    return rows.filter((item) => {
      const date = String(item.reminder_at || '').slice(0, 10);
      return (!state.reminderCategory || item.category === state.reminderCategory)
        && date >= start && date <= end;
    });
  }

  function remindersMarkup() {
    const data = state.reminders || { reminders: [] };
    const loadedReminders = data.reminders || [];
    const categories = [...new Set(loadedReminders.map((item) => item.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'id'));
    if (state.reminderCategory && !categories.includes(state.reminderCategory)) categories.push(state.reminderCategory);
    const allReminders = filterReminderRows(loadedReminders);
    const [periodStart, periodEnd] = reminderDateRange();
    const displayDate = (date) => date.split('-').reverse().join('/');
    const filtersActive = loadedReminders.length > 0 || state.reminderCategory || state.reminderFilter !== 'all';
    const controls = `<div class="reminder-filters">
      <div class="field"><label for="reminder-category">Kategori</label><select class="input" id="reminder-category" data-reminder-control="category"><option value="">Semua kategori</option>${categories.map((category) => `<option value="${escapeHtml(category)}"${state.reminderCategory === category ? ' selected' : ''}>${escapeHtml(category)}</option>`).join('')}</select></div>
      <div class="field"><label for="reminder-period">Periode sampai tanggal</label><input class="input" id="reminder-period" data-reminder-control="period" type="date" lang="id" required value="${escapeHtml(periodEnd)}" aria-describedby="reminder-period-note"></div>
      <button class="btn btn-secondary" type="button" data-reminder-reset>Reset filter</button>
      <p class="form-note reminder-filter-note" id="reminder-period-note" role="status">Jadwal ${displayDate(periodStart)} – ${displayDate(periodEnd)} (termasuk tanggal akhir). Ringkasan mengikuti kategori dan periode.${loadedReminders.length >= 1000 ? ' Filter berlaku pada maksimal 1.000 pengingat yang dimuat.' : ''}</p>
    </div>`;
    const pending = allReminders.filter((item) => item.status === 'pending').length;
    const done = allReminders.filter((item) => item.status === 'done').length;
    const cancelled = allReminders.filter((item) => item.status === 'cancel').length;
    const reminders = state.reminderFilter === 'all' ? allReminders : allReminders.filter((item) => item.status === state.reminderFilter);
    const total = allReminders.length;
    const rows = reminders.map((item) => reminderItem(item)).join('');
    const tab = (id, label, count) => `<button class="filter-tab${state.reminderFilter === id ? ' active' : ''}" type="button" data-reminder-filter="${id}">${label}${count !== null ? ` · ${count}` : ''}</button>`;
    return `<div class="page-heading"><div><span class="eyebrow"><i class="eyebrow-dot"></i> agenda rumah</span><h1>Pengingat</h1><p>Biar hal kecil yang penting nggak kelewat.</p></div><div class="heading-actions"><button class="btn btn-secondary" type="button" data-action="open-import" data-import-type="reminders">${icon('upload')} Import Excel</button><button class="btn" type="button" data-action="open-reminder">${icon('plus')} Buat pengingat</button></div></div>
      <div class="grid reminder-summary-grid">
        <article class="card reminder-stat"><span class="reminder-stat-icon">${icon('bell')}</span><span><strong>${pending}</strong><span>Pengingat aktif</span></span></article>
        <article class="card reminder-stat"><span class="reminder-stat-icon blue">${icon('calendar')}</span><span><strong>${allReminders.filter((item) => item.status === 'pending' && String(item.reminder_at) >= `${localDateValue()} 00:00:00`).length}</strong><span>Agenda berikutnya</span></span></article>
        <article class="card reminder-stat"><span class="reminder-stat-icon coral">${icon('check')}</span><span><strong>${done}</strong><span>Selesai · ${total} total</span></span></article>
      </div>
      <article class="card"><div class="reminder-toolbar"><div><h2 class="card-title">Daftar pengingat</h2><p class="card-subtitle">Aktifkan Google Kalender otomatis di Pengaturan untuk reminder baru. Tombol kirim Google mencoba lagi ke akun terhubung; ikon kalender membuka formulir manual (bisa membuat duplikat). Perubahan/hapus belum disinkronkan.</p></div><div class="filter-tabs">${tab('all', 'Semua', null)}${tab('pending', 'Aktif', pending)}${tab('done', 'Selesai', done)}${tab('cancel', 'Cancel', cancelled)}</div></div>${controls}<p class="reminder-result-count" aria-live="polite">Menampilkan ${reminders.length} dari ${total} pengingat sesuai kategori dan periode</p><div class="reminder-list-page">${rows || (filtersActive ? emptyState('Tidak ada pengingat yang cocok', 'Coba ubah kategori, periode, atau reset filter.', 'bell') : emptyState(state.reminderFilter === 'done' ? 'Belum ada yang selesai' : 'Belum ada pengingat', 'Tambahkan agenda seperti ganti oli, bayar tagihan, atau servis rumah.', 'bell'))}</div></article>`;
  }

  function reminderItem(item) {
    const dateTime = String(item.reminder_at || '').replace('T', ' ');
    const date = dateTime.slice(0, 10);
    const allDay = Number(item.has_time ?? 1) === 0;
    const time = allDay ? '' : dateTime.slice(11, 16);
    const [year, month, day] = date.split('-').map(Number);
    const monthShort = month ? new Intl.DateTimeFormat('id-ID', { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, 15))) : '';
    const isDone = item.status === 'done';
    const isCancelled = item.status === 'cancel';
    const isPending = item.status === 'pending';
    // Pengingat sepanjang hari baru disebut lewat jadwal setelah tanggalnya berlalu.
    const isOverdue = isPending && (allDay ? date < localDateValue() : `${date} ${time}` < `${localDateValue()} ${localDateTimeValue().slice(11)}`);
    const canManage = canManageEntity('reminder', item);
    const proof = proofButton('reminder', item, { compact: true, alwaysShow: canManage });
    const thumb = item.attachment ? `<button class="reminder-thumb" type="button" data-action="open-proof" data-entity="reminder" data-id="${Number(item.id)}" aria-label="Lihat bukti gambar"><img src="${escapeHtml(item.attachment.url)}" alt="Bukti ${escapeHtml(item.title)}" loading="lazy"></button>` : '';
    const sendButton = `<button class="send-button" type="button" data-action="send-reminder" data-id="${Number(item.id)}" aria-label="Kirim pengingat ini ke WhatsApp sekarang" title="Kirim ke WhatsApp sekarang">${icon('send')}</button>`;
    const editButton = canManage ? `<button class="btn btn-secondary btn-small reminder-edit-button" type="button" data-action="edit-reminder" data-id="${Number(item.id)}" aria-label="Ubah pengingat" title="Ubah pengingat">${icon('edit')}<span>Edit</span></button>` : '';
    return `<div class="reminder-item"><span class="reminder-date-box"><small>${escapeHtml(monthShort)}</small><strong>${escapeHtml(day || '—')}</strong><span${allDay ? ' class="all-day"' : ''}>${escapeHtml(allDay ? 'Seharian' : time)}</span></span>${thumb}<span class="reminder-copy"><h3>${escapeHtml(item.title)}</h3>${item.note ? `<p>${escapeHtml(item.note)}</p>` : ''}<span class="reminder-meta"><span class="tag">${escapeHtml(item.category || 'Lainnya')}</span><span class="byline">Dibuat ${escapeHtml(item.created_by_name || 'anggota rumah')}</span>${allDay ? '<span class="status-pill status-allday">Tanpa jam</span>' : ''}${isCancelled ? '<span class="status-pill status-cancel">Cancel</span>' : isDone ? '<span class="status-pill status-done">Selesai</span>' : isOverdue ? '<span class="status-pill status-overdue">Lewat jadwal</span>' : '<span class="status-pill">Akan datang</span>'}</span></span><span class="reminder-actions">${editButton}${proof}${isPending && canManage ? `<button class="btn btn-secondary btn-small" type="button" data-action="google-send" data-id="${Number(item.id)}" aria-label="Kirim atau coba lagi ke Google Kalender terhubung" title="Kirim / coba lagi ke Google Kalender terhubung">Google ↻</button>` : ''}${isPending ? `<button class="edit-button" type="button" data-action="calendar-reminder" data-id="${Number(item.id)}" aria-label="Tambahkan ke Google Kalender" title="Buka Google Kalender">${icon('calendar')}</button>` : ''}${!isCancelled && canManage ? sendButton : ''}${!isCancelled && canManage ? `<button class="btn btn-secondary btn-small" type="button" data-action="cancel-reminder" data-id="${Number(item.id)}">Cancel</button>` : ''}${!isCancelled || canManage ? `<button class="check-button" type="button" data-action="toggle-reminder" data-id="${Number(item.id)}" aria-label="${isDone || isCancelled ? 'Aktifkan lagi' : 'Tandai selesai'}">${icon(isDone || isCancelled ? 'repeat' : 'check')}</button>` : ''}${canManage ? `<button class="delete-button" type="button" data-action="delete-reminder" data-id="${Number(item.id)}" aria-label="Hapus pengingat">${icon('trash')}</button>` : ''}</span></div>`;
  }

  function membersMarkup() {
    const members = state.members?.users || [];
    const rows = members.map((user) => {
      const phone = user.phone ? escapeHtml(user.phone) : '<span class="text-muted">— belum ada HP</span>';
      const totpBadge = user.totp_enabled ? '<span class="totp-pill" title="Verifikasi 2 Langkah aktif">2FA</span>' : '';
      return `<tr><td><span class="member-cell"><span class="avatar${user.role === 'admin' ? ' avatar-lime' : ''}">${escapeHtml(initials(user.name))}</span><span><span class="table-title">${escapeHtml(user.name)}</span><span class="table-subtitle">@${escapeHtml(user.username)}</span></span></span></td><td><span class="role-pill${user.role === 'admin' ? ' admin' : ''}">${user.role === 'admin' ? 'Admin' : 'Anggota'}</span>${totpBadge}</td><td>${phone}</td><td class="table-date">${escapeHtml(dateLabel(String(user.created_at || '').slice(0, 10), { day: 'numeric', month: 'short', year: 'numeric' }))}</td><td><div style="display:flex;gap:6px;flex-wrap:wrap">${user.role === 'member' ? `<button class="btn btn-secondary btn-small" type="button" data-action="reset-member-password" data-id="${Number(user.id)}" data-name="${escapeHtml(user.name)}">Atur ulang sandi</button>${user.totp_enabled ? `<button class="btn btn-danger btn-small" type="button" data-action="reset-member-2fa" data-id="${Number(user.id)}" data-name="${escapeHtml(user.name)}">Reset 2FA</button>` : ''}` : '<span class="text-muted" style="font-size:9px">Akun utama</span>'}<button class="btn btn-secondary btn-small" type="button" data-action="edit-member-phone" data-id="${Number(user.id)}" data-name="${escapeHtml(user.name)}" data-phone="${escapeHtml(user.phone || '')}">${icon('edit')} HP</button></div></td></tr>`;
    }).join('');
    return `<div class="page-heading"><div><span class="eyebrow"><i class="eyebrow-dot"></i> akses keluarga</span><h1>Anggota rumah</h1><p>Kelola siapa saja yang bisa mencatat keuangan dan agenda bersama.</p></div><div class="heading-actions"><button class="btn" type="button" data-action="open-user">${icon('plus')} Tambah anggota</button></div></div>
      <div class="grid members-grid"><article class="card list-card"><div class="card-head" style="padding-bottom:14px"><div><h2 class="card-title">Akun yang terdaftar</h2><p class="card-subtitle">${members.length} akun · catatan dibagikan bersama</p></div></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Nama pengguna</th><th>Peran</th><th>HP / WhatsApp</th><th>Bergabung</th><th></th></tr></thead><tbody>${rows || '<tr><td colspan="5">Belum ada anggota.</td></tr>'}</tbody></table></div></article><aside class="card members-note"><span class="target-glyph">${icon('shield')}</span><h3>Data satu rumah</h3><p>Anggota yang kamu tambahkan akan berbagi daftar transaksi, target pengeluaran, dan pengingat yang sama. Setiap catatan tetap menampilkan siapa yang membuatnya.</p><p style="margin-top:10px;color:#8a9ba0;font-size:10px">Tambahkan nomor HP di setiap anggota agar bisa dipilih sebagai penerima notifikasi WhatsApp di menu Pengaturan.</p><button class="btn-link" type="button" data-page="settings" style="margin-top:13px">Buka pengaturan notifikasi ${icon('arrowRight')}</button></aside></div>`;
  }

  function googleCalendarSettingsMarkup() {
    if (state.user?.role !== 'admin') return '';
    const g = state.settings?.google_calendar || {};
    const callback = g.redirect_uri || `${window.location.origin}/api.php?action=google/callback`;
    return `<section class="card settings-card" style="grid-column:1/-1"><div class="card-head"><div><h2 class="card-title">Google Kalender otomatis</h2><p class="settings-description">Simpan reminder baru di website → agenda dibuat di kalender utama akun Google yang dihubungkan.</p></div></div>
      <div class="connection-banner${g.connected ? '' : ' disconnected'}">${g.connected ? 'Akun terhubung' : 'Belum terhubung'} · ${g.enabled ? 'Otomatis diaktifkan' : 'Otomatis nonaktif'}</div>
      ${g.last_error ? `<p class="error-text">${escapeHtml(g.last_error)}</p>` : ''}
      <form data-form="google-save" class="form-grid">
        <div class="field full-span"><label for="google-id">Google OAuth Client ID</label><input class="input" id="google-id" name="client_id" value="${escapeHtml(g.client_id || '')}" maxlength="300" required></div>
        <div class="field full-span"><label for="google-secret">Client Secret</label><input class="input" id="google-secret" name="client_secret" type="password" maxlength="500" autocomplete="new-password" placeholder="${g.has_secret ? 'Kosongkan untuk memakai secret tersimpan' : 'Tempel dari Google Cloud'}" ${g.has_secret ? '' : 'required'}></div>
        <div class="field full-span"><label for="google-redirect">Authorized redirect URI (harus sama di Google Cloud)</label><input class="input" id="google-redirect" name="redirect_uri" type="url" value="${escapeHtml(callback)}" required></div>
        <div class="field"><label for="google-minutes">Notifikasi sebelum agenda</label><select class="select" id="google-minutes" name="minutes">${[[0,'Tepat waktu'],[5,'5 menit'],[10,'10 menit'],[30,'30 menit'],[60,'1 jam'],[1440,'1 hari']].map(([n,label]) => `<option value="${n}"${Number(g.minutes ?? 10) === n ? ' selected' : ''}>${label}</option>`).join('')}</select></div>
        <div class="field"><label><input type="checkbox" name="enabled" value="1"${g.enabled ? ' checked' : ''}> Otomatis kirim reminder baru</label></div>
        <div class="full-span"><p class="error-text" data-form-error hidden></p><button class="btn" type="submit">Simpan konfigurasi</button></div>
      </form>
      <div class="settings-actions"><button class="btn btn-secondary" type="button" data-action="google-connect">${g.connected ? 'Hubungkan ulang / ganti akun' : 'Hubungkan akun Google'}</button>${g.connected ? '<button class="btn btn-danger" type="button" data-action="google-disconnect">Putuskan koneksi</button>' : ''}</div>
      <ol class="steps-list"><li>Di Google Cloud, aktifkan <strong>Google Calendar API</strong>, lalu siapkan OAuth consent screen. Jika mode Testing, tambahkan email Google kamu sebagai test user.</li><li>Buat OAuth Client bertipe <strong>Web application</strong>. Masukkan URL callback di atas sebagai <strong>Authorized redirect URI</strong>.</li><li>Isi Client ID dan Secret di sini, centang otomatis, lalu <strong>Simpan konfigurasi</strong>.</li><li>Klik <strong>Hubungkan akun Google</strong>, pilih akun tujuan dan izinkan akses kalender. Kembali ke website, lalu buat reminder percobaan.</li></ol>
      <div class="security-tip">Satu kalender utama untuk satu rumah: reminder baru dari semua anggota dikirim ke akun ini, bukan otomatis ke kalender masing-masing anggota. Tanpa jam dijadwalkan pukul 09:00. Aktifkan notifikasi Google Kalender di HP. Jika gagal, reminder tetap tersimpan; gunakan tombol kirim Google pada agenda untuk mencoba lagi tanpa membuat duplikat. Impor massal serta ubah/hapus/selesai belum disinkronkan; kelola agenda lama langsung di Google Kalender. Secret/token disimpan di database server dan ikut backup: jaga file backup tetap privat. Mode Testing Google dapat membuat izin offline kedaluwarsa setelah 7 hari.</div>
    </section>`;
  }

  function settingsMarkup() {
    const whatsapp = state.settings?.whatsapp || { connected: false, target: '', token_hint: '' };
    const isAdmin = state.user?.role === 'admin';
    const database = state.settings?.database || null;
    const backupPanel = database ? `
        <section class="card settings-card settings-backup"><div class="card-head"><div><h2 class="card-title">Backup &amp; database</h2><p class="settings-description">Semua catatan tersimpan permanen di database ${escapeHtml(database.driver)}.</p></div><span class="target-glyph">${icon('download')}</span></div>
          <div class="backup-stats">
            <article><span>Transaksi</span><strong>${Number(database.tables?.transactions || 0)}</strong></article>
            <article><span>Pengingat</span><strong>${Number(database.tables?.reminders || 0)}</strong></article>
            <article><span>Bukti gambar</span><strong>${Number(database.attachment_count || 0)}</strong></article>
            <article><span>Ukuran bukti</span><strong>${escapeHtml(database.attachment_size || '0 B')}</strong></article>
          </div>
          <p class="settings-description backup-note">${database.file ? `File database lokal: <code>${escapeHtml(database.file)}</code>. ` : ''}Total ${Number(database.total_rows || 0)} baris data siap dicek kapan saja. Unduh file <code>.sql</code> untuk menyimpan salinan atau memindahkannya ke hosting lain.</p>
          <div class="settings-actions"><a class="btn" href="/api.php?action=backup/download" download>${icon('download')} Unduh backup .sql</a></div>
          <div class="security-tip"><strong>Catatan:</strong> file backup memuat seluruh catatan keuangan, pengingat, dan gambar bukti. ${database.secrets_encrypted ? 'Enkripsi rahasia at-rest (<code>app_encryption_key</code>) <strong>aktif</strong> sehingga token Google/Fonnte terenkripsi di dalam backup.' : 'Tambahkan <code>app_encryption_key</code> (minimal 32 karakter acak) di <code>config.php</code> agar token integrasi dienkripsi di database &amp; backup.'} Simpan backup di tempat aman dan jangan dibagikan.</div>
        </section>` : '';
    const whatsappPanel = isAdmin ? `
        <section class="card settings-card"><div class="card-head"><div><h2 class="card-title">Notifikasi WhatsApp (Fonnte)</h2><p class="settings-description">Kabar langsung saat pengingat dibuat.</p></div><span class="target-glyph">${icon('send')}</span></div><div class="connection-banner${whatsapp.connected ? '' : ' disconnected'}"><i class="connection-led"></i><span>${whatsapp.connected ? `Perangkat tersambung${whatsapp.target ? ` · ${escapeHtml(whatsapp.target)}` : ''}${whatsapp.token_hint ? ` · token ${escapeHtml(whatsapp.token_hint)}` : ''}` : 'Belum tersambung · pengingat tetap disimpan di website'}</span></div><form data-form="whatsapp-save" class="form-grid"><div class="field full-span"><label for="wa-token">Token perangkat Fonnte</label><input class="input" id="wa-token" name="token" type="password" autocomplete="off" placeholder="${whatsapp.connected ? 'Kosongkan untuk memakai token tersimpan' : 'Salin dari menu Device di dashboard Fonnte'}"></div><div class="field full-span"><label for="wa-target">Nomor WhatsApp tujuan</label><input class="input" id="wa-target" name="target" type="text" inputmode="tel" value="${escapeHtml(whatsapp.target || '')}" placeholder="Contoh: 08123456789 atau 6281234567890-123@g.us (grup)"></div><p class="form-note full-span">Token hanya disimpan di server dan tidak pernah dikirim kembali ke browser. Nomor tujuan boleh nomor pribadi atau ID grup WhatsApp.</p><div class="full-span"><p class="error-text" data-form-error hidden></p><div class="settings-actions"><button class="btn" type="submit">${icon('check')} Simpan & hubungkan</button>${whatsapp.connected ? `<button class="btn btn-secondary" type="button" data-action="whatsapp-test">${icon('send')} Tes kirim WhatsApp</button><button class="btn btn-secondary" type="button" data-action="reminder-test">${icon('bell')} Tes kirim pengingat</button><button class="btn btn-danger" type="button" data-action="whatsapp-disconnect">Lepas koneksi</button>` : ''}<button class="btn btn-secondary" type="button" data-action="whatsapp-device">Cek perangkat</button></div></div></form><ol class="steps-list"><li>Daftar atau masuk ke <strong>fonnte.com</strong>, buat perangkat (device), lalu sambungkan WhatsApp lewat scan QR di dashboard Fonnte.</li><li>Pastikan perangkat berstatus <strong>connect</strong>, lalu salin <strong>token perangkat</strong> dari menu Device.</li><li>Tempel token dan nomor WhatsApp tujuan di atas, lalu pilih <strong>Simpan & hubungkan</strong>. Aplikasi memeriksa perangkat dan mengirim pesan percobaan.</li><li>Uji bentuk kabarnya dengan <strong>Tes kirim pengingat</strong>. Untuk pengingat tertentu, pakai ikon kirim pada daftar <strong>Pengingat</strong> supaya langsung diteruskan ke WhatsApp.</li></ol><div class="security-tip"><strong>Notifikasi tepat waktu:</strong> untuk kabar otomatis saat tanggal/jam jatuh tempo, aktifkan tugas terjadwal ke <code>/cron.php?key=...</code> setiap 5–15 menit. Panduannya ada di README. Kalau hosting belum menyediakan cron, kirim manual dari daftar pengingat. Setiap pesan memakai kuota Fonnte.</div></section>` : `
        <section class="card settings-card"><div class="card-head"><div><h2 class="card-title">Notifikasi WhatsApp (Fonnte)</h2><p class="settings-description">Status koneksi pengingat rumah.</p></div><span class="target-glyph">${icon('send')}</span></div><div class="connection-banner${whatsapp.connected ? '' : ' disconnected'}"><i class="connection-led"></i><span>${whatsapp.connected ? 'Notifikasi WhatsApp rumah sudah tersambung.' : 'Notifikasi WhatsApp belum tersambung.'}</span></div><p class="settings-description" style="margin-top:13px">Pengaturan WhatsApp dikelola admin rumah. Kamu tetap bisa membuat pengingat; semuanya terlihat di daftar bersama.</p><p class="settings-description" style="margin-top:7px">Fitur tanya laporan lewat WhatsApp hanya tersedia untuk nomor yang didaftarkan admin di menu <strong>Bot WhatsApp</strong>.</p></section>`;
    const notify = state.settings?.whatsapp_notify || { max_devices: 5, targets: [], user_ids: [], types: ['reminders'] };
    const notifyTargetsPreview = state.settings?.whatsapp_notify_targets || [];
    const houseUsers = state.settings?.house_users || [];
    const notifyPanel = !isAdmin ? '' : (() => {
      const maxDevices = Number(notify.max_devices || 5);
      const targetsList = (notify.targets || []).join('\n');
      const userIds = notify.user_ids || [];
      const types = notify.types || ['reminders'];
      const isType = (t) => types.includes(t);
      const preview = notifyTargetsPreview.length
        ? notifyTargetsPreview.map((p) => `<span class="notify-preview-chip">`+escapeHtml(p)+`</span>`).join(' ')
        : '<span class="text-muted" style="font-size:10px">Belum ada penerima — atur di bawah.</span>';
      const mainTargetNote = whatsapp.target ? `Nomor utama: <code>`+escapeHtml(whatsapp.target)+`</code> selalu ikut (jika terhubung).` : 'Nomor utama belum diatur — isi dulu di panel Fonnte di atas.';
      const userRows = houseUsers.map((u) => {
        const hasPhone = u.phone && u.phone_normalized;
        const checked = userIds.includes(Number(u.id)) ? ' checked' : '';
        return `<label class="notify-user-row"><input type="checkbox" name="notify_user_ids" value="`+Number(u.id)+`"`+checked+` `+(hasPhone ? '' : ' disabled')+`><span class="notify-user-meta"><strong>`+escapeHtml(u.name)+`</strong><small>@`+escapeHtml(u.username)+` · `+(hasPhone ? escapeHtml(u.phone) : '<em style="color:#b07d5a">belum ada HP — atur di menu Anggota</em>')+`</small></span>`+(hasPhone ? `<span class="role-pill">`+escapeHtml(u.phone_normalized)+`</span>` : '')+`</label>`;
      }).join('') || '<p class="text-muted" style="font-size:10px">Belum ada anggota rumah.</p>';
      return `
        <section class="card settings-card settings-notify" style="grid-column:1/-1"><div class="card-head"><div><h2 class="card-title">Penerima notifikasi &amp; batas perangkat</h2><p class="settings-description">Atur berapa device yang boleh dapat notif keuangan &amp; pengingat, dan pilih siapa saja penerimanya.</p></div><span class="target-glyph">`+icon('users')+`</span></div>
          <div class="connection-banner`+(whatsapp.connected ? '' : ' disconnected')+`"><i class="connection-led"></i><span>`+(whatsapp.connected ? `Siap kirim ke `+notifyTargetsPreview.length+` perangkat (maks `+maxDevices+`)` : 'Hubungkan Fonnte dulu untuk mengirim notifikasi')+` · `+mainTargetNote+`</span></div>
          <div style="margin-top:14px;display:flex;flex-wrap:wrap;gap:6px;align-items:center"><span style="font-size:10px;color:#6b7d7f">Pratinjau penerima aktif:</span> `+preview+`</div>
          <form data-form="whatsapp-notify-save" class="form-grid" style="margin-top:16px">
            <div class="field"><label for="notify-max-devices">Batas maksimal perangkat penerima</label><input class="input" id="notify-max-devices" name="max_devices" type="number" min="1" max="20" value="`+maxDevices+`" required><p class="form-note">1–20 perangkat. Termasuk nomor utama + nomor tambahan + HP anggota terpilih. Jika melebihi batas, yang terdepan yang dipakai.</p></div>
            <div class="field"><label>Jenis notifikasi yang dikirim</label><div class="notify-types">
              <label class="notify-check"><input type="checkbox" name="notify_types" value="reminders" `+(isType('reminders') ? 'checked' : '')+`> Pengingat (jatuh tempo &amp; manual)</label>
              <label class="notify-check"><input type="checkbox" name="notify_types" value="finance" `+(isType('finance') ? 'checked' : '')+`> Keuangan (transaksi baru)</label>
              <label class="notify-check"><input type="checkbox" name="notify_types" value="monthly_report" `+(isType('monthly_report') ? 'checked' : '')+`> Laporan bulanan otomatis</label>
            </div><p class="form-note">Hapus centang untuk mematikan jenis notifikasi tertentu.</p></div>
            <div class="field full-span"><label>Pilih anggota rumah yang menerima notifikasi</label><div class="notify-user-list">`+userRows+`</div><p class="form-note">Hanya anggota dengan nomor HP yang bisa dipilih. Atur HP anggota di menu <strong>Anggota rumah</strong> → tombol HP.</p></div>
            <div class="field full-span"><label for="notify-targets">Nomor tujuan tambahan</label><textarea class="textarea" id="notify-targets" name="targets" rows="3" placeholder="08123456789&#10;628987654321&#10;120363028xxx@g.us (ID grup)">`+escapeHtml(targetsList)+`</textarea><p class="form-note">Satu nomor per baris. Bisa nomor pribadi (08…/62…) atau ID grup WhatsApp (…@g.us). Nomor utama di atas sudah otomatis ikut, tidak perlu ditulis ulang.</p></div>
            <div class="full-span"><p class="error-text" data-form-error hidden></p><div class="settings-actions"><button class="btn" type="submit">`+icon('check')+` Simpan pengaturan penerima</button><button class="btn btn-secondary" type="button" data-action="notify-test">`+icon('send')+` Tes kirim ke semua penerima</button></div></div>
          </form>
          <div class="security-tip"><strong>Cara cek:</strong> setelah simpan, coba <em>Tes kirim ke semua penerima</em> — semua nomor terpilih akan mendapat pesan uji. Untuk pengingat spesifik gunakan tombol <em>kirim</em> di daftar Pengingat. Kuota Fonnte dihitung per perangkat penerima.</div>
        </section>`;
    })();
    const whatsappBot = state.settings?.whatsapp_bot || null;
    const botContacts = whatsappBot?.contacts || [];
    const botMonthly = whatsappBot?.monthly || { enabled: false, day: 'last', time: '20:00', last_key: '', last_label: '', last_at: '' };
    const botContactRows = botContacts.map((contact) => `<tr><td><span class="table-title">${escapeHtml(contact.name || 'Tanpa nama')}</span><span class="table-subtitle">${escapeHtml(contact.phone)}</span></td><td><span class="role-pill${contact.access === 'admin' ? ' admin' : ''}">${contact.access === 'admin' ? 'Admin' : 'Anggota'}</span></td><td><span class="status-pill${contact.active ? '' : ' status-done'}">${contact.active ? 'Aktif' : 'Nonaktif'}</span></td><td class="table-date">${contact.last_message_at ? escapeHtml(contact.last_message_at) : '—'}</td><td><button class="btn btn-secondary btn-small" type="button" data-action="wa-contact-toggle" data-id="${Number(contact.id)}">${contact.active ? 'Nonaktifkan' : 'Aktifkan'}</button> <button class="btn btn-danger btn-small" type="button" data-action="wa-contact-delete" data-id="${Number(contact.id)}">Hapus</button></td></tr>`).join('');
    const botDayOptions = ['last', ...Array.from({ length: 28 }, (_, index) => String(index + 1))].map((day) => `<option value="${day}"${String(botMonthly.day) === day ? ' selected' : ''}>${day === 'last' ? 'Hari terakhir bulan berjalan' : `Tanggal ${day} (rekap bulan lalu)`}</option>`).join('');
    const botPanel = isAdmin && whatsappBot ? `
        <section class="card settings-card settings-bot" style="grid-column:1/-1"><div class="card-head"><div><h2 class="card-title">Bot WhatsApp: tanya laporan &amp; rekap otomatis</h2><p class="settings-description">Balas pertanyaan laporan lewat WhatsApp dan kirim rekap di akhir bulan.</p></div><span class="target-glyph">${icon('spark')}</span></div>
          <div class="security-tip"><strong>Langkah menghubungkan:</strong> buka dashboard Fonnte → <strong>Device</strong> → <strong>Edit</strong> → tempel alamat di bawah pada kolom <strong>Webhook</strong> → simpan. Setelah itu kirim pesan <code>laporan</code> dari nomor yang terdaftar.</div>
          <div class="field full-span"><label for="wa-webhook-url">Alamat webhook (rahasia)</label><input class="input" id="wa-webhook-url" type="text" readonly value="${escapeHtml(whatsappBot.webhook_url)}"><p class="form-note">Jangan bagikan alamat ini. Siapa pun yang memilikinya bisa memicu bot. Ganti kuncinya kapan saja lewat tombol di samping.</p></div>
          <div class="settings-actions"><button class="btn btn-secondary" type="button" data-action="wa-webhook-copy">${icon('download')} Salin alamat webhook</button><button class="btn btn-danger" type="button" data-action="wa-webhook-reset">Ganti kunci webhook</button></div>
          <div class="card-head" style="margin-top:22px"><div><h3 class="card-title">Nomor yang boleh bertanya</h3><p class="settings-description">Hanya nomor di daftar ini yang dilayani bot. Nomor lain akan diarahkan untuk menghubungi admin.</p></div></div>
          <form data-form="wa-contact-save" class="form-grid"><div class="field"><label for="wa-contact-phone">Nomor WhatsApp</label><input class="input" id="wa-contact-phone" name="phone" type="tel" placeholder="08123456789" required></div><div class="field"><label for="wa-contact-name">Nama pemilik</label><input class="input" id="wa-contact-name" name="name" type="text" maxlength="80" placeholder="Contoh: Bu Rina"></div><div class="field full-span"><label for="wa-contact-access">Hak akses</label><select class="select" id="wa-contact-access" name="access"><option value="member">Anggota — hanya pengeluaran &amp; target</option><option value="admin">Admin — semua laporan termasuk saldo &amp; uang masuk</option></select></div><div class="full-span"><p class="error-text" data-form-error hidden></p><button class="btn" type="submit">${icon('plus')} Tambah nomor</button></div></form>
          <div class="table-wrap" style="margin-top:14px"><table class="data-table"><thead><tr><th>Nomor</th><th>Akses</th><th>Status</th><th>Pesan terakhir</th><th></th></tr></thead><tbody>${botContactRows || '<tr><td colspan="5">Belum ada nomor yang didaftarkan. Tambahkan nomor sendiri lebih dulu supaya bisa bertanya ke bot.</td></tr>'}</tbody></table></div>
          <div class="card-head" style="margin-top:22px"><div><h3 class="card-title">Laporan bulanan otomatis</h3><p class="settings-description">Ringkasan pemasukan, pengeluaran, dan status target dikirim ke nomor utama serta semua nomor terdaftar.</p></div></div>
          <form data-form="wa-monthly-save" class="form-grid"><div class="field full-span"><label style="display:flex;align-items:center;gap:8px;font-weight:500"><input type="checkbox" name="enabled" value="1"${botMonthly.enabled ? ' checked' : ''}> Aktifkan laporan bulanan otomatis</label></div><div class="field"><label for="wa-monthly-day">Tanggal kirim</label><select class="select" id="wa-monthly-day" name="day">${botDayOptions}</select></div><div class="field"><label for="wa-monthly-time">Jam kirim (WIB)</label><input class="input" id="wa-monthly-time" name="time" type="time" value="${escapeHtml(botMonthly.time || '20:00')}" required></div><p class="form-note full-span">“Hari terakhir bulan berjalan” mengirim rekap bulan yang sedang berjalan di akhir bulan. Pilihan tanggal 1–28 mengirim rekap bulan lalu pada tanggal tersebut.</p><div class="full-span"><p class="error-text" data-form-error hidden></p><button class="btn" type="submit">Simpan jadwal</button></div></form>
          <p class="form-note">${botMonthly.last_key ? `Terakhir dikirim otomatis: ${escapeHtml(botMonthly.last_label || botMonthly.last_key)}${botMonthly.last_at ? ` pukul ${escapeHtml(String(botMonthly.last_at).slice(11, 16))}` : ''}.` : 'Laporan otomatis belum pernah terkirim. Pastikan cron berjalan.'}</p>
          <form data-form="wa-report-send" class="form-grid"><div class="field"><label for="wa-report-month">Kirim laporan sekarang</label><input class="input" id="wa-report-month" name="month" type="month" value="${escapeHtml(currentMonth())}" required></div><div class="field full-span"><button class="btn btn-secondary" type="submit">${icon('send')} Kirim laporan ke WhatsApp</button></div></form>
          <div class="card-head" style="margin-top:22px"><div><h3 class="card-title">Contoh pertanyaan yang bisa dikirim</h3><p class="settings-description">Ketik langsung di WhatsApp, tanpa tanda kutip.</p></div></div>
          <ol class="steps-list"><li><code>laporan</code> — rekap bulan ini.</li><li><code>laporan bulan lalu</code> atau <code>laporan oktober 2025</code>.</li><li><code>pengeluaran kategori tagihan bulan ini</code>.</li><li><code>target bulan ini</code> — cek sudah sesuai target atau minus.</li><li><code>5 pengeluaran terbesar bulan ini</code> dan <code>transaksi terakhir</code>.</li><li><code>saldo</code> — hanya untuk nomor dengan akses admin.</li></ol>
          <div class="security-tip"><strong>Keamanan:</strong> bot hanya menjawab nomor terdaftar dan tidak pernah menampilkan token. Akses <strong>Admin</strong> memperlihatkan uang masuk dan saldo; pilih <strong>Anggota</strong> bila cukup pengeluaran dan target. Untuk grup, daftarkan ID grup (berakhiran <code>@g.us</code>) — semua anggota grup itu bisa bertanya dengan hak akses yang dipilih untuk grup; sebaiknya pilih <strong>Anggota</strong>.</div>
        </section>` : '';
    const twoFactor = state.settings?.two_factor || { enabled: Boolean(state.user?.totp_enabled), enabled_at: '', backup_remaining: 0 };
    const setup2fa = state.totpSetup;
    const backupCodes = Array.isArray(state.totpBackupCodes) && state.totpBackupCodes.length > 0 ? state.totpBackupCodes : null;
    const twoFactorPanel = `
        <section class="card settings-card"><div class="card-head"><div><h2 class="card-title">Verifikasi 2 Langkah (2FA)</h2><p class="settings-description">Lapisan pengaman ekstra saat login dengan kode 6 digit dari aplikasi Authenticator.</p></div><span class="target-glyph">${icon('shield')}</span></div>
          <div class="connection-banner${twoFactor.enabled ? '' : ' disconnected'}"><i class="connection-led"></i><span>${twoFactor.enabled ? `2FA Aktif · ${Number(twoFactor.backup_remaining || 0)} kode pemulihan darurat tersisa` : 'Belum aktif (opsional) · login memakai kata sandi saja'}</span></div>
          ${backupCodes ? `<div class="totp-backup-box"><strong style="font-size:12px;color:#6e4b16">Simpan 8 kode pemulihan darurat ini sekarang!</strong><p class="form-note" style="margin:0">Kode ini hanya ditampilkan <strong>satu kali</strong>. Setiap kode bisa dipakai 1x untuk masuk jika HP hilang atau ganti perangkat.</p><div class="totp-backup-grid">${backupCodes.map((c) => `<code class="totp-backup-item">${escapeHtml(c)}</code>`).join('')}</div><div class="settings-actions"><button class="btn btn-secondary btn-small" type="button" data-action="totp-copy-backups">Salin 8 kode</button><button class="btn btn-small" type="button" data-action="totp-dismiss-backups">${icon('check')} Sudah saya simpan</button></div></div>` : ''}
          ${twoFactor.enabled ? `
            <form data-form="2fa-disable" class="form-grid" style="margin-top:14px">
              <div class="field full-span"><label for="tfa-disable-pass">Kata sandi saat ini</label><input class="input" id="tfa-disable-pass" name="current_password" type="password" autocomplete="current-password" required></div>
              <div class="field full-span"><label for="tfa-disable-code">Kode 6 digit OTP / kode pemulihan</label><input class="input totp-code-input" id="tfa-disable-code" name="code" type="text" placeholder="123456 atau XXXX-XXXX" autocomplete="one-time-code" maxlength="16" required></div>
              <div class="full-span"><p class="error-text" data-form-error hidden></p><button class="btn btn-danger" type="submit">Nonaktifkan 2FA</button></div>
            </form>
          ` : setup2fa ? `
            <div class="totp-setup-box">
              <div class="totp-qr-row">
                ${setup2fa.qr_svg ? `<img class="totp-qr-img" src="${escapeHtml(setup2fa.qr_svg)}" alt="QR Code Authenticator">` : ''}
                <div class="totp-secret-box">
                  <span style="font-size:11px;font-weight:700;color:#243a43">1. Scan QR atau salin kunci manual:</span>
                  <code class="totp-secret-code">${escapeHtml(setup2fa.secret_formatted || setup2fa.secret || '')}</code>
                  <div><button class="btn btn-secondary btn-small" type="button" data-action="totp-copy-secret">Salin kunci</button></div>
                  <span class="form-note" style="margin:0">Buka Google Authenticator, Authy, Microsoft Authenticator, atau Bitwarden → Tambah akun → Scan QR / masukkan kunci setup.</span>
                </div>
              </div>
              <form data-form="2fa-enable" class="form-grid">
                <div class="field full-span"><label for="tfa-enable-code">2. Masukkan kode 6 digit yang muncul di aplikasi</label><input class="input totp-code-input" id="tfa-enable-code" name="code" type="text" inputmode="numeric" pattern="[0-9 ]{6,8}" placeholder="123456" autocomplete="one-time-code" maxlength="8" required></div>
                <div class="full-span"><p class="error-text" data-form-error hidden></p><div class="settings-actions"><button class="btn" type="submit">${icon('shield')} Aktifkan 2FA sekarang</button><button class="btn btn-secondary" type="button" data-action="totp-cancel-setup">Batal</button></div></div>
              </form>
            </div>
          ` : `
            <form data-form="2fa-setup" class="form-grid" style="margin-top:14px">
              <div class="field full-span"><label for="tfa-setup-pass">Konfirmasi kata sandi saat ini</label><input class="input" id="tfa-setup-pass" name="current_password" type="password" placeholder="Masukkan kata sandi untuk mulai mengatur 2FA" autocomplete="current-password" required></div>
              <div class="full-span"><p class="error-text" data-form-error hidden></p><button class="btn" type="submit">${icon('shield')} Mulai aktifkan 2FA</button></div>
            </form>
            <div class="security-tip"><strong>Kenapa perlu 2FA?</strong> Walau kata sandi sampai bocor atau ditebak orang lain, akun tetap terkunci rapat karena kode 6 digit berubah setiap 30 detik hanya di HP kamu. QR dibuat langsung di server sendiri tanpa pihak ketiga.</div>
          `}
        </section>`;
    return `<div class="page-heading"><div><span class="eyebrow"><i class="eyebrow-dot"></i> kelola akun</span><h1>Pengaturan</h1><p>Jaga akun tetap aman${isAdmin ? ' dan sambungkan pengingat ke WhatsApp' : ''}.</p></div></div>
      <div class="grid settings-grid">
        <section class="card settings-card"><div class="card-head"><div><h2 class="card-title">Keamanan akun</h2><p class="settings-description">Sedang masuk sebagai <strong>${escapeHtml(state.user?.name)}</strong> (@${escapeHtml(state.user?.username)}).</p></div><span class="target-glyph">${icon('lock')}</span></div><form data-form="password-change" class="form-grid"><div class="field full-span"><label for="current-password">Kata sandi saat ini</label><input class="input" id="current-password" name="current_password" type="password" autocomplete="current-password" required></div><div class="field full-span"><label for="new-password">Kata sandi baru</label><input class="input" id="new-password" name="new_password" type="password" minlength="12" autocomplete="new-password" placeholder="Minimal 12 karakter (maksimal 72 byte)" required></div><div class="field full-span"><label for="confirm-password">Ulangi kata sandi baru</label><input class="input" id="confirm-password" name="confirm_password" type="password" minlength="12" autocomplete="new-password" required></div><div class="full-span"><p class="error-text" data-form-error hidden></p><button class="btn btn-soft" type="submit">${icon('shield')} Ganti kata sandi</button></div></form><div class="security-tip"><strong>Saran:</strong> gunakan kata sandi unik dan jangan membagikan akun admin. Kata sandi disimpan dalam bentuk hash.</div></section>
        ${twoFactorPanel}
        ${googleCalendarSettingsMarkup()}
        ${geminiSettingsMarkup()}
        ${whatsappPanel}
        ${notifyPanel}
        ${botPanel}
        ${backupPanel}
      </div>`;
  }

  async function loadCategoryLookup(listId, type) {
    const list = document.getElementById(listId);
    if (!list) return;
    list.dataset.categoryType = type;
    try {
      const result = await api('categories/list');
      if (document.getElementById(listId) !== list || list.dataset.categoryType !== type) return;
      list.innerHTML = result.categories.filter((item) => item.category_type === type)
        .map((item) => `<option value="${escapeHtml(item.name)}"></option>`).join('');
    } catch (error) {
      // Keep the form usable for manually entered categories; never erase typed text.
      showToast('Lookup kategori belum termuat. Kategori tetap bisa diketik manual.', 'error');
    }
  }

  // Daftar kategori awal per akun + jenis. Tarik tunai ada di pengeluaran
  // bank, setor tunai di pengeluaran cash, dan keduanya juga muncul pada
  // sisi pasangannya (pemasukan) supaya baris yang sudah ada tetap terbaca.
  function walletBaseCategories(account, kind) {
    if (kind === 'income') {
      return account === 'cash'
        ? ['Tarik tunai', 'Gaji', 'Usaha', 'Bonus', 'Hadiah', 'Lainnya']
        : ['Gaji', 'Usaha', 'Bonus', 'Hadiah', 'Setor tunai', 'Lainnya'];
    }
    return account === 'cash'
      ? ['Belanja bulanan', 'Tagihan', 'Transportasi', 'Perawatan', 'Kesehatan', 'Kebutuhan rumah', 'Setor tunai', 'Lainnya']
      : ['Belanja bulanan', 'Tagihan', 'Transportasi', 'Perawatan', 'Kesehatan', 'Kebutuhan rumah', 'Tarik tunai', 'Lainnya'];
  }

  function syncWalletCategoryOptions() {
    const list = document.getElementById('tx-category-options');
    const kindSelect = document.getElementById('tx-kind');
    const accountSelect = document.getElementById('tx-account');
    const categoryInput = document.getElementById('tx-category');
    if (!list || !kindSelect || !accountSelect || !categoryInput) return;
    const categories = walletBaseCategories(accountSelect.value, kindSelect.value);
    const current = String(categoryInput.value || '');
    const names = current && !categories.includes(current) ? [current, ...categories] : categories;
    list.innerHTML = names.map((name) => `<option value="${escapeHtml(name)}"></option>`).join('');
  }

  // Petunjuk langsung di form: nominal yang dipindahkan, akun yang berubah.
  function syncWalletTransferHint() {
    if (!modalRoot || typeof modalRoot.querySelector !== 'function') return;
    const hint = modalRoot.querySelector('[data-wallet-hint]');
    const form = modalRoot.querySelector('[data-form="transaction"]');
    const kindSelect = document.getElementById('tx-kind');
    const accountSelect = document.getElementById('tx-account');
    const categoryInput = document.getElementById('tx-category');
    const amountInput = document.getElementById('tx-amount');
    if (!hint || !kindSelect || !accountSelect || !categoryInput || !amountInput) return;
    const account = accountSelect.value === 'cash' ? 'cash' : 'bank';
    const role = walletTransferRole(account, kindSelect.value, categoryInput.value);
    const amount = groupedAmountNumber(amountInput.value) || 0;
    const amountText = amount > 0 ? money(amount) : 'nominalnya';
    const dateInput = document.getElementById('tx-date');
    let text = '';
    if (role && walletBeforeStart(dateInput?.value)) {
      text = `Tanggal ini sebelum ${walletStartLabel()}: Mutasi Cash baru dimulai bulan itu, jadi transaksi ini tidak dibuatkan pasangan dan tidak masuk ke Mutasi Cash.`;
    } else if (role?.side === 'source' && account === 'bank') {
      text = `Tarik tunai: saldo Mutasi Bank berkurang ${amountText} dan Mutasi Cash bertambah ${amountText}. Ini pemindahan internal, bukan pengeluaran.`;
    } else if (role?.side === 'source' && account === 'cash') {
      text = `Setor tunai: saldo Mutasi Cash berkurang ${amountText} dan Mutasi Bank bertambah ${amountText}. Ini pemindahan internal, bukan pengeluaran.`;
    } else if (role?.side === 'mirror' && form?.dataset.transferPair === '1') {
      text = `Baris pasangan ${role.otherCategory === 'Tarik tunai' ? 'tarik tunai' : 'setor tunai'}: mengubah nominal, tanggal, atau namanya di sini ikut mengubah Mutasi ${walletLabel(role.otherAccount)}. Mengganti kategori menjadi bukan tarik/setor tunai akan melepas pasangannya.`;
    } else if (role?.side === 'mirror' && account === 'cash') {
      text = 'Untuk menarik tunai dari bank, catat sebagai pengeluaran kategori Tarik tunai di Mutasi Bank agar saldo bank ikut berkurang otomatis.';
    } else if (role?.side === 'mirror' && account === 'bank') {
      text = 'Untuk menyetor tunai dari cash, catat sebagai pengeluaran kategori Setor tunai di Mutasi Cash agar saldo cash ikut berkurang otomatis.';
    }
    hint.textContent = text;
    hint.hidden = !text;
  }

  function openTransactionModal(kind = 'expense', record = null, accountPreset = null) {
    const editing = !!record;
    const selected = editing ? (record.kind === 'income' ? 'income' : 'expense') : (kind === 'income' ? 'income' : 'expense');
    const selectedAccount = editing
      ? walletAccountOf(record)
      : (accountPreset === 'cash' || accountPreset === 'bank' ? accountPreset : (state.page === 'cash' ? 'cash' : 'bank'));
    const baseCategories = walletBaseCategories(selectedAccount, selected);
    // Kategori dari file impor bisa di luar daftar; tetap ditampilkan agar tidak hilang saat diedit.
    const currentCategory = editing ? String(record.category || '') : '';
    const categories = currentCategory && !baseCategories.includes(currentCategory) ? [...baseCategories, currentCategory] : baseCategories;
    const categoryOptions = categories.map((name) => `<option value="${escapeHtml(name)}"${name === currentCategory ? ' selected' : ''}>${escapeHtml(name)}</option>`).join('');
    const isTransferPair = editing && walletIsTransfer(record);
    openModal(
      editing ? (selected === 'income' ? 'Ubah uang masuk' : 'Ubah uang keluar') : (selected === 'income' ? 'Catat uang masuk' : 'Catat uang keluar'),
      editing
        ? (isTransferPair
          ? 'Baris ini berpasangan dengan mutasi di akun lain. Perubahan nominal/tanggal ikut diterapkan ke pasangannya.'
          : 'Perbaiki nominal, tanggal, atau catatannya tanpa perlu menghapus lalu mencatat ulang.')
        : 'Biar arus kas rumah tetap kebaca dan nggak mengandalkan ingatan.',
      `
      <form class="modal-body" data-form="transaction"${editing ? ' data-mode="edit"' : ''}${isTransferPair ? ' data-transfer-pair="1"' : ''}><div class="form-grid">
        ${editing ? `<input type="hidden" name="id" value="${Number(record.id)}">` : ''}
        <div class="field"><label for="tx-kind">Jenis transaksi</label><select class="select" id="tx-kind" name="kind" data-transaction-kind><option value="expense"${selected === 'expense' ? ' selected' : ''}>Uang keluar</option><option value="income"${selected === 'income' ? ' selected' : ''}>Uang masuk</option></select></div>
        <div class="field"><label for="tx-account">Akun / mutasi</label><select class="select" id="tx-account" name="account" data-transaction-account><option value="bank"${selectedAccount === 'bank' ? ' selected' : ''}>Mutasi Bank</option><option value="cash"${selectedAccount === 'cash' ? ' selected' : ''}>Mutasi Cash</option></select></div>
        <div class="field full-span"><label for="tx-title">Nama transaksi</label><input class="input" id="tx-title" name="title" type="text" maxlength="100" value="${escapeHtml(editing ? record.title : '')}" placeholder="Contoh: Belanja mingguan" required></div>
        <div class="field"><label for="tx-amount">Nominal</label><input class="input" id="tx-amount" name="amount" type="text" inputmode="numeric" autocomplete="off" value="${editing ? groupAmountValue(record.amount) : ''}" placeholder="150,000" required></div>
        <div class="field"><label for="tx-category">Kategori</label><input class="input" id="tx-category" name="category" list="tx-category-options" value="${escapeHtml(currentCategory || baseCategories[0])}" maxlength="40" required autocomplete="off"><datalist id="tx-category-options">${categoryOptions}</datalist><p class="form-note">Pilih kategori atau ketik kategori baru. Tersimpan ke lookup setelah transaksi disimpan.</p></div>
        <p class="form-note full-span wallet-transfer-hint" data-wallet-hint hidden></p>
        <div class="field full-span"><label for="tx-date">Tanggal</label><input class="input" id="tx-date" name="date" type="date" value="${escapeHtml(editing ? String(record.transaction_date || '').slice(0, 10) : localDateValue())}" required></div>
        <div class="field full-span"><label for="tx-note">Catatan <span class="text-muted" style="font-weight:400">(opsional)</span></label><textarea class="textarea" id="tx-note" name="note" maxlength="500" placeholder="Tambahkan detail kalau perlu…">${escapeHtml(editing ? record.note || '' : '')}</textarea></div>
        ${receiptFieldMarkup('tx-receipt', editing ? record.attachment : null)}
      </div><p class="error-text" data-form-error hidden></p><div class="modal-footer"><button class="btn btn-secondary" type="button" data-action="close-modal">Batal</button><button class="btn" type="submit">${icon('check')} ${editing ? 'Simpan perubahan' : 'Simpan transaksi'}</button></div></form>`);
    loadCategoryLookup('tx-category-options', selected);
    syncWalletTransferHint();
  }

  function openReminderModal(record = null) {
    const editing = !!record;
    const later = new Date(Date.now() + 60 * 60 * 1000);
    later.setMinutes(Math.ceil(later.getMinutes() / 5) * 5, 0, 0);
    const source = String(record?.reminder_at || '').replace('T', ' ');
    // Jam bersifat opsional: pengingat lama tanpa jam (has_time = 0) dibuka dengan kolom jam kosong.
    const storedTime = editing ? (Number(record.has_time ?? 1) === 0 ? '' : source.slice(11, 16)) : localDateTimeValue(later).slice(11);
    const dateValue = editing ? source.slice(0, 10) : localDateValue(later);
    const baseCategories = ['Perawatan', 'Tagihan', 'Kesehatan', 'Belanja', 'Rumah', 'Lainnya'];
    const currentCategory = editing ? String(record.category || 'Lainnya') : 'Perawatan';
    const categoryOptions = (baseCategories.includes(currentCategory) ? baseCategories : [...baseCategories, currentCategory])
      .map((name) => `<option value="${escapeHtml(name)}"${name === currentCategory ? ' selected' : ''}>${escapeHtml(name)}</option>`).join('');
    openModal(
      editing ? 'Ubah pengingat' : 'Buat pengingat',
      editing ? 'Geser tanggal/jamnya atau perbaiki isinya; jadwal WhatsApp mengikuti waktu yang baru.' : 'Tulis agenda rumah, pilih tanggalnya, lalu tambahkan jam kalau memang perlu.',
      `
      <form class="modal-body" data-form="reminder"${editing ? ' data-mode="edit"' : ''}><div class="form-grid">
        ${editing ? `<input type="hidden" name="id" value="${Number(record.id)}">` : ''}
        <div class="field full-span"><label for="reminder-title">Apa yang perlu diingat?</label><input class="input" id="reminder-title" name="title" type="text" maxlength="120" value="${escapeHtml(editing ? record.title : '')}" placeholder="Contoh: Ganti oli motor" required></div>
        <div class="field"><label for="reminder-date">Tanggal</label><input class="input" id="reminder-date" name="reminder_date" type="date" value="${escapeHtml(dateValue)}" required></div>
        <div class="field"><label for="reminder-time">Jam <span class="text-muted" style="font-weight:400">(opsional)</span></label>
          <div class="time-input-row"><input class="input" id="reminder-time" name="reminder_time" type="time" value="${escapeHtml(storedTime)}" data-reminder-time aria-describedby="reminder-time-note"><button class="btn btn-secondary btn-small" type="button" data-action="clear-reminder-time"${storedTime ? '' : ' hidden'}>Tanpa jam</button></div>
          <p class="form-note" id="reminder-time-note" data-reminder-time-note></p>
        </div>
        <div class="field full-span"><label for="reminder-category">Kategori</label><input class="input" id="reminder-edit-category" name="category" list="reminder-category-options" value="${escapeHtml(currentCategory)}" maxlength="40" required autocomplete="off"><datalist id="reminder-category-options">${categoryOptions}</datalist><p class="form-note">Pilih kategori atau ketik kategori baru. Tersimpan ke lookup setelah pengingat disimpan.</p></div>
        <div class="field full-span"><label for="reminder-note">Catatan tambahan <span class="text-muted" style="font-weight:400">(opsional)</span></label><textarea class="textarea" id="reminder-note" name="note" maxlength="500" placeholder="Contoh: Bengkel langganan dekat rumah">${escapeHtml(editing ? record.note || '' : '')}</textarea></div>
        ${receiptFieldMarkup('reminder-receipt', editing ? record.attachment : null)}
      </div><p class="form-note">Pengingat akan terlihat oleh semua anggota rumah. Jika notifikasi WhatsApp terhubung, kabarnya juga dikirim ke WhatsApp.</p><p class="error-text" data-form-error hidden></p><div class="modal-footer"><button class="btn btn-secondary" type="button" data-action="close-modal">Batal</button><button class="btn" type="submit">${icon('bell')} ${editing ? 'Simpan perubahan' : 'Simpan pengingat'}</button></div></form>`);
    syncReminderTimeHint();
    loadCategoryLookup('reminder-category-options', 'reminder');
  }

  // Menjelaskan apa arti kolom jam yang kosong, supaya tidak ada yang bingung.
  function syncReminderTimeHint() {
    const input = modalRoot.querySelector('[data-reminder-time]');
    if (!input) return;
    const time = input.value;
    const note = modalRoot.querySelector('[data-reminder-time-note]');
    if (note) {
      note.textContent = time
        ? `Kabar pengingat dikirim sekitar jam ${time} WIB pada tanggal itu.`
        : `Tanpa jam: dianggap pengingat sepanjang hari, kabarnya dikirim sekitar ${DEFAULT_REMINDER_TIME} WIB.`;
    }
    const clearButton = modalRoot.querySelector('[data-action="clear-reminder-time"]');
    if (clearButton) clearButton.hidden = !time;
  }

  function openUserModal() {
    openModal('Tambah anggota rumah', 'Buat akun untuk orang rumah yang ikut mencatat bersama.', `
      <form class="modal-body" data-form="user-create"><div class="form-grid">
        <div class="field"><label for="new-user-name">Nama tampilan</label><input class="input" id="new-user-name" name="name" maxlength="80" placeholder="Contoh: Budi" required></div>
        <div class="field"><label for="new-user-username">Username</label><input class="input" id="new-user-username" name="username" maxlength="32" pattern="[A-Za-z0-9._-]{3,32}" autocapitalize="none" placeholder="budi.rumah" required></div>
        <div class="field full-span"><label for="new-user-password">Kata sandi awal</label><input class="input" id="new-user-password" name="password" type="password" minlength="12" autocomplete="new-password" placeholder="Minimal 12 karakter (maksimal 72 byte)" required></div>
        <div class="field full-span"><label for="new-user-phone">Nomor HP / WhatsApp <span class="text-muted" style="font-weight:400">(opsional, untuk notifikasi)</span></label><input class="input" id="new-user-phone" name="phone" type="tel" placeholder="08123456789"></div>
      </div><p class="form-note">Akun baru langsung bisa melihat dan menambahkan catatan bersama. Isi nomor HP agar bisa dipilih sebagai penerima notifikasi di Pengaturan. Berikan kata sandi awal secara pribadi.</p><p class="error-text" data-form-error hidden></p><div class="modal-footer"><button class="btn btn-secondary" type="button" data-action="close-modal">Batal</button><button class="btn" type="submit">${icon('plus')} Buat akun</button></div></form>`);
  }
  function openEditPhoneModal(id, name, phone) {
    openModal('Atur nomor HP', `Nomor WhatsApp untuk `+escapeHtml(name)+` — akan dipakai sebagai penerima notifikasi.`, `
      <form class="modal-body" data-form="user-phone-save"><input type="hidden" name="id" value="`+Number(id)+`"><div class="field"><label for="edit-phone">Nomor HP / WhatsApp</label><input class="input" id="edit-phone" name="phone" type="tel" value="`+escapeHtml(phone || '')+`" placeholder="08123456789"><p class="form-note">Kosongkan untuk menghapus nomor HP. Format: 0812…, 62812…, atau ID grup …@g.us</p></div><p class="error-text" data-form-error hidden></p><div class="modal-footer"><button class="btn btn-secondary" type="button" data-action="close-modal">Batal</button><button class="btn" type="submit">Simpan nomor</button></div></form>`);
  }

  function openResetPasswordModal(id, name) {
    openModal('Atur ulang kata sandi', `Buat kata sandi sementara baru untuk ${name}.`, `
      <form class="modal-body" data-form="reset-member-password"><input type="hidden" name="id" value="${Number(id)}"><div class="field"><label for="reset-password">Kata sandi baru</label><input class="input" id="reset-password" name="password" type="password" minlength="12" autocomplete="new-password" placeholder="Minimal 12 karakter (maksimal 72 byte)" required></div><p class="form-note">Beritahu kata sandi baru langsung kepada anggota tersebut.</p><p class="error-text" data-form-error hidden></p><div class="modal-footer"><button class="btn btn-secondary" type="button" data-action="close-modal">Batal</button><button class="btn" type="submit">Simpan kata sandi</button></div></form>`);
  }

  function navigate(page) {
    if (page === 'members' && state.user?.role !== 'admin') {
      showToast('Menu anggota hanya tersedia untuk admin.', 'error');
      return;
    }
    if (!['dashboard', 'finance', 'cash', 'budget', 'report', 'reminders', 'members', 'settings'].includes(page)) return;
    state.page = page;
    render();
  }

  async function deleteTransaction(id) {
    const record = findEntityRecord('transaction', id);
    const pairNote = record && walletIsTransfer(record)
      ? ' Catatan ini berpasangan dengan mutasi di akun lain (tarik/setor tunai); keduanya akan dihapus agar saldo Bank dan Cash tetap seimbang.'
      : '';
    if (!window.confirm('Hapus catatan transaksi ini? Tindakan ini tidak bisa dibatalkan.' + pairNote)) return;
    try {
      const result = await api('transaction/delete', { id: Number(id) });
      showToast(result.message);
      state.dashboard = null;
      state.finance = null;
      state.cash = null;
      state.report = null;
      state.reportKey = '';
      await refreshPage(true);
    } catch (error) { showToast(error.message, 'error'); }
  }

  async function deleteReminder(id) {
    if (!window.confirm('Hapus pengingat ini?')) return;
    try {
      const result = await api('reminder/delete', { id: Number(id) });
      showToast(result.message);
      state.dashboard = null;
      state.reminders = null;
      await refreshPage(true);
    } catch (error) { showToast(error.message, 'error'); }
  }

  async function toggleReminder(id, status) {
    try {
      const result = await api('reminder/toggle', { id: Number(id), ...(status ? {status} : {}) });
      showToast(result.message);
      state.dashboard = null;
      state.reminders = null;
      await refreshPage(true);
    } catch (error) { showToast(error.message, 'error'); }
  }

  // Meneruskan satu pengingat ke WhatsApp sekarang: untuk menguji notifikasi
  // atau menyampaikan pengingat yang cron-nya belum sempat jalan.
  async function sendReminderNow(button) {
    await withBusyButton(button, async () => {
      const result = await api('reminder/send', { id: Number(button.dataset.id) });
      showToast(result.message);
    });
  }

  async function doLogout() {
    try {
      const result = await api('logout', {});
      state.csrf = result.csrf;
    } catch {
      window.location.reload();
      return;
    }
    state.user = null;
    state.dashboard = null;
    state.dashboardMonth = currentMonth();
    state.finance = null;
    state.cash = null;
    state.cashFilter = 'all';
    state.walletStartMonth = null;
    state.budget = null;
    state.budgetMonth = currentMonth();
    state.budgetDraft = null;
    state.report = null;
    state.reportKey = '';
    state.reminders = null;
    state.members = null;
    state.settings = null;
    state.pending2fa = null;
    state.totpSetup = null;
    state.totpBackupCodes = null;
    render();
  }

  document.addEventListener('click', async (event) => {
    const pageButton = event.target.closest('[data-page]');
    if (pageButton) {
      event.preventDefault();
      if (pageButton.dataset.syncMonth && state.dashboardMonth && state.financeMonth !== state.dashboardMonth) {
        state.financeMonth = state.dashboardMonth;
        state.finance = null;
        state.cash = null;
      }
      navigate(pageButton.dataset.page);
      return;
    }
    const actionButton = event.target.closest('[data-action]');
    if (!actionButton) {
      if (event.target.matches('[data-modal-backdrop]')) closeModal();
      return;
    }
    const action = actionButton.dataset.action;
    if (action === 'open-import') openImportModal(actionButton.dataset.importType, actionButton.dataset.account || (state.page === 'cash' ? 'cash' : 'bank'));
    else if (action === 'download-import-template') downloadImportTemplate(actionButton.dataset.importType);
    else if (action === 'copy-import-sample') await copyImportSample();
    else if (action === 'read-import-clipboard') await pasteFromClipboard();
    else if (action === 'clear-import-paste') clearImportPaste();
    else if (action === 'read-import-paste') await handleImportPaste();
    else if (action === 'remove-import-row') removeImportRow(Number(actionButton.dataset.index));
    else if (action === 'autofill-import-titles') autofillImportTitles();
    else if (action === 'drop-invalid-import') dropInvalidImportRows();
    else if (action === 'confirm-import') await confirmImport(actionButton);
    else if (action === 'download-report') downloadReportCsv();
    else if (action === 'report-pick-category') {
      const category = actionButton.dataset.category || '';
      state.reportCategory = state.reportCategory === category ? '' : category;
      state.report = null;
      state.reportKey = '';
      refreshPage(true);
    }
    else if (action === 'budget-add') addBudgetItem();
    else if (action === 'budget-add-unplanned') addBudgetItem(actionButton.dataset.category, budgetActual(actionButton.dataset.category));
    else if (action === 'budget-remove') {
      state.budgetDraft.items.splice(Number(actionButton.dataset.index), 1);
      state.budgetDraft.dirty = true;
      renderPageContent();
      document.querySelector('[data-action="budget-add"]')?.focus();
    }
    else if (action === 'budget-fill') fillBudget(actionButton.dataset.source);
    else if (action === 'budget-advice') await requestBudgetAdvice(actionButton);
    else if (action === 'budget-apply') applyBudgetAdvice();
    else if (action === 'gemini-delete') {
      if (window.confirm('Hapus API key Gemini dari aplikasi? Untuk mencabutnya sepenuhnya, hapus juga di Google AI Studio.')) await withBusyButton(actionButton, async () => {
        const result = await api('gemini/delete', {});
        showToast(result.message);
        state.settings = null;
        await refreshPage(true);
      });
    }
    else if (action === 'close-modal') closeModal();
    else if (action === 'clear-receipt') clearReceipt(actionButton);
    else if (action === 'open-proof') openProofModal(actionButton.dataset.entity || 'transaction', Number(actionButton.dataset.id));
    else if (action === 'save-proof') await uploadReceipt(actionButton.dataset.entity || 'transaction', Number(actionButton.dataset.id), actionButton);
    else if (action === 'delete-proof') await deleteProof(actionButton.dataset.id);
    else if (action === 'open-transaction') openTransactionModal(actionButton.dataset.kind || 'expense', null, actionButton.dataset.account || null);
    else if (action === 'open-reminder') openReminderModal();
    else if (action === 'google-connect' || action === 'google-disconnect') {
      if (action === 'google-disconnect' && !window.confirm('Putuskan koneksi? Agenda yang sudah dibuat di Google tidak dihapus.')) return;
      await withBusyButton(actionButton, async () => {
        const result = await api(action === 'google-connect' ? 'google/connect' : 'google/disconnect', {});
        if (result.url) window.location.assign(result.url);
        else { showToast(result.message); state.settings = null; await refreshPage(true); }
      }, 'Memproses…');
    }
    else if (action === 'google-send') {
      await withBusyButton(actionButton, async () => {
        const result = await api('google/send', { id: Number(actionButton.dataset.id) });
        showToast(result.message);
      }, 'Mengirim…');
    }
    else if (action === 'calendar-reminder') {
      const record = findEntityRecord('reminder', actionButton.dataset.id);
      if (!record) { showToast('Data pengingat belum termuat. Muat ulang halaman.', 'error'); return; }
      if (record.status !== 'pending') { showToast('Aktifkan kembali pengingat sebelum menambahkan ke Google Kalender.', 'error'); return; }
      try {
        window.open(ReminderCalendar.googleUrl(record, appTimeZone), '_blank', 'noopener,noreferrer');
        showToast('Di Google Kalender, atur notifikasi lalu tekan Simpan. Jika tab tidak terbuka, izinkan pop-up situs ini.');
      } catch (error) { showToast(error.message || 'Google Kalender gagal dibuka.', 'error'); }
    }
    else if (action === 'edit-transaction') {
      const record = findEntityRecord('transaction', actionButton.dataset.id);
      if (!record) { showToast('Data transaksi belum termuat. Muat ulang halaman lalu coba lagi.', 'error'); return; }
      openTransactionModal(record.kind, record);
    }
    else if (action === 'edit-reminder') {
      const record = findEntityRecord('reminder', actionButton.dataset.id);
      if (!record) { showToast('Data pengingat belum termuat. Muat ulang halaman lalu coba lagi.', 'error'); return; }
      openReminderModal(record);
    }
    else if (action === 'send-reminder') await sendReminderNow(actionButton);
    else if (action === 'clear-reminder-time') {
      const timeInput = modalRoot.querySelector('[data-reminder-time]');
      if (timeInput) { timeInput.value = ''; syncReminderTimeHint(); }
    }
    else if (action === 'reminder-test') await withBusyButton(actionButton, async () => {
      const result = await api('reminder/test', {});
      showToast(result.message);
    }, 'Mengirim…');
    else if (action === 'open-user') openUserModal();
    else if (action === 'logout') doLogout();
    else if (action === 'retry') refreshPage(true);
    else if (action === 'delete-transaction') deleteTransaction(actionButton.dataset.id);
    else if (action === 'delete-reminder') deleteReminder(actionButton.dataset.id);
    else if (action === 'cancel-reminder') {
      if (window.confirm('Batalkan pengingat ini? Data tetap tersimpan. Agenda di Google Kalender tidak otomatis dihapus.')) toggleReminder(actionButton.dataset.id, 'cancel');
    }
    else if (action === 'toggle-reminder') toggleReminder(actionButton.dataset.id);
    else if (action === 'reset-member-password') openResetPasswordModal(actionButton.dataset.id, actionButton.dataset.name || 'anggota');
    else if (action === 'whatsapp-test') {
      actionButton.disabled = true;
      try { const result = await api('whatsapp/test', {}); showToast(result.message); }
      catch (error) { showToast(error.message, 'error'); }
      finally { actionButton.disabled = false; }
    } else if (action === 'whatsapp-device') {
      const token = document.getElementById('wa-token')?.value.trim() || '';
      if (!token && !state.settings?.whatsapp?.connected) {
        showToast('Masukkan token perangkat Fonnte dahulu, lalu pilih Cek perangkat.', 'error');
        return;
      }
      actionButton.disabled = true;
      const label = actionButton.textContent;
      actionButton.textContent = 'Memeriksa…';
      try {
        const result = await api('whatsapp/device', { token });
        showToast(result.message, result.connected ? 'success' : 'error');
      } catch (error) { showToast(error.message, 'error'); }
      finally { actionButton.disabled = false; actionButton.textContent = label; }
    } else if (action === 'wa-webhook-copy') {
      const input = document.getElementById('wa-webhook-url');
      const url = input?.value || state.settings?.whatsapp_bot?.webhook_url || '';
      if (!url) { showToast('Alamat webhook belum tersedia.', 'error'); return; }
      try {
        await navigator.clipboard.writeText(url);
        showToast('Alamat webhook disalin. Tempel di dashboard Fonnte pada kolom Webhook.');
      } catch {
        input?.select();
        showToast('Salin manual: tekan Ctrl+C pada kolom alamat webhook.', 'error');
      }
    } else if (action === 'wa-webhook-reset') {
      if (!window.confirm('Ganti kunci webhook? Alamat lama tidak berlaku lagi dan harus diperbarui di dashboard Fonnte.')) return;
      try {
        const result = await api('whatsapp/webhook/reset', {});
        showToast(result.message);
        state.settings = null;
        await refreshPage(true);
      } catch (error) { showToast(error.message, 'error'); }
    } else if (action === 'wa-contact-toggle') {
      try {
        const result = await api('whatsapp/contact/toggle', { id: Number(actionButton.dataset.id) });
        showToast(result.message);
        state.settings = null;
        await refreshPage(true);
      } catch (error) { showToast(error.message, 'error'); }
    } else if (action === 'wa-contact-delete') {
      if (!window.confirm('Hapus nomor ini dari daftar bot? Nomor tersebut tidak bisa lagi bertanya lewat WhatsApp.')) return;
      try {
        const result = await api('whatsapp/contact/delete', { id: Number(actionButton.dataset.id) });
        showToast(result.message);
        state.settings = null;
        await refreshPage(true);
      } catch (error) { showToast(error.message, 'error'); }
    } else if (action === 'whatsapp-disconnect') {
      if (!window.confirm('Lepas koneksi WhatsApp (Fonnte)? Pengingat tetap tersimpan di website.')) return;
      try {
        const result = await api('whatsapp/disconnect', {});
        showToast(result.message);
        state.settings = null;
        await refreshPage(true);
      } catch (error) { showToast(error.message, 'error'); }
    } else if (action === 'notify-test') {
      actionButton.disabled = true;
      const prev = actionButton.textContent;
      actionButton.textContent = 'Mengirim…';
      try {
        const result = await api('whatsapp/notify/test', {});
        showToast(result.message + (result.sent ? ` (`+result.sent+` terkirim)` : ''));
      } catch (error) { showToast(error.message, 'error'); }
      finally { actionButton.disabled = false; actionButton.textContent = prev; }
    } else if (action === 'edit-member-phone') {
      openEditPhoneModal(actionButton.dataset.id, actionButton.dataset.name || 'anggota', actionButton.dataset.phone || '');
    } else if (action === 'reset-member-2fa') {
      const mName = actionButton.dataset.name || 'anggota';
      if (!window.confirm(`Reset Verifikasi 2 Langkah (2FA) milik ${mName}? Anggota dapat masuk kembali hanya dengan kata sandi.`)) return;
      try {
        const result = await api('users/reset-2fa', { id: Number(actionButton.dataset.id) });
        showToast(result.message);
        state.members = null;
        await refreshPage(true);
      } catch (error) { showToast(error.message, 'error'); }
    } else if (action === 'cancel-2fa') {
      try {
        const result = await api('login/2fa/cancel', {});
        if (result.csrf) state.csrf = result.csrf;
      } catch { /* ignore */ }
      state.pending2fa = null;
      renderLogin();
    } else if (action === 'totp-cancel-setup') {
      state.totpSetup = null;
      renderPageContent();
    } else if (action === 'totp-copy-secret') {
      const secretText = state.totpSetup?.secret || '';
      if (secretText && navigator.clipboard) {
        await navigator.clipboard.writeText(secretText);
        showToast('Kunci setup 2FA disalin ke papan klip.');
      }
    } else if (action === 'totp-copy-backups') {
      const list = Array.isArray(state.totpBackupCodes) ? state.totpBackupCodes.join('\n') : '';
      if (list && navigator.clipboard) {
        await navigator.clipboard.writeText(list);
        showToast('8 kode pemulihan darurat berhasil disalin.');
      }
    } else if (action === 'totp-dismiss-backups') {
      state.totpBackupCodes = null;
      renderPageContent();
    }
  });

  // Tempelan & sel pratinjau: perbarui hitungan baris dan validasi tanpa render ulang.
  document.addEventListener('input', (event) => {
    if (event.target.matches('#tx-amount, #target-amount, .import-cell-amount, [data-budget-field="amount"], [data-budget-field="income"]')) {
      applyAmountGrouping(event.target);
    }
    if (event.target.matches('[data-import-paste]')) {
      updateImportPasteMeta();
      return;
    }
    if (event.target.matches('[data-budget-field]')) { applyBudgetInput(event.target); return; }
    if (event.target.matches('[data-preview-field]')) applyPreviewEdit(event.target);
    if (event.target.matches('#tx-category, #tx-amount, #tx-date')) syncWalletTransferHint();
  });

  document.addEventListener('keydown', (event) => {
    if (!event.target.matches('[data-import-paste]') || !(event.ctrlKey || event.metaKey) || event.key !== 'Enter') return;
    event.preventDefault();
    handleImportPaste();
  });

  document.addEventListener('change', async (event) => {
    if (event.target.matches('[data-budget-field]')) {
      // Input yang tidak valid dibiarkan apa adanya supaya bisa diperbaiki pengguna.
      if (event.target.dataset.budgetField === 'income' && Number.isFinite(state.budgetDraft?.income)) event.target.value = rupiahInput(state.budgetDraft.income);
      if (state.budgetDraft) syncBudgetNumbers();
      return;
    }
    if (event.target.matches('[data-preview-field]')) {
      applyPreviewEdit(event.target);
      return;
    }
    if (event.target.matches('[data-import-file]')) {
      await handleImportFile(event.target.files?.[0]);
      return;
    }
    if (event.target.matches('[data-receipt-input]')) {
      await handleReceiptFile(event.target);
      return;
    }
    if (event.target.matches('[data-proof-input]')) {
      await handleProofFile(event.target);
      return;
    }
    if (event.target.matches('[data-reminder-time]')) {
      syncReminderTimeHint();
      return;
    }
    if (event.target.matches('#tx-category, #tx-date')) {
      syncWalletTransferHint();
      return;
    }
    if (!event.target.matches('[data-transaction-kind], [data-transaction-account]')) return;
    const category = document.getElementById('tx-category');
    if (!category) return;
    syncWalletCategoryOptions();
    syncWalletTransferHint();
    const kindSelect = document.getElementById('tx-kind');
    loadCategoryLookup('tx-category-options', kindSelect?.value || event.target.value);
  });

  document.addEventListener('submit', async (event) => {
    const form = event.target.closest('[data-form]');
    if (!form) return;
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    const kind = form.dataset.form;
    showFormError(form, '');
    setFormBusy(form, true);
    try {
      if (kind === 'login') {
        const result = await api('login', data);
        if (result.requires_2fa) {
          state.csrf = result.csrf;
          state.pending2fa = { username: result.username || data.username };
          showToast(result.message || 'Masukkan kode 6 digit Authenticator.');
          renderLogin();
          return;
        }
        state.user = result.user;
        state.csrf = result.csrf;
        state.pending2fa = null;
        state.page = 'dashboard';
        showToast(`Halo, ${result.user.name}! Selamat datang.`);
        await render();
      } else if (kind === 'login-2fa') {
        const result = await api('login/2fa', { code: data.code });
        state.user = result.user;
        state.csrf = result.csrf;
        state.pending2fa = null;
        state.page = 'dashboard';
        showToast(result.used_backup_code
          ? `Selamat datang, ${result.user.name}! Kode pemulihan terpakai (sisa ${result.backup_remaining}).`
          : `Halo, ${result.user.name}! Verifikasi 2 langkah berhasil.`);
        await render();
      } else if (kind === 'transaction') {
        const recordId = form.dataset.mode === 'edit' ? Number(data.id || 0) : 0;
        const receipt = receiptPayload();
        const result = recordId
          ? await api('transaction/update', { id: recordId, kind: data.kind, account: data.account || 'bank', title: data.title, category: data.category, amount: groupedAmountNumber(data.amount) || 0, date: data.date, note: data.note || '' })
          : await api('transaction/create', { ...data, account: data.account || 'bank', amount: groupedAmountNumber(data.amount) || 0, receipt });
        const receiptNote = recordId ? await replaceReceipt('transaction', recordId, receipt) : '';
        closeModal();
        showToast(result.message + receiptNote);
        state.dashboard = null;
        state.finance = null;
        state.cash = null;
        state.report = null;
        state.reportKey = '';
        const txMonth = result.month || String(data.date || '').slice(0, 7);
        // Transaksi yang dicatat/dipindah ke bulan lain langsung ditampilkan tanpa perlu mencari manual.
        if (recordId && result.month && state.financeMonth !== result.month) state.financeMonth = result.month;
        if (/^\d{4}-(0[1-9]|1[0-2])$/.test(txMonth) && state.page === 'dashboard' && state.dashboardMonth !== txMonth) {
          state.dashboardMonth = txMonth;
        }
        await refreshPage(true);
      } else if (kind === 'reminder') {
        const recordId = form.dataset.mode === 'edit' ? Number(data.id || 0) : 0;
        const receipt = receiptPayload();
        const payload = {
          title: data.title,
          category: data.category,
          reminder_date: data.reminder_date,
          reminder_time: data.reminder_time || '',
          note: data.note || '',
        };
        const result = recordId
          ? await api('reminder/update', { id: recordId, ...payload })
          : await api('reminder/create', { ...payload, receipt });
        const receiptNote = recordId ? await replaceReceipt('reminder', recordId, receipt) : '';
        closeModal();
        showToast(recordId
          ? result.message + receiptNote
          : `${result.message}${result.whatsapp_sent ? ' Kabarnya juga dikirim ke WhatsApp.' : ' WhatsApp belum terhubung atau pesan belum terkirim.'}${receiptNote}`);
        state.dashboard = null;
        state.reminders = null;
        await refreshPage(true);
      } else if (kind === 'target') {
        const result = await api('target/save', { month: data.month, amount: groupedAmountNumber(data.amount) || 0 });
        showToast(result.message);
        state.dashboard = null;
        state.finance = null;
        state.cash = null;
        await refreshPage(true);
      } else if (kind === 'budget') {
        const result = await saveBudget();
        showToast(result.message, result.over_income ? 'error' : 'success');
        await refreshPage();
      } else if (kind === 'gemini-save') {
        const result = await api('gemini/save', { api_key: data.api_key || '', model: data.model || '' });
        showToast(result.message);
        state.settings = null;
        await refreshPage(true);
      } else if (kind === 'user-create') {
        const result = await api('users/create', data);
        closeModal();
        showToast(result.message);
        state.members = null;
        await refreshPage(true);
      } else if (kind === 'reset-member-password') {
        const result = await api('users/reset-password', { id: Number(data.id), password: data.password });
        closeModal();
        showToast(result.message);
        state.members = null;
        await refreshPage(true);
      } else if (kind === 'password-change') {
        if (data.new_password !== data.confirm_password) throw new Error('Ulangan kata sandi baru belum cocok.');
        const result = await api('password/change', { current_password: data.current_password, new_password: data.new_password });
        form.reset();
        showToast(result.message);
      } else if (kind === '2fa-setup') {
        const result = await api('2fa/setup', { current_password: data.current_password });
        state.totpSetup = result;
        state.totpBackupCodes = null;
        showToast(result.message);
        renderPageContent();
        const enableCode = document.getElementById('tfa-enable-code');
        if (enableCode) enableCode.focus();
      } else if (kind === '2fa-enable') {
        const result = await api('2fa/enable', { code: data.code });
        state.totpSetup = null;
        state.totpBackupCodes = result.backup_codes || [];
        if (state.user) state.user.totp_enabled = true;
        state.settings = null;
        showToast(result.message);
        await refreshPage(true);
      } else if (kind === '2fa-disable') {
        const result = await api('2fa/disable', { current_password: data.current_password, code: data.code });
        state.totpSetup = null;
        state.totpBackupCodes = null;
        if (state.user) state.user.totp_enabled = false;
        state.settings = null;
        showToast(result.message);
        await refreshPage(true);
      } else if (kind === 'google-save') {
        const result = await api('google/save', { ...data, enabled: data.enabled === '1', minutes: Number(data.minutes) });
        showToast(result.message);
        state.settings = null;
        await refreshPage(true);
      } else if (kind === 'whatsapp-save') {
        const result = await api('whatsapp/save', { token: data.token, target: data.target });
        showToast(result.message, result.whatsapp_sent ? 'success' : 'error');
        state.settings = null;
        await refreshPage(true);
      } else if (kind === 'wa-contact-save') {
        const result = await api('whatsapp/contact/save', { phone: data.phone, name: data.name || '', access: data.access || 'member' });
        showToast(result.message);
        form.reset();
        state.settings = null;
        await refreshPage(true);
      } else if (kind === 'wa-monthly-save') {
        const result = await api('whatsapp/monthly/save', { enabled: data.enabled === '1' ? 1 : 0, day: data.day || 'last', time: data.time || '20:00' });
        showToast(result.message);
        state.settings = null;
        await refreshPage(true);
      } else if (kind === 'wa-report-send') {
        const result = await api('whatsapp/report/send', { month: data.month });
        showToast(result.message);
      } else if (kind === 'whatsapp-notify-save') {
        // Kumpulkan checkbox user_ids dan types
        const formEl = form;
        const max_devices = Number(formEl.querySelector('[name="max_devices"]')?.value || 5);
        const targetsRaw = formEl.querySelector('[name="targets"]')?.value || '';
        const targets = targetsRaw.split(/[\n,;]+/).map(s=>s.trim()).filter(Boolean);
        const user_ids = Array.from(formEl.querySelectorAll('[name="notify_user_ids"]:checked')).map(el=>Number(el.value));
        const types = Array.from(formEl.querySelectorAll('[name="notify_types"]:checked')).map(el=>el.value);
        const result = await api('whatsapp/notify/save', { max_devices, targets, user_ids, types });
        showToast(result.message);
        state.settings = null;
        await refreshPage(true);
      } else if (kind === 'user-phone-save') {
        const result = await api('users/phone/save', { id: Number(data.id), phone: data.phone || '' });
        closeModal();
        showToast(result.message);
        state.members = null;
        state.settings = null;
        await refreshPage(true);
      }
    } catch (error) {
      showFormError(form, error.message);
    } finally {
      if (document.body.contains(form)) setFormBusy(form, false);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && modalRoot.innerHTML !== '') closeModal();
  });

  render();
})();
