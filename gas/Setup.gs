var KATALOG_TABS = {
  CONFIG: 'PengaturanToko',
  PRODUK: 'Produk',
  PESANAN: 'Pesanan'
};

var COL_CFG = { KUNCI: 0, NILAI: 1, KETERANGAN: 2 };
var COL_PROD = {
  ID: 0, NAMA: 1, KATEGORI: 2, HARGA: 3, HARGA_CORET: 4,
  STATUS: 5, DESKRIPSI: 6, VARIAN: 7, FOTO: 8, URUTAN: 9
};
var COL_ORD = {
  WAKTU: 0, KODE: 1, NAMA_PEMBELI: 2, WA_PEMBELI: 3,
  ALAMAT: 4, RINCIAN: 5, TOTAL: 6, STATUS: 7
};

function setupKatalogManual() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureCatalogReady_(ss);
  SpreadsheetApp.getUi().alert('Tab PengaturanToko, Produk, dan Pesanan berhasil disiapkan.');
}

function ensureCatalogReady_(ss) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var createdConfig = ensureSheetWithHeaders_(ss, KATALOG_TABS.CONFIG, ['Kunci', 'Nilai', 'Keterangan Pengisian']);
    var createdProd = ensureSheetWithHeaders_(ss, KATALOG_TABS.PRODUK, ['ID', 'Nama Produk', 'Kategori', 'Harga', 'Harga Coret', 'Status', 'Deskripsi', 'Varian (pisah koma)', 'Link Foto (Drive/URL)', 'Urutan']);
    ensureSheetWithHeaders_(ss, KATALOG_TABS.PESANAN, ['Waktu WIB', 'Kode Pesanan', 'Nama Pembeli', 'No WA Pembeli', 'Alamat / Catatan', 'Rincian Barang', 'Total (Rp)', 'Status']);

    if (createdConfig || ss.getSheetByName(KATALOG_TABS.CONFIG).getLastRow() <= 1) {
      seedDefaultConfig_(ss);
    }
    if (createdProd || ss.getSheetByName(KATALOG_TABS.PRODUK).getLastRow() <= 1) {
      seedDefaultProducts_(ss);
    }

    var sheet1 = ss.getSheetByName('Sheet1');
    if (sheet1 && ss.getSheets().length > 1 && sheet1.getLastRow() === 0) {
      ss.deleteSheet(sheet1);
    }
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

function ensureSheetWithHeaders_(ss, name, headers) {
  var sh = ss.getSheetByName(name);
  var isNew = false;
  if (!sh) {
    sh = ss.insertSheet(name);
    isNew = true;
  }
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    sh.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#18181B').setFontColor('#FAF9F6');
    sh.setFrozenRows(1);
    return true;
  }
  // Safe migration: tambah kolom baru hanya di paling kanan
  var existingCols = Math.max(sh.getLastColumn(), headers.length);
  if (sh.getLastColumn() < headers.length) {
    for (var i = sh.getLastColumn(); i < headers.length; i++) {
      sh.getRange(1, i + 1).setValue(headers[i]).setFontWeight('bold').setBackground('#18181B').setFontColor('#FAF9F6');
    }
  }
  return isNew;
}

function seedDefaultConfig_(ss) {
  var sh = ss.getSheetByName(KATALOG_TABS.CONFIG);
  if (!sh || sh.getLastRow() > 1) return;
  var rows = [
    ['namaBrand', 'Atelier Katalog', 'Nama toko / merek yang tampil di header website'],
    ['subjudul', 'Koleksi Terkurasi · Simpel & Elegan', 'Tagline singkat di bawah nama toko'],
    ['waToko', '6285883278505', 'Nomor WhatsApp penerima pesanan (diawali 62)'],
    ['alamatJam', 'Jakarta Selatan · Senin - Sabtu 09.00 - 20.00 WIB', 'Alamat singkat atau jam operasional'],
    ['catatanOrder', 'Pembayaran via Transfer BCA / QRIS setelah admin mengonfirmasi ketersediaan stok.', 'Catatan tampil di laci keranjang'],
    ['bannerTeks', 'Pengiriman ke seluruh Indonesia · Pilih produk lalu pesan cepat lewat WhatsApp', 'Pengumuman tipis di bagian paling atas']
  ];
  sh.getRange(2, 1, rows.length, 3).setValues(rows);
  sh.autoResizeColumns(1, 3);
}

function seedDefaultProducts_(ss) {
  var sh = ss.getSheetByName(KATALOG_TABS.PRODUK);
  if (!sh || sh.getLastRow() > 1) return;
  var rows = [
    ['PRD-001', 'Jam Tangan Chronos Kulit', 'Aksesori', 485000, 590000, 'Tersedia', 'Diameter 40mm dengan kaca safir tahan gores dan tali kulit sapi asli jahitan tangan.', 'Cokelat Tua, Hitam Klasik', 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80', 1],
    ['PRD-002', 'Headphone Studio Nirkabel', 'Audio', 890000, 1050000, 'Tersedia', 'Driver 40mm suara seimbang dengan bantalan memory foam dan daya tahan baterai hingga 32 jam.', 'Hitam Matte, Sand Cream', 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80', 2],
    ['PRD-003', 'Kacamata Acetat Solis', 'Aksesori', 325000, 0, 'Tersedia', 'Rangka selulosa asetat ringan dengan engsel kokoh dan lensa perlindungan UV400.', 'Tortoise, Hitam Gloss', 'https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=900&q=80', 3],
    ['PRD-004', 'Sepatu Lari Merah Crimson', 'Alas Kaki', 640000, 750000, 'Tersedia', 'Sol empuk responsif dengan bagian atas mesh bersirkulasi udara untuk aktivitas harian.', '40, 41, 42, 43', 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80', 4],
    ['PRD-005', 'Sneakers Kulit Minimalis', 'Alas Kaki', 720000, 0, 'Pre-Order', 'Kulit full-grain lembut dengan jahitan rapi dan sol dalam anatomis yang nyaman dipakai seharian.', '39, 40, 41, 42', 'https://images.unsplash.com/photo-1491553895911-0055eca6402d?auto=format&fit=crop&w=900&q=80', 5],
    ['PRD-006', 'Parfum Extrait Noir', 'Gaya Hidup', 395000, 450000, 'Tersedia', 'Aroma kayu cedar hangat, bergamot segar, dan amber dengan ketahanan 8 hingga 10 jam.', '50 ml, 100 ml', 'https://images.unsplash.com/photo-1585386959984-a4155224a1ad?auto=format&fit=crop&w=900&q=80', 6],
    ['PRD-007', 'Kamera Instan Retro', 'Elektronik', 1450000, 0, 'Tersedia', 'Kamera instan bergaya klasik dengan fokus otomatis cepat dan lampu kilat terintegrasi.', 'Putih Klasik, Hitam', 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=900&q=80', 7],
    ['PRD-008', 'Headset Akustik Pro', 'Audio', 1120000, 1290000, 'Habis', 'Seri pemantauan audio dengan detail vokal jernih serta kabel braided lepas-pasang.', 'Hitam Titanium', 'https://images.unsplash.com/photo-1583394838336-acd977736f90?auto=format&fit=crop&w=900&q=80', 8]
  ];
  sh.getRange(2, 1, rows.length, 10).setValues(rows);
  sh.autoResizeColumns(1, 10);
}
