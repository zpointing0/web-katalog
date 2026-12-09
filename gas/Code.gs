function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Web Katalog')
    .addItem('Siapkan / Perbaiki Tab Katalog', 'setupKatalogManual')
    .addToUi();
}

function nowWib_() {
  return Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss');
}

function sanitizeCell_(val) {
  var s = String(val === null || val === undefined ? '' : val).trim();
  if (/^[=+\-@\t\r]/.test(s)) return "'" + s;
  return s;
}

function normalizeDriveImageUrl_(rawUrl) {
  var s = String(rawUrl || '').trim();
  if (!s) return '';
  var mFile = s.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,})/);
  if (mFile) return 'https://lh3.googleusercontent.com/d/' + mFile[1];
  var mParam = s.match(/drive\.google\.com\/(?:open|uc|thumbnail)\?[^#]*[?&]?id=([a-zA-Z0-9_-]{10,})/);
  if (mParam) return 'https://lh3.googleusercontent.com/d/' + mParam[1];
  var mLh3 = s.match(/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]{10,})/);
  if (mLh3) return 'https://lh3.googleusercontent.com/d/' + mLh3[1];
  if (/^https?:\/\//i.test(s)) return s;
  return '';
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function parsePrice_(raw) {
  var cleaned = String(raw || '').replace(/[^0-9]/g, '');
  return cleaned ? Number(cleaned) : 0;
}

function buildCatalogPayload_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureCatalogReady_(ss);

  var cfgSheet = ss.getSheetByName(KATALOG_TABS.CONFIG);
  var cfgRows = cfgSheet.getLastRow() > 1
    ? cfgSheet.getRange(2, 1, cfgSheet.getLastRow() - 1, 2).getDisplayValues()
    : [];

  var brand = {
    namaBrand: 'Atelier Katalog',
    subjudul: 'Koleksi Terkurasi · Simpel & Elegan',
    waToko: '6285883278505',
    alamatJam: 'Senin - Sabtu 09.00 - 20.00 WIB',
    catatanOrder: 'Konfirmasi ketersediaan & pembayaran diproses lewat WhatsApp.',
    bannerTeks: 'Pengiriman seluruh Indonesia · Pilih produk lalu pesan cepat lewat WhatsApp'
  };
  cfgRows.forEach(function (r) {
    var k = String(r[COL_CFG.KUNCI] || '').trim();
    var v = String(r[COL_CFG.NILAI] || '').trim();
    if (k && Object.prototype.hasOwnProperty.call(brand, k) && v) {
      brand[k] = v;
    }
  });

  var prodSheet = ss.getSheetByName(KATALOG_TABS.PRODUK);
  var prodRows = prodSheet.getLastRow() > 1
    ? prodSheet.getRange(2, 1, prodSheet.getLastRow() - 1, 10).getDisplayValues()
    : [];

  var products = [];
  prodRows.forEach(function (r, idx) {
    var nama = String(r[COL_PROD.NAMA] || '').trim();
    if (!nama) return;
    var varianRaw = String(r[COL_PROD.VARIAN] || '').trim();
    var varianList = varianRaw
      ? varianRaw.split(',').map(function (v) { return v.trim(); }).filter(Boolean)
      : [];
    products.push({
      id: String(r[COL_PROD.ID] || ('PRD-' + (idx + 1))).trim(),
      nama: nama,
      kategori: String(r[COL_PROD.KATEGORI] || 'Umum').trim(),
      harga: parsePrice_(r[COL_PROD.HARGA]),
      hargaCoret: parsePrice_(r[COL_PROD.HARGA_CORET]),
      status: String(r[COL_PROD.STATUS] || 'Tersedia').trim(),
      deskripsi: String(r[COL_PROD.DESKRIPSI] || '').trim(),
      varian: varianList,
      foto: normalizeDriveImageUrl_(r[COL_PROD.FOTO]),
      urutan: Number(r[COL_PROD.URUTAN]) || (idx + 1)
    });
  });

  products.sort(function (a, b) { return a.urutan - b.urutan; });

  return {
    ok: true,
    source: 'google_sheets',
    updatedAt: nowWib_(),
    sheetUrl: ss.getUrl(),
    brand: brand,
    products: products
  };
}

