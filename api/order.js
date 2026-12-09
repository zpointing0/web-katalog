const DEFAULT_GAS_API_URL =
  'https://script.google.com/macros/s/AKfycbyKZroekX8HmmgIv8JZ9doqA3JJViFVethRgLuDOVHczTU0BxLhmlGxxdzFtdGGVkvj/exec';

const RL_WINDOW_MS = 5 * 60 * 1000;
const RL_MAX_REQ = 6;
const ipBuckets = new Map();

function checkRateLimit(req) {
  const fwd = String((req.headers && req.headers['x-forwarded-for']) || '').split(',')[0].trim();
  const ip = fwd || (req.socket && req.socket.remoteAddress) || 'unknown';
  const now = Date.now();
  const list = (ipBuckets.get(ip) || []).filter((ts) => now - ts < RL_WINDOW_MS);
  if (list.length >= RL_MAX_REQ) {
    ipBuckets.set(ip, list);
    return false;
  }
  list.push(now);
  ipBuckets.set(ip, list);
  if (ipBuckets.size > 500) {
    for (const [k, v] of ipBuckets.entries()) {
      if (!v.length || now - v[v.length - 1] >= RL_WINDOW_MS) ipBuckets.delete(k);
    }
  }
  return true;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method tidak didukung' });
  }
  if (!checkRateLimit(req)) {
    return res.status(429).json({ ok: false, error: 'Terlalu banyak permintaan pesanan. Coba lagi dalam beberapa menit.' });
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
          id: String(it.id || '').trim().slice(0, 64),
          varian: String(it.varian || '').trim().slice(0, 80),
          qty: Math.max(1, Math.min(999, Number(it.qty) || 1))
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
