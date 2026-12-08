const DEFAULT_GAS_API_URL =
  'https://script.google.com/macros/s/AKfycbyKZroekX8HmmgIv8JZ9doqA3JJViFVethRgLuDOVHczTU0BxLhmlGxxdzFtdGGVkvj/exec';

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method tidak didukung' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch (_) {
      body = null;
    }
  }
  if (!body || typeof body !== 'object') {
    return res.status(400).json({ ok: false, error: 'Format pesanan tidak valid.' });
  }

  const namaPembeli = String(body.namaPembeli || '').trim().slice(0, 120);
  const waPembeli = String(body.waPembeli || '').replace(/[^0-9+]/g, '').slice(0, 24);
  const alamat = String(body.alamat || '').trim().slice(0, 350);
  const items = Array.isArray(body.items) ? body.items.slice(0, 50) : [];

  if (!namaPembeli || !waPembeli || items.length === 0) {
    return res.status(400).json({ ok: false, error: 'Nama, nomor WhatsApp, dan minimal 1 produk wajib diisi.' });
  }

  const gasUrl = process.env.GAS_API_URL || DEFAULT_GAS_API_URL;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);

  let sheetSaved = false;
  let orderCode = '';
  try {
    const upstream = await fetch(gasUrl, {
      method: 'POST',
      redirect: 'follow',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'createOrder',
        namaPembeli: namaPembeli,
        waPembeli: waPembeli,
        alamat: alamat,
        items: items.map((it) => ({
          id: String(it.id || ''),
          nama: String(it.nama || ''),
          varian: String(it.varian || ''),
          qty: Math.max(1, Math.min(999, Number(it.qty) || 1)),
          harga: Math.max(0, Number(it.harga) || 0)
        }))
      })
    });
    const text = await upstream.text();
    const parsed = JSON.parse(text);
    if (parsed && parsed.ok) {
      sheetSaved = true;
      orderCode = String(parsed.orderCode || '');
    }
  } catch (_) {
    sheetSaved = false;
  } finally {
    clearTimeout(timer);
  }

  if (!orderCode) {
    const d = new Date();
    const ym = String(d.getFullYear()) + String(d.getMonth() + 1).padStart(2, '0');
    const rand = String(Math.floor(100 + Math.random() * 899));
    orderCode = 'ORD-' + ym + '-' + rand;
  }

  return res.status(200).json({
    ok: true,
    sheetSaved: sheetSaved,
    orderCode: orderCode
  });
};