function generateOrderCode_(ordSheet) {
  var prefix = 'ORD-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMM') + '-';
  var lastRow = ordSheet.getLastRow();
  var maxSeq = 0;
  if (lastRow > 1) {
    var codes = ordSheet.getRange(2, COL_ORD.KODE + 1, lastRow - 1, 1).getDisplayValues();
    for (var i = 0; i < codes.length; i++) {
      var code = String(codes[i][0] || '').trim();
      if (code.indexOf(prefix) === 0) {
        var seq = Number(code.slice(prefix.length)) || 0;
        if (seq > maxSeq) maxSeq = seq;
      }
    }
  }
  return prefix + ('000' + (maxSeq + 1)).slice(-3);
}

function recordOrderToSheet_(payload) {
  var buyerName = String((payload && payload.namaPembeli) || '').trim();
  var buyerWa = String((payload && payload.waPembeli) || '').replace(/[^0-9+]/g, '').trim();
  var address = String((payload && payload.alamat) || '').trim();
  var items = Array.isArray(payload && payload.items) ? payload.items : [];

  if (!buyerName || !buyerWa || items.length === 0) {
    return { ok: false, error: 'Nama pembeli, nomor WhatsApp, dan minimal 1 produk wajib diisi.' };
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureCatalogReady_(ss);

  // Anti-spam per nomor WA (maks 10 pesanan / 5 menit)
  var rlCache = CacheService.getScriptCache();
  var rlKey = 'ord_rl_' + String(buyerWa || '').replace(/\D/g, '').slice(-14);
  var rlCount = Number(rlCache.get(rlKey) || '0') || 0;
  if (rlCount >= 10) {
    return { ok: false, error: 'Terlalu banyak percobaan pesanan. Tunggu 5 menit lalu coba lagi.' };
  }
  rlCache.put(rlKey, String(rlCount + 1), 300);

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    // Hitung ulang total harga HANYA dari data asli Google Sheet (tolak ID produk tidak sah)
    var prodSheet = ss.getSheetByName(KATALOG_TABS.PRODUK);
    var prodRows = prodSheet.getLastRow() > 1
      ? prodSheet.getRange(2, 1, prodSheet.getLastRow() - 1, 10).getDisplayValues()
      : [];
    var priceMap = {};
    prodRows.forEach(function (r) {
      var pid = String(r[COL_PROD.ID] || '').trim();
      if (pid) {
        priceMap[pid] = {
          nama: String(r[COL_PROD.NAMA] || '').trim(),
          harga: parsePrice_(r[COL_PROD.HARGA])
        };
      }
    });

    var totalServer = 0;
    var lines = [];
    var invalidFound = false;
    items.forEach(function (it) {
      var pid = String((it && it.id) || '').trim();
      var qty = Math.max(1, Math.min(999, Number(it && it.qty) || 1));
      var varTxt = String((it && it.varian) || '').trim().slice(0, 80);
      var ref = priceMap[pid];
      if (!ref) {
        invalidFound = true;
        return;
      }
      var unitPrice = ref.harga;
      var nama = ref.nama;
      var sub = unitPrice * qty;
      totalServer += sub;
      lines.push(nama + (varTxt ? (' [' + varTxt + ']') : '') + ' x' + qty + ' = Rp ' + sub);
    });

    if (invalidFound || lines.length === 0) {
      return { ok: false, error: 'Ada produk yang tidak terdaftar di katalog resmi.' };
    }

    var ordSheet = ss.getSheetByName(KATALOG_TABS.PESANAN);
    var orderCode = generateOrderCode_(ordSheet);
    var waktu = nowWib_();

    ordSheet.appendRow([
      waktu,
      orderCode,
      sanitizeCell_(buyerName),
      sanitizeCell_(buyerWa),
      sanitizeCell_(address || '-'),
      sanitizeCell_(lines.join(' | ')),
      totalServer,
      'BARU'
    ]);
    SpreadsheetApp.flush();

    return {
      ok: true,
      orderCode: orderCode,
      waktu: waktu,
      total: totalServer
    };
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  try {
    return jsonOut_(buildCatalogPayload_());
  } catch (err) {
    return jsonOut_({ ok: false, error: err && err.message ? err.message : 'Gagal membaca Google Sheet' });
  }
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var body = JSON.parse(raw);
    if (body && body.action === 'createOrder') {
      return jsonOut_(recordOrderToSheet_(body));
    }
    return jsonOut_({ ok: false, error: 'Aksi tidak dikenal.' });
  } catch (err) {
    return jsonOut_({ ok: false, error: err && err.message ? err.message : 'Gagal mencatat pesanan' });
  }
}
