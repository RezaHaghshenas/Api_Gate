import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import bcrypt from 'bcryptjs';

const dataDir = path.resolve(process.cwd(), 'server', 'data');
fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, 'apigate.db');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initDatabase(port = 4000) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      company TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'customer')) DEFAULT 'customer',
      wallet_balance INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'استعلامی',
      description TEXT NOT NULL DEFAULT '',
      upstream_url TEXT NOT NULL,
      http_method TEXT NOT NULL DEFAULT 'POST',
      upstream_headers TEXT NOT NULL DEFAULT '{}',
      cost_price INTEGER NOT NULL DEFAULT 0,
      sell_price INTEGER NOT NULL DEFAULT 0,
      rate_limit_per_min INTEGER NOT NULL DEFAULT 60,
      timeout_ms INTEGER NOT NULL DEFAULT 8000,
      is_active INTEGER NOT NULL DEFAULT 1,
      sample_request TEXT NOT NULL DEFAULT '{}',
      sample_response TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS api_keys (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      key_value TEXT NOT NULL UNIQUE,
      ip_whitelist TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      last_used_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS api_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      api_key_id INTEGER REFERENCES api_keys(id) ON DELETE SET NULL,
      service_id INTEGER REFERENCES services(id) ON DELETE SET NULL,
      service_slug TEXT NOT NULL,
      request_body TEXT NOT NULL DEFAULT '{}',
      response_body TEXT NOT NULL DEFAULT '{}',
      status_code INTEGER NOT NULL,
      latency_ms INTEGER NOT NULL DEFAULT 0,
      billed_amount INTEGER NOT NULL DEFAULT 0,
      cost_amount INTEGER NOT NULL DEFAULT 0,
      profit_amount INTEGER NOT NULL DEFAULT 0,
      client_ip TEXT NOT NULL DEFAULT '',
      is_success INTEGER NOT NULL DEFAULT 0,
      error_message TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK(type IN ('topup', 'usage', 'admin_adjust')),
      amount INTEGER NOT NULL,
      balance_after INTEGER NOT NULL,
      description TEXT NOT NULL,
      ref_code TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const userCount = db.prepare('SELECT COUNT(*) as cnt FROM users').get().cnt;
  if (userCount === 0) {
    seedDemoData(port);
  }
}

