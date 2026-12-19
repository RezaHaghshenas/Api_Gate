import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireAdmin);

router.get('/dashboard', (req, res) => {
  const kpis = db.prepare(`
    SELECT
      COUNT(*) as totalCalls,
      COALESCE(SUM(CASE WHEN is_success = 1 THEN 1 ELSE 0 END), 0) as successCalls,
      COALESCE(SUM(billed_amount), 0) as totalRevenue,
      COALESCE(SUM(cost_amount), 0) as totalCost,
      COALESCE(SUM(profit_amount), 0) as netProfit,
      COALESCE(ROUND(AVG(latency_ms)), 0) as avgLatency
    FROM api_logs
  `).get();

  const customersCount = db.prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'customer'").get().cnt;
  const servicesCount = db.prepare('SELECT COUNT(*) as cnt FROM services WHERE is_active = 1').get().cnt;

  const daily = db.prepare(`
    SELECT
      substr(created_at, 1, 10) as day,
      COUNT(*) as calls,
      COALESCE(SUM(billed_amount), 0) as revenue,
      COALESCE(SUM(profit_amount), 0) as profit
    FROM api_logs
    WHERE created_at >= datetime('now', '-7 days')
    GROUP BY substr(created_at, 1, 10)
    ORDER BY day ASC
  `).all();

  const topServices = db.prepare(`
    SELECT service_slug as slug, COUNT(*) as calls, COALESCE(SUM(billed_amount), 0) as revenue, COALESCE(SUM(profit_amount), 0) as profit
    FROM api_logs
    GROUP BY service_slug
    ORDER BY calls DESC
    LIMIT 6
  `).all();

  res.json({
    ...kpis,
    customersCount,
    servicesCount,
    daily,
    topServices
  });
});

router.get('/services', (req, res) => {
  const services = db.prepare('SELECT * FROM services ORDER BY id ASC').all();
  res.json({ services });
});

router.post('/services', (req, res) => {
  const {
    slug, name, category, description, upstream_url, http_method,
    upstream_headers, cost_price, sell_price, rate_limit_per_min,
    timeout_ms, sample_request, sample_response
  } = req.body || {};

  if (!slug || !name || !upstream_url) {
    return res.status(400).json({ error: 'اسلاگ، نام سرویس و آدرس بالادستی الزامی است' });
  }

  try {
    const resIns = db.prepare(`
      INSERT INTO services (slug, name, category, description, upstream_url, http_method, upstream_headers, cost_price, sell_price, rate_limit_per_min, timeout_ms, is_active, sample_request, sample_response)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `).run(
      String(slug).trim().toLowerCase(),
      String(name).trim(),
      String(category || 'عمومی').trim(),
      String(description || '').trim(),
      String(upstream_url).trim(),
      String(http_method || 'POST').toUpperCase(),
      typeof upstream_headers === 'string' ? upstream_headers : JSON.stringify(upstream_headers || {}),
      Number(cost_price || 0),
      Number(sell_price || 0),
      Number(rate_limit_per_min || 60),
      Number(timeout_ms || 8000),
      typeof sample_request === 'string' ? sample_request : JSON.stringify(sample_request || {}, null, 2),
      typeof sample_response === 'string' ? sample_response : JSON.stringify(sample_response || {}, null, 2)
    );
    const created = db.prepare('SELECT * FROM services WHERE id = ?').get(Number(resIns.lastInsertRowid));
    res.status(201).json({ service: created });
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      return res.status(409).json({ error: 'سرویس با این اسلاگ قبلاً ثبت شده است' });
    }
    res.status(500).json({ error: err.message });
  }
});

