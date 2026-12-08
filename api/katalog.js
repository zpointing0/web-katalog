const DEFAULT_GAS_API_URL =
  'https://script.google.com/macros/s/AKfycbyKZroekX8HmmgIv8JZ9doqA3JJViFVethRgLuDOVHczTU0BxLhmlGxxdzFtdGGVkvj/exec';
const SHEET_ID = '1qbtnyz4SSqGwM7MhzNTjpaRGYh_2sOj0R6FTyrPUg0A';
const SHEET_URL = 'https://docs.google.com/spreadsheets/d/' + SHEET_ID + '/edit';

const FALLBACK_BRAND = {
  namaBrand: 'Atelier Katalog',
  subjudul: 'Koleksi Terkurasi · Simpel & Elegan',
  waToko: '6285883278505',
  alamatJam: 'Jakarta Selatan · Senin - Sabtu 09.00 - 20.00 WIB',
  catatanOrder: 'Pembayaran via Transfer BCA / QRIS setelah admin mengonfirmasi ketersediaan stok.',
  bannerTeks: 'Pengiriman ke seluruh Indonesia · Pilih produk lalu pesan cepat lewat WhatsApp'
};

const STARTER_PRODUCTS = [
  {
    id: 'PRD-001',
    nama: 'Jam Tangan Chronos Kulit',
    kategori: 'Aksesori',
    harga: 485000,
    hargaCoret: 590000,
    status: 'Tersedia',
    deskripsi: 'Diameter 40mm dengan kaca safir tahan gores dan tali kulit sapi asli jahitan tangan.',
    varian: ['Cokelat Tua', 'Hitam Klasik'],
    foto: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80',
    urutan: 1
  },
  {
    id: 'PRD-002',
    nama: 'Headphone Studio Nirkabel',
    kategori: 'Audio',
    harga: 890000,
    hargaCoret: 1050000,
    status: 'Tersedia',
    deskripsi: 'Driver 40mm suara seimbang dengan bantalan memory foam dan daya tahan baterai hingga 32 jam.',
    varian: ['Hitam Matte', 'Sand Cream'],
    foto: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80',
    urutan: 2
  },
  {
    id: 'PRD-003',
    nama: 'Kacamata Acetat Solis',
    kategori: 'Aksesori',
    harga: 325000,
    hargaCoret: 0,
    status: 'Tersedia',
    deskripsi: 'Rangka selulosa asetat ringan dengan engsel kokoh dan lensa perlindungan UV400.',
    varian: ['Tortoise', 'Hitam Gloss'],
    foto: 'https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=900&q=80',
    urutan: 3
  },
  {
    id: 'PRD-004',
    nama: 'Sepatu Lari Merah Crimson',
    kategori: 'Alas Kaki',
    harga: 640000,
    hargaCoret: 750000,
    status: 'Tersedia',
    deskripsi: 'Sol empuk responsif dengan bagian atas mesh bersirkulasi udara untuk aktivitas harian.',
    varian: ['40', '41', '42', '43'],
    foto: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80',
    urutan: 4
  },
  {
    id: 'PRD-005',
    nama: 'Sneakers Kulit Minimalis',
    kategori: 'Alas Kaki',
    harga: 720000,
    hargaCoret: 0,
    status: 'Pre-Order',
    deskripsi: 'Kulit full-grain lembut dengan jahitan rapi dan sol dalam anatomis yang nyaman dipakai seharian.',
    varian: ['39', '40', '41', '42'],
    foto: 'https://images.unsplash.com/photo-1491553895911-0055eca6402d?auto=format&fit=crop&w=900&q=80',
    urutan: 5
  },
  {
    id: 'PRD-006',
    nama: 'Parfum Extrait Noir',
    kategori: 'Gaya Hidup',
    harga: 395000,
    hargaCoret: 450000,
    status: 'Tersedia',
    deskripsi: 'Aroma kayu cedar hangat, bergamot segar, dan amber dengan ketahanan 8 hingga 10 jam.',
    varian: ['50 ml', '100 ml'],
    foto: 'https://images.unsplash.com/photo-1585386959984-a4155224a1ad?auto=format&fit=crop&w=900&q=80',
    urutan: 6
  },
  {
    id: 'PRD-007',
    nama: 'Kamera Instan Retro',
    kategori: 'Elektronik',
    harga: 1450000,
    hargaCoret: 0,
    status: 'Tersedia',
    deskripsi: 'Kamera instan bergaya klasik dengan fokus otomatis cepat dan lampu kilat terintegrasi.',
    varian: ['Putih Klasik', 'Hitam'],
    foto: 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=900&q=80',
    urutan: 7
  },
  {
    id: 'PRD-008',
    nama: 'Headset Akustik Pro',
    kategori: 'Audio',
    harga: 1120000,
    hargaCoret: 1290000,
    status: 'Habis',
    deskripsi: 'Seri pemantauan audio dengan detail vokal jernih serta kabel braided lepas-pasang.',
    varian: ['Hitam Titanium'],
    foto: 'https://images.unsplash.com/photo-1583394838336-acd977736f90?auto=format&fit=crop&w=900&q=80',
    urutan: 8
  }
];

function normalizeDriveUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return '';
  const mFile = s.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,})/);
  if (mFile) return 'https://lh3.googleusercontent.com/d/' + mFile[1];
  const mParam = s.match(/drive\.google\.com\/(?:open|uc|thumbnail)\?[^#]*[?&]?id=([a-zA-Z0-9_-]{10,})/);
  if (mParam) return 'https://lh3.googleusercontent.com/d/' + mParam[1];
  const mLh3 = s.match(/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]{10,})/);
  if (mLh3) return 'https://lh3.googleusercontent.com/d/' + mLh3[1];
  return /^https?:\/\//i.test(s) ? s : '';
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'Method tidak didukung' });
  }

  const gasUrl = process.env.GAS_API_URL || DEFAULT_GAS_API_URL;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 7500);

  try {
    const upstream = await fetch(gasUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: ctrl.signal,
      headers: { Accept: 'application/json' }
    });
    const text = await upstream.text();
    let parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch (_) {
      parsed = null;
    }

    if (parsed && parsed.ok && Array.isArray(parsed.products)) {
      const normalized = parsed.products.map((p, idx) => ({
        id: String(p.id || 'PRD-' + (idx + 1)),
        nama: String(p.nama || ''),
        kategori: String(p.kategori || 'Umum'),
        harga: Number(p.harga) || 0,
        hargaCoret: Number(p.hargaCoret) || 0,
        status: String(p.status || 'Tersedia'),
        deskripsi: String(p.deskripsi || ''),
        varian: Array.isArray(p.varian) ? p.varian : [],
        foto: normalizeDriveUrl(p.foto),
        urutan: Number(p.urutan) || idx + 1
      }));
      return res.status(200).json({
        ok: true,
        source: 'google_sheets',
        needsGasAuth: false,
        sheetUrl: parsed.sheetUrl || SHEET_URL,
        updatedAt: parsed.updatedAt || new Date().toISOString(),
        brand: Object.assign({}, FALLBACK_BRAND, parsed.brand || {}),
        products: normalized
      });
    }
  } catch (_) {
    // Fallback cleanly below if upstream times out or awaits GAS owner authorization
  } finally {
    clearTimeout(timer);
  }

  return res.status(200).json({
    ok: true,
    source: 'starter_awaiting_sheet_auth',
    needsGasAuth: true,
    sheetUrl: SHEET_URL,
    gasAuthUrl: gasUrl,
    updatedAt: new Date().toISOString(),
    brand: FALLBACK_BRAND,
    products: STARTER_PRODUCTS
  });
};