function seedDemoData(port) {
  const adminHash = bcrypt.hashSync('Admin123!', 10);
  const demoHash = bcrypt.hashSync('Demo123!', 10);

  const insertUser = db.prepare(
    'INSERT INTO users (name, email, company, password_hash, role, wallet_balance, is_active) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );

  insertUser.run('مدیر سیستم', 'admin@apigate.ir', 'زیرساخت سوییچ پارس', adminHash, 'admin', 0, 1);
  const c1 = insertUser.run('علی محمدی', 'demo@company.ir', 'فین‌تک نوین‌پرداز', demoHash, 'customer', 2500000, 1);
  const c2 = insertUser.run('سارا کریمی', 'tech@farda.ir', 'هوشمندسازان فردا', demoHash, 'customer', 850000, 1);

  const c1Id = Number(c1.lastInsertRowid);
  const c2Id = Number(c2.lastInsertRowid);

  const insertKey = db.prepare(
    'INSERT INTO api_keys (user_id, name, key_value, ip_whitelist, is_active, last_used_at) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const k1 = insertKey.run(c1Id, 'اپلیکیشن موبایل (Production)', 'ag_live_novin_9f8a7b6c5d4e3f2a1b', '', 1, new Date().toISOString());
  insertKey.run(c1Id, 'محیط تست سرور', 'ag_test_novin_112233445566778899', '', 1, null);
  const k2 = insertKey.run(c2Id, 'سرویس احراز هویت', 'ag_live_farda_778899aabbccddeeff', '', 1, new Date().toISOString());

  const k1Id = Number(k1.lastInsertRowid);
  const k2Id = Number(k2.lastInsertRowid);

  const baseMock = `http://127.0.0.1:${port}/mock-upstream`;
  const services = [
    {
      slug: 'shahkar',
      name: 'استعلام تطابق کدملی و موبایل (شاهکار)',
      category: 'احراز هویت',
      description: 'بررسی مالکیت شماره تلفن همراه با کد ملی متقاضی از طریق سامانه شاهکار',
      upstream_url: `${baseMock}/shahkar`,
      http_method: 'POST',
      upstream_headers: JSON.stringify({ 'X-Provider-Token': 'mock-shahkar-secret' }),
      cost_price: 350,
      sell_price: 600,
      rate_limit_per_min: 120,
      sample_request: JSON.stringify({ nationalCode: '0012345678', mobile: '09123456789' }, null, 2),
      sample_response: JSON.stringify({ matched: true, message: 'شماره موبایل متعلق به کد ملی است', providerRef: 'SH-94821' }, null, 2)
    },
    {
      slug: 'national-id',
      name: 'استعلام هویت و حیات ثبت احوال',
      category: 'احراز هویت',
      description: 'دریافت نام، نام خانوادگی، نام پدر و وضعیت حیات بر اساس کد ملی و تاریخ تولد',
      upstream_url: `${baseMock}/national-id`,
      http_method: 'POST',
      upstream_headers: JSON.stringify({ 'X-Provider-Token': 'mock-sabt-secret' }),
      cost_price: 500,
      sell_price: 850,
      rate_limit_per_min: 90,
      sample_request: JSON.stringify({ nationalCode: '0012345678', birthDate: '1372/05/14' }, null, 2),
      sample_response: JSON.stringify({ firstName: 'رضا', lastName: 'احمدی', fatherName: 'حسین', alive: true }, null, 2)
    },
    {
      slug: 'iban-info',
      name: 'استعلام مشخصات شماره شبا',
      category: 'بانکی و مالی',
      description: 'دریافت نام بانک، وضعیت حساب و نام صاحب حساب از روی شماره شبا (IR)',
      upstream_url: `${baseMock}/iban-info`,
      http_method: 'POST',
      upstream_headers: JSON.stringify({}),
      cost_price: 250,
      sell_price: 450,
      rate_limit_per_min: 150,
      sample_request: JSON.stringify({ iban: 'IR820540102680020817909002' }, null, 2),
      sample_response: JSON.stringify({ bankName: 'بانک پارسیان', accountStatus: 'ACTIVE', ownerName: 'علی محمدی' }, null, 2)
    },
    {
      slug: 'postal-code',
      name: 'استعلام نشانی و کد پستی',
      category: 'مکانی و پستی',
      description: 'دریافت آدرس استاندارد، استان، شهر و پلاک بر اساس کد پستی ۱۰ رقمی',
      upstream_url: `${baseMock}/postal-code`,
      http_method: 'POST',
      upstream_headers: JSON.stringify({}),
      cost_price: 200,
      sell_price: 400,
      rate_limit_per_min: 100,
      sample_request: JSON.stringify({ postalCode: '1991943181' }, null, 2),
      sample_response: JSON.stringify({ province: 'تهران', city: 'تهران', address: 'خیابان ولیعصر، نبش کوچه بهار، پلاک ۱۲' }, null, 2)
    },
    {
      slug: 'card-to-iban',
      name: 'تبدیل شماره کارت به شبا',
      category: 'بانکی و مالی',
      description: 'تبدیل شماره کارت ۱۶ رقمی شتابی به شماره شبا و شماره حساب متناظر',
      upstream_url: `${baseMock}/card-to-iban`,
      http_method: 'POST',
      upstream_headers: JSON.stringify({}),
      cost_price: 300,
      sell_price: 550,
      rate_limit_per_min: 120,
      sample_request: JSON.stringify({ cardNumber: '6221061234567890' }, null, 2),
      sample_response: JSON.stringify({ iban: 'IR820540102680020817909002', bankName: 'بانک پارسیان' }, null, 2)
    }
  ];

  const insertService = db.prepare(`
    INSERT INTO services (slug, name, category, description, upstream_url, http_method, upstream_headers, cost_price, sell_price, rate_limit_per_min, sample_request, sample_response)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const serviceIds = {};
  for (const s of services) {
    const res = insertService.run(
      s.slug, s.name, s.category, s.description, s.upstream_url, s.http_method,
      s.upstream_headers, s.cost_price, s.sell_price, s.rate_limit_per_min,
      s.sample_request, s.sample_response
    );
    serviceIds[s.slug] = Number(res.lastInsertRowid);
  }

  // Seed initial topup transactions
  const insertTx = db.prepare(
    'INSERT INTO transactions (user_id, type, amount, balance_after, description, ref_code, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  insertTx.run(c1Id, 'topup', 3000000, 3000000, 'شارژ اولیه کیف پول (درگاه زرین‌پال)', 'ZP-884120', daysAgo(6));
  insertTx.run(c2Id, 'topup', 1000000, 1000000, 'شارژ اولیه کیف پول (درگاه زیبال)', 'ZB-512094', daysAgo(5));

  // Seed sample API logs over the past 6 days
  const insertLog = db.prepare(`
    INSERT INTO api_logs (user_id, api_key_id, service_id, service_slug, request_body, response_body, status_code, latency_ms, billed_amount, cost_amount, profit_amount, client_ip, is_success, error_message, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const sampleCalls = [
    { u: c1Id, k: k1Id, s: 'shahkar', code: 200, lat: 142, ok: 1, d: 5 },
    { u: c1Id, k: k1Id, s: 'national-id', code: 200, lat: 210, ok: 1, d: 4 },
    { u: c1Id, k: k1Id, s: 'iban-info', code: 200, lat: 95, ok: 1, d: 4 },
    { u: c1Id, k: k1Id, s: 'shahkar', code: 200, lat: 130, ok: 1, d: 3 },
    { u: c1Id, k: k1Id, s: 'postal-code', code: 200, lat: 118, ok: 1, d: 2 },
    { u: c1Id, k: k1Id, s: 'shahkar', code: 502, lat: 410, ok: 0, d: 2 },
    { u: c1Id, k: k1Id, s: 'card-to-iban', code: 200, lat: 164, ok: 1, d: 1 },
    { u: c1Id, k: k1Id, s: 'national-id', code: 200, lat: 195, ok: 1, d: 0 },
    { u: c2Id, k: k2Id, s: 'shahkar', code: 200, lat: 155, ok: 1, d: 3 },
    { u: c2Id, k: k2Id, s: 'iban-info', code: 200, lat: 112, ok: 1, d: 1 }
  ];

  for (const call of sampleCalls) {
    const svc = services.find((x) => x.slug === call.s);
    const billed = call.ok ? svc.sell_price : 0;
    const cost = call.ok ? svc.cost_price : 0;
    const profit = billed - cost;
    insertLog.run(
      call.u, call.k, serviceIds[call.s], call.s,
      svc.sample_request,
      call.ok ? svc.sample_response : JSON.stringify({ error: 'Upstream timeout' }),
      call.code, call.lat, billed, cost, profit, '185.120.22.14', call.ok,
      call.ok ? '' : 'Upstream service unavailable',
      daysAgo(call.d)
    );
  }
}

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().replace('T', ' ').slice(0, 19);
}