router.put('/services/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM services WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'سرویس یافت نشد' });
  }
  const b = req.body || {};
  db.prepare(`
    UPDATE services SET
      name = ?, category = ?, description = ?, upstream_url = ?, http_method = ?,
      upstream_headers = ?, cost_price = ?, sell_price = ?, rate_limit_per_min = ?,
      timeout_ms = ?, is_active = ?, sample_request = ?, sample_response = ?
    WHERE id = ?
  `).run(
    b.name ?? existing.name,
    b.category ?? existing.category,
    b.description ?? existing.description,
    b.upstream_url ?? existing.upstream_url,
    (b.http_method ?? existing.http_method).toUpperCase(),
    b.upstream_headers !== undefined ? (typeof b.upstream_headers === 'string' ? b.upstream_headers : JSON.stringify(b.upstream_headers)) : existing.upstream_headers,
    b.cost_price !== undefined ? Number(b.cost_price) : existing.cost_price,
    b.sell_price !== undefined ? Number(b.sell_price) : existing.sell_price,
    b.rate_limit_per_min !== undefined ? Number(b.rate_limit_per_min) : existing.rate_limit_per_min,
    b.timeout_ms !== undefined ? Number(b.timeout_ms) : existing.timeout_ms,
    b.is_active !== undefined ? (b.is_active ? 1 : 0) : existing.is_active,
    b.sample_request ?? existing.sample_request,
    b.sample_response ?? existing.sample_response,
    id
  );
  const updated = db.prepare('SELECT * FROM services WHERE id = ?').get(id);
  res.json({ service: updated });
});

router.delete('/services/:id', (req, res) => {
  const id = Number(req.params.id);
  const del = db.prepare('DELETE FROM services WHERE id = ?').run(id);
  if (del.changes === 0) return res.status(404).json({ error: 'سرویس یافت نشد' });
  res.json({ deleted: true });
});

router.get('/customers', (req, res) => {
  const customers = db.prepare(`
    SELECT
      u.id, u.name, u.email, u.company, u.wallet_balance, u.is_active, u.created_at,
      (SELECT COUNT(*) FROM api_logs l WHERE l.user_id = u.id) as total_calls,
      (SELECT COALESCE(SUM(billed_amount), 0) FROM api_logs l WHERE l.user_id = u.id) as total_spent
    FROM users u
    WHERE u.role = 'customer'
    ORDER BY u.id DESC
  `).all();
  res.json({ customers });
});

router.patch('/customers/:id/toggle', (req, res) => {
  const id = Number(req.params.id);
  const user = db.prepare("SELECT * FROM users WHERE id = ? AND role = 'customer'").get(id);
  if (!user) return res.status(404).json({ error: 'مشتری یافت نشد' });
  const nextActive = user.is_active ? 0 : 1;
  db.prepare('UPDATE users SET is_active = ? WHERE id = ?').run(nextActive, id);
  res.json({ id, is_active: nextActive });
});

router.post('/customers/:id/wallet', (req, res) => {
  const id = Number(req.params.id);
  const amount = Number(req.body?.amount || 0);
  const description = String(req.body?.description || 'تعدیل دستی اعتبار توسط مدیر');
  if (!Number.isFinite(amount) || amount === 0) {
    return res.status(400).json({ error: 'مبلغ معتبر نیست' });
  }
  const user = db.prepare("SELECT * FROM users WHERE id = ? AND role = 'customer'").get(id);
  if (!user) return res.status(404).json({ error: 'مشتری یافت نشد' });

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('UPDATE users SET wallet_balance = wallet_balance + ? WHERE id = ?').run(amount, id);
    const updated = db.prepare('SELECT wallet_balance FROM users WHERE id = ?').get(id);
    db.prepare(
      'INSERT INTO transactions (user_id, type, amount, balance_after, description, ref_code) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(id, 'admin_adjust', amount, updated.wallet_balance, description, `ADM-${Date.now().toString().slice(-6)}`);
    db.exec('COMMIT');
    res.json({ wallet_balance: updated.wallet_balance });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: err.message });
  }
});

router.get('/logs', (req, res) => {
  const logs = db.prepare(`
    SELECT l.*, u.name as user_name, u.company as user_company
    FROM api_logs l
    JOIN users u ON u.id = l.user_id
    ORDER BY l.id DESC
    LIMIT 150
  `).all();
  res.json({ logs });
});

export default router;
