(function () {
  'use strict';

  var CACHE_KEY = 'atelier_katalog_cache_v1';
  var CART_KEY = 'atelier_katalog_cart_v1';
  var CACHE_TTL_MS = 3 * 60 * 1000;

  var STATE = {
    brand: {
      namaBrand: 'Atelier Katalog',
      subjudul: 'Koleksi Terkurasi · Simpel & Elegan',
      waToko: '6285883278505',
      alamatJam: 'Senin - Sabtu 09.00 - 20.00 WIB',
      catatanOrder: 'Pembayaran via Transfer BCA / QRIS setelah admin mengonfirmasi ketersediaan stok.',
      bannerTeks: 'Pengiriman ke seluruh Indonesia · Pilih produk lalu pesan cepat lewat WhatsApp'
    },
    products: [],
    cart: loadCart(),
    category: 'Semua',
    query: '',
    sort: 'default',
    activeProduct: null,
    selectedVariant: '',
    modalQty: 1,
    sourceMeta: { source: '', needsGasAuth: false }
  };

  function fmtRp(n) {
    return 'Rp ' + Number(n || 0).toLocaleString('id-ID');
  }

  function escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeDriveUrl(rawUrl) {
    var s = String(rawUrl || '').trim();
    if (!s) return '';
    var mFile = s.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,})/);
    if (mFile) return 'https://lh3.googleusercontent.com/d/' + mFile[1];
    var mParam = s.match(/drive\.google\.com\/(?:open|uc|thumbnail)\?[^#]*[?&]?id=([a-zA-Z0-9_-]{10,})/);
    if (mParam) return 'https://lh3.googleusercontent.com/d/' + mParam[1];
    var mLh3 = s.match(/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]{10,})/);
    if (mLh3) return 'https://lh3.googleusercontent.com/d/' + mLh3[1];
    return /^https?:\/\//i.test(s) ? s : '';
  }

  function buildPlaceholderSvgDataUri() {
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500" viewBox="0 0 400 500">' +
      '<rect width="400" height="500" fill="#F3EFEA"/>' +
      '<rect x="152" y="200" width="96" height="76" rx="10" fill="none" stroke="#A8A29E" stroke-width="3"/>' +
      '<circle cx="182" cy="226" r="8" fill="#A8A29E"/>' +
      '<path d="M160 264l28-26 22 20 18-16 14 22" fill="none" stroke="#A8A29E" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</svg>';
    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
  }
  var FALLBACK_IMG = buildPlaceholderSvgDataUri();

  function toast(msg) {
    var el = document.getElementById('toastEl');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () {
      el.classList.add('hidden');
    }, 3000);
  }

  function loadCart() {
    try {
      var raw = localStorage.getItem(CART_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function saveCart() {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(STATE.cart));
    } catch (_) {}
  }

  function renderSkeletons() {
    var grid = document.getElementById('catalogGrid');
    var html = '';
    for (var i = 0; i < 4; i++) {
      html +=
        '<div class="skeleton-card" aria-hidden="true">' +
        '<div class="skel-img"></div>' +
        '<div class="skel-lines">' +
        '<div class="skel-line" style="width:40%;"></div>' +
        '<div class="skel-line" style="width:82%; height:18px;"></div>' +
        '<div class="skel-line" style="width:52%;"></div>' +
        '</div>' +
        '</div>';
    }
    grid.innerHTML = html;
  }

  function applyBrand(brand, meta) {
    var b = brand || {};
    STATE.brand = Object.assign({}, STATE.brand, b);
    document.title = STATE.brand.namaBrand + ' — Katalog';
    document.getElementById('brandName').textContent = STATE.brand.namaBrand;
    document.getElementById('brandSub').textContent = STATE.brand.subjudul;
    document.getElementById('heroSubDesc').textContent = STATE.brand.subjudul + '. Klik produk untuk melihat detail atau langsung pesan lewat WhatsApp.';
    document.getElementById('promoText').textContent = STATE.brand.bannerTeks;
    document.getElementById('footerBrand').textContent = STATE.brand.namaBrand;
    document.getElementById('footerHours').textContent = STATE.brand.alamatJam;
    document.getElementById('orderNoteBox').textContent = STATE.brand.catatanOrder;

    var waNum = String(STATE.brand.waToko || '6285883278505').replace(/[^0-9]/g, '');
    var waMsg = encodeURIComponent('Halo ' + STATE.brand.namaBrand + ', saya ingin bertanya mengenai produk di katalog.');
    document.getElementById('footerWaLink').href = 'https://wa.me/' + waNum + '?text=' + waMsg;

    var syncEl = document.getElementById('syncStatusNote');
    if (meta && meta.source === 'google_sheets') {
      syncEl.textContent = 'Terhubung langsung ke Google Sheets · Update ' + (meta.updatedAt || '');
    } else {
      syncEl.textContent = 'Mode Katalog Siap Pakai (menunggu izin 1-klik Google Sheet)';
    }
  }

  function renderCategories() {
    var bar = document.getElementById('categoryBar');
    var cats = ['Semua'];
    STATE.products.forEach(function (p) {
      if (p.kategori && cats.indexOf(p.kategori) < 0) cats.push(p.kategori);
    });
    if (cats.indexOf(STATE.category) < 0) STATE.category = 'Semua';

    bar.innerHTML = cats
      .map(function (cat) {
        var activeCls = cat === STATE.category ? ' active' : '';
        return (
          '<button type="button" class="cat-pill' + activeCls + '" role="tab" aria-selected="' +
          (cat === STATE.category ? 'true' : 'false') + '" data-cat="' + escapeHtml(cat) + '">' +
          escapeHtml(cat) + '</button>'
        );
      })
      .join('');
  }

  function getFilteredProducts() {
    var q = STATE.query.trim().toLowerCase();
    var list = STATE.products.filter(function (p) {
      var matchCat = STATE.category === 'Semua' || p.kategori === STATE.category;
      var matchQ =
        !q ||
        p.nama.toLowerCase().indexOf(q) >= 0 ||
        p.kategori.toLowerCase().indexOf(q) >= 0 ||
        p.deskripsi.toLowerCase().indexOf(q) >= 0;
      return matchCat && matchQ;
    });

    if (STATE.sort === 'price-asc') {
      list.sort(function (a, b) { return a.harga - b.harga; });
    } else if (STATE.sort === 'price-desc') {
      list.sort(function (a, b) { return b.harga - a.harga; });
    } else if (STATE.sort === 'name-asc') {
      list.sort(function (a, b) { return a.nama.localeCompare(b.nama, 'id'); });
    } else {
      list.sort(function (a, b) { return a.urutan - b.urutan; });
    }
    return list;
  }

  function renderGrid() {
    var grid = document.getElementById('catalogGrid');
    var empty = document.getElementById('emptyState');

    var total = STATE.products.length;
    var readyCount = STATE.products.filter(function (p) {
      return String(p.status || '').toLowerCase() !== 'habis';
    }).length;
    document.getElementById('statTotalProducts').textContent = String(total);
    document.getElementById('statReadyProducts').textContent = String(readyCount);

    var list = getFilteredProducts();
    if (list.length === 0) {
      grid.innerHTML = '';
      empty.classList.remove('hidden');
      return;
    }

    empty.classList.add('hidden');
    var frag = document.createDocumentFragment();

    list.forEach(function (p) {
      var isOut = String(p.status || '').toLowerCase() === 'habis';
      var isPo = String(p.status || '').toLowerCase() === 'pre-order';
      var hasDisc = p.hargaCoret > p.harga && !isOut;
      var imgSrc = normalizeDriveUrl(p.foto) || FALLBACK_IMG;

      var badgeHtml = '';
      if (isOut) badgeHtml = '<span class="card-badge out">Habis</span>';
      else if (isPo) badgeHtml = '<span class="card-badge po">Pre-Order</span>';
      else if (hasDisc) {
        var pct = Math.round(((p.hargaCoret - p.harga) / p.hargaCoret) * 100);
        badgeHtml = '<span class="card-badge promo num">-' + pct + '%</span>';
      }

      var card = document.createElement('article');
      card.className = 'product-card';
      card.setAttribute('data-open-prod', p.id);
      card.setAttribute('tabindex', '0');
      card.innerHTML =
        '<div class="card-media">' +
        '<img src="' + escapeHtml(imgSrc) + '" alt="' + escapeHtml(p.nama) + '" loading="lazy" />' +
        badgeHtml +
        '</div>' +
        '<div class="card-body">' +
        '<span class="card-cat">' + escapeHtml(p.kategori || 'Umum') + '</span>' +
        '<h3 class="card-title">' + escapeHtml(p.nama) + '</h3>' +
        '<div class="card-footer">' +
        '<div class="card-prices">' +
        '<span class="price-now num">' + escapeHtml(fmtRp(p.harga)) + '</span>' +
        (p.hargaCoret > p.harga ? '<del class="price-old num">' + escapeHtml(fmtRp(p.hargaCoret)) + '</del>' : '') +
        '</div>' +
        '<button type="button" class="quick-add-btn" data-quick-add="' + escapeHtml(p.id) + '" aria-label="Tambah ke Keranjang" ' + (isOut ? 'disabled' : '') + '>' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>' +
        '</button>' +
        '</div>' +
        '</div>';

      var imgEl = card.querySelector('img');
      imgEl.addEventListener('error', function () {
        if (this.src !== FALLBACK_IMG) this.src = FALLBACK_IMG;
      });
      frag.appendChild(card);
    });

    grid.innerHTML = '';
    grid.appendChild(frag);
  }

  function openProductModal(prodId) {
    var prod = STATE.products.find(function (x) { return x.id === prodId; });
    if (!prod) return;

    STATE.activeProduct = prod;
    STATE.modalQty = 1;
    var variants = Array.isArray(prod.varian) ? prod.varian : [];
    STATE.selectedVariant = variants.length ? variants[0] : '';

    var imgEl = document.getElementById('modalProdImg');
    imgEl.src = normalizeDriveUrl(prod.foto) || FALLBACK_IMG;
    imgEl.alt = prod.nama;
    imgEl.onerror = function () { if (this.src !== FALLBACK_IMG) this.src = FALLBACK_IMG; };

    document.getElementById('modalProdCat').textContent = prod.kategori || 'Umum';
    document.getElementById('modalProdTitle').textContent = prod.nama;
    document.getElementById('modalProdPrice').textContent = fmtRp(prod.harga);

    var oldEl = document.getElementById('modalProdOldPrice');
    if (prod.hargaCoret > prod.harga) {
      oldEl.textContent = fmtRp(prod.hargaCoret);
      oldEl.classList.remove('hidden');
    } else {
      oldEl.classList.add('hidden');
    }

    var stEl = document.getElementById('modalProdStatus');
    var stLow = String(prod.status || 'Tersedia').toLowerCase();
    stEl.textContent = prod.status || 'Tersedia';
    stEl.className = 'status-tag' + (stLow === 'habis' ? ' out' : stLow === 'pre-order' ? ' po' : '');

    document.getElementById('modalProdDesc').textContent =
      prod.deskripsi || 'Produk terkurasi dengan kualitas terbaik.';

    var varWrap = document.getElementById('modalVariantWrap');
    var varList = document.getElementById('modalVariantList');
    if (variants.length > 0) {
      varWrap.classList.remove('hidden');
      varList.innerHTML = variants
        .map(function (v) {
          var act = v === STATE.selectedVariant ? ' active' : '';
          return '<button type="button" class="var-chip' + act + '" data-var="' + escapeHtml(v) + '">' + escapeHtml(v) + '</button>';
        })
        .join('');
    } else {
      varWrap.classList.add('hidden');
      varList.innerHTML = '';
    }

    document.getElementById('modalQtyVal').textContent = '1';
    var addBtn = document.getElementById('modalAddCartBtn');
    addBtn.disabled = stLow === 'habis';
    addBtn.textContent = stLow === 'habis' ? 'Stok Sedang Habis' : 'Tambah ke Keranjang';

    document.getElementById('productModal').classList.remove('hidden');
  }

  function addToCart(prod, varian, qty) {
    if (!prod || String(prod.status || '').toLowerCase() === 'habis') return;
    var chosenVar = varian || (Array.isArray(prod.varian) && prod.varian[0]) || '';
    var existing = STATE.cart.find(function (c) {
      return c.id === prod.id && c.varian === chosenVar;
    });
    if (existing) {
      existing.qty += qty;
    } else {
      STATE.cart.push({
        id: prod.id,
        nama: prod.nama,
        harga: prod.harga,
        foto: normalizeDriveUrl(prod.foto) || FALLBACK_IMG,
        varian: chosenVar,
        qty: qty
      });
    }
    saveCart();
    renderCart();
    toast(prod.nama + ' ditambahkan ke keranjang.');
  }

  function renderCart() {
    var totalQty = STATE.cart.reduce(function (s, i) { return s + (Number(i.qty) || 0); }, 0);
    var totalVal = STATE.cart.reduce(function (s, i) { return s + (Number(i.harga) || 0) * (Number(i.qty) || 0); }, 0);

    document.getElementById('cartCountBadge').textContent = String(totalQty);
    document.getElementById('cartItemSummary').textContent = totalQty + ' barang dipilih';
    document.getElementById('cartTotalVal').textContent = fmtRp(totalVal);
    document.getElementById('clearCartBtn').classList.toggle('hidden', STATE.cart.length === 0);
    document.getElementById('cartCheckoutWrap').classList.toggle('hidden', STATE.cart.length === 0);

    var wrap = document.getElementById('cartItemsWrap');
    if (STATE.cart.length === 0) {
      wrap.innerHTML = '<div class="cart-empty">Keranjang masih kosong. Pilih produk di katalog untuk mulai memesan.</div>';
      return;
    }

    var frag = document.createDocumentFragment();
    STATE.cart.forEach(function (item, idx) {
      var row = document.createElement('div');
      row.className = 'cart-row';
      row.innerHTML =
        '<img class="cart-thumb" src="' + escapeHtml(item.foto || FALLBACK_IMG) + '" alt="' + escapeHtml(item.nama) + '" />' +
        '<div class="cart-item-info">' +
        '<div class="cart-item-title">' + escapeHtml(item.nama) + '</div>' +
        (item.varian ? '<div class="cart-item-var">Varian: ' + escapeHtml(item.varian) + '</div>' : '') +
        '<div class="cart-item-price num">' + escapeHtml(fmtRp(item.harga * item.qty)) + '</div>' +
        '</div>' +
        '<div class="cart-row-ctrl">' +
        '<div class="mini-qty">' +
        '<button type="button" data-cart-dec="' + idx + '" aria-label="Kurangi">-</button>' +
        '<span class="num" style="font-size:12.5px; min-width:18px; text-align:center;">' + item.qty + '</span>' +
        '<button type="button" data-cart-inc="' + idx + '" aria-label="Tambah">+</button>' +
        '</div>' +
        '<button type="button" class="btn-text-danger" data-cart-del="' + idx + '">Hapus</button>' +
        '</div>';
      var imgEl = row.querySelector('img');
      imgEl.addEventListener('error', function () { if (this.src !== FALLBACK_IMG) this.src = FALLBACK_IMG; });
      frag.appendChild(row);
    });
    wrap.innerHTML = '';
    wrap.appendChild(frag);
  }

  function applyPayload(data) {
    if (!data || !data.ok) return;
    STATE.sourceMeta = { source: data.source || '', needsGasAuth: Boolean(data.needsGasAuth), updatedAt: data.updatedAt || '' };
    STATE.products = Array.isArray(data.products) ? data.products : [];
    applyBrand(data.brand, STATE.sourceMeta);
    renderCategories();
    renderGrid();
  }

  function fetchCatalog(forceFresh) {
    var refreshBtn = document.getElementById('refreshBtn');
    refreshBtn.classList.add('spinning');

    if (!forceFresh) {
      try {
        var cachedRaw = localStorage.getItem(CACHE_KEY);
        if (cachedRaw) {
          var cached = JSON.parse(cachedRaw);
          if (cached && cached.payload && Date.now() - Number(cached.savedAt || 0) < CACHE_TTL_MS) {
            applyPayload(cached.payload);
            if (typeof window.__hideBootLoader === 'function') window.__hideBootLoader();
          }
        }
      } catch (_) {}
    }

    if (STATE.products.length === 0) renderSkeletons();

    fetch('/api/katalog', { method: 'GET', cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data && data.ok) {
          applyPayload(data);
          try {
            localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), payload: data }));
          } catch (_) {}
          if (forceFresh) toast('Data katalog diperbarui.');
        }
      })
      .catch(function () {
        if (STATE.products.length === 0) {
          document.getElementById('catalogGrid').innerHTML = '';
          document.getElementById('emptyState').classList.remove('hidden');
        }
        toast('Gagal memuat data terbaru. Coba muat ulang.');
      })
      .finally(function () {
        refreshBtn.classList.remove('spinning');
        if (typeof window.__hideBootLoader === 'function') window.__hideBootLoader();
      });
  }

  function debounce(fn, wait) {
    var t;
    return function () {
      var ctx = this;
      var args = arguments;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, args); }, wait);
    };
  }

  var onSearchInput = debounce(function (val) {
    STATE.query = val;
    document.getElementById('searchInputDesktop').value = val;
    document.getElementById('searchInputMobile').value = val;
    renderGrid();
  }, 180);

  document.getElementById('searchInputDesktop').addEventListener('input', function () { onSearchInput(this.value); });
  document.getElementById('searchInputMobile').addEventListener('input', function () { onSearchInput(this.value); });
  document.getElementById('sortSelect').addEventListener('change', function () {
    STATE.sort = this.value;
    renderGrid();
  });
  document.getElementById('resetFilterBtn').addEventListener('click', function () {
    STATE.category = 'Semua';
    STATE.query = '';
    STATE.sort = 'default';
    document.getElementById('searchInputDesktop').value = '';
    document.getElementById('searchInputMobile').value = '';
    document.getElementById('sortSelect').value = 'default';
    renderCategories();
    renderGrid();
  });
  document.getElementById('refreshBtn').addEventListener('click', function () { fetchCatalog(true); });

  document.getElementById('categoryBar').addEventListener('click', function (ev) {
    var btn = ev.target.closest('[data-cat]');
    if (!btn) return;
    STATE.category = btn.getAttribute('data-cat');
    renderCategories();
    renderGrid();
  });

  document.getElementById('catalogGrid').addEventListener('click', function (ev) {
    var quick = ev.target.closest('[data-quick-add]');
    if (quick) {
      ev.stopPropagation();
      var qid = quick.getAttribute('data-quick-add');
      var prod = STATE.products.find(function (x) { return x.id === qid; });
      addToCart(prod, '', 1);
      return;
    }
    var card = ev.target.closest('[data-open-prod]');
    if (card) openProductModal(card.getAttribute('data-open-prod'));
  });

  document.getElementById('catalogGrid').addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') {
      var card = ev.target.closest('[data-open-prod]');
      if (card) openProductModal(card.getAttribute('data-open-prod'));
    }
  });

  document.getElementById('modalVariantList').addEventListener('click', function (ev) {
    var chip = ev.target.closest('[data-var]');
    if (!chip) return;
    STATE.selectedVariant = chip.getAttribute('data-var');
    document.querySelectorAll('#modalVariantList .var-chip').forEach(function (c) {
      c.classList.toggle('active', c === chip);
    });
  });

  document.getElementById('modalQtyMinus').addEventListener('click', function () {
    STATE.modalQty = Math.max(1, STATE.modalQty - 1);
    document.getElementById('modalQtyVal').textContent = String(STATE.modalQty);
  });
  document.getElementById('modalQtyPlus').addEventListener('click', function () {
    STATE.modalQty = Math.min(99, STATE.modalQty + 1);
    document.getElementById('modalQtyVal').textContent = String(STATE.modalQty);
  });
  document.getElementById('modalAddCartBtn').addEventListener('click', function () {
    addToCart(STATE.activeProduct, STATE.selectedVariant, STATE.modalQty);
    document.getElementById('productModal').classList.add('hidden');
  });

  document.getElementById('cartOpenBtn').addEventListener('click', function () {
    renderCart();
    document.getElementById('cartDrawerBackdrop').classList.remove('hidden');
  });
  document.getElementById('closeCartBtn').addEventListener('click', function () {
    document.getElementById('cartDrawerBackdrop').classList.add('hidden');
  });
  document.getElementById('cartDrawerBackdrop').addEventListener('click', function (ev) {
    if (ev.target === this) this.classList.add('hidden');
  });

  document.getElementById('cartItemsWrap').addEventListener('click', function (ev) {
    var inc = ev.target.closest('[data-cart-inc]');
    var dec = ev.target.closest('[data-cart-dec]');
    var del = ev.target.closest('[data-cart-del]');
    if (inc) {
      var i = Number(inc.getAttribute('data-cart-inc'));
      if (STATE.cart[i]) STATE.cart[i].qty = Math.min(99, STATE.cart[i].qty + 1);
      saveCart(); renderCart();
    } else if (dec) {
      var j = Number(dec.getAttribute('data-cart-dec'));
      if (STATE.cart[j]) {
        if (STATE.cart[j].qty > 1) STATE.cart[j].qty -= 1;
        else STATE.cart.splice(j, 1);
      }
      saveCart(); renderCart();
    } else if (del) {
      var k = Number(del.getAttribute('data-cart-del'));
      STATE.cart.splice(k, 1);
      saveCart(); renderCart();
    }
  });

  document.getElementById('clearCartBtn').addEventListener('click', function () {
    document.getElementById('confirmModal').classList.remove('hidden');
  });
  document.getElementById('confirmOkBtn').addEventListener('click', function () {
    STATE.cart = [];
    saveCart();
    renderCart();
    document.getElementById('confirmModal').classList.add('hidden');
    toast('Keranjang dikosongkan.');
  });

  document.querySelectorAll('[data-close-modal]').forEach(function (b) {
    b.addEventListener('click', function () {
      var el = document.getElementById(b.getAttribute('data-close-modal'));
      if (el) el.classList.add('hidden');
    });
  });
  document.querySelectorAll('.modal-backdrop').forEach(function (bd) {
    bd.addEventListener('click', function (ev) {
      if (ev.target === bd) bd.classList.add('hidden');
    });
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') {
      document.querySelectorAll('.modal-backdrop:not(.hidden)').forEach(function (m) { m.classList.add('hidden'); });
      document.getElementById('cartDrawerBackdrop').classList.add('hidden');
    }
  });

  document.getElementById('checkoutForm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (STATE.cart.length === 0) return;

    var nama = document.getElementById('chkName').value.trim();
    var wa = document.getElementById('chkWa').value.trim();
    var alamat = document.getElementById('chkAddress').value.trim();
    if (!nama || !wa) {
      toast('Nama lengkap dan nomor WhatsApp wajib diisi.');
      return;
    }

    var btn = document.getElementById('checkoutSubmitBtn');
    var prevLabel = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Memproses Pesanan...';

    var payload = {
      namaPembeli: nama,
      waPembeli: wa,
      alamat: alamat,
      items: STATE.cart.map(function (it) {
        return { id: it.id, nama: it.nama, varian: it.varian, qty: it.qty, harga: it.harga };
      })
    };

    fetch('/api/order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(function (r) { return r.json(); })
      .catch(function () { return { ok: true, orderCode: 'ORD-WA', sheetSaved: false }; })
      .then(function (res) {
        var orderCode = (res && res.orderCode) || 'ORD-WA';
        var totalVal = STATE.cart.reduce(function (s, i) { return s + i.harga * i.qty; }, 0);
        var lines = STATE.cart.map(function (it, idx) {
          return (idx + 1) + '. ' + it.nama + (it.varian ? ' (' + it.varian + ')' : '') + ' x' + it.qty + ' = ' + fmtRp(it.harga * it.qty);
        });
        var msg =
          'Halo ' + STATE.brand.namaBrand + ', saya ingin memesan:\n' +
          'Kode Pesanan: ' + orderCode + '\n' +
          'Nama: ' + nama + '\n' +
          'No. WA: ' + wa + '\n' +
          (alamat ? 'Alamat / Catatan: ' + alamat + '\n' : '') +
          '\nRincian Produk:\n' + lines.join('\n') +
          '\n\nEstimasi Total: ' + fmtRp(totalVal) + '\nMohon informasi ketersediaan dan total akhirnya ya.';

        var targetWa = String(STATE.brand.waToko || '6285883278505').replace(/[^0-9]/g, '');
        var waUrl = 'https://wa.me/' + targetWa + '?text=' + encodeURIComponent(msg);
        window.open(waUrl, '_blank', 'noopener,noreferrer');

        STATE.cart = [];
        saveCart();
        renderCart();
        document.getElementById('cartDrawerBackdrop').classList.add('hidden');
        toast('Pesanan ' + orderCode + ' siap dikirim ke WhatsApp.');
      })
      .finally(function () {
        btn.disabled = false;
        btn.textContent = prevLabel;
      });
  });

  function applyInitialQueryFromUrl() {
    try {
      var params = new URLSearchParams(window.location.search || '');
      var rawQ = params.get('q') || params.get('text') || '';
      if (!rawQ) return;
      var cleaned = String(rawQ).replace(/^web\+zkatalog:\/?\/?/i, '').trim();
      if (!cleaned) return;
      STATE.query = cleaned;
      var dInp = document.getElementById('searchInputDesktop');
      var mInp = document.getElementById('searchInputMobile');
      if (dInp) dInp.value = cleaned;
      if (mInp) mInp.value = cleaned;
    } catch (_) {}
  }

  applyInitialQueryFromUrl();
  renderCart();
  fetchCatalog(false);
})();
