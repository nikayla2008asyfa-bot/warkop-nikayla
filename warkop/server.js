const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASS || 'warkop123';
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');

fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(ORDERS_FILE)) fs.writeFileSync(ORDERS_FILE, '[]');

const getMenu = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'menu.json'), 'utf8'));
const getOrders = () => JSON.parse(fs.readFileSync(ORDERS_FILE, 'utf8'));

function auth(req, res, next) {
  const h = req.headers.authorization || '';
  const [u, p] = Buffer.from(h.replace('Basic ', ''), 'base64').toString().split(':');
  if (u === ADMIN_USER && p === ADMIN_PASS) return next();
  res.set('WWW-Authenticate', 'Basic realm="Admin Warkop"');
  res.status(401).send('Login admin diperlukan');
}

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/health', (req, res) => res.send('ok'));
app.get('/api/menu', (req, res) => res.json(getMenu()));

app.post('/api/orders', (req, res) => {
  const { nama, meja, items } = req.body || {};
  if (!nama || typeof nama !== 'string' || !meja || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Nama, nomor meja, dan pesanan wajib diisi' });
  }
  const menu = getMenu();
  const detail = [];
  let total = 0;
  for (const it of items) {
    const m = menu.find((x) => x.id === Number(it.id));
    const qty = Math.floor(Number(it.qty));
    if (!m || !(qty > 0) || qty > 99) continue;
    detail.push({ nama: m.nama, harga: m.harga, qty, jumlah: m.harga * qty });
    total += m.harga * qty;
  }
  if (detail.length === 0) return res.status(400).json({ error: 'Pesanan tidak valid' });
  const order = {
    id: Date.now(),
    waktu: new Date().toISOString(),
    nama: nama.trim().slice(0, 50),
    meja: String(meja).trim().slice(0, 10),
    items: detail,
    total,
  };
  const orders = getOrders();
  orders.push(order);
  fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2));
  res.json({ ok: true, order });
});

app.get('/api/orders', auth, (req, res) => res.json(getOrders().reverse()));
app.get('/admin', auth, (req, res) => res.sendFile(path.join(__dirname, 'admin.html')));

app.listen(PORT, '0.0.0.0', () => console.log('Warkop RJ jalan di port ' + PORT));
