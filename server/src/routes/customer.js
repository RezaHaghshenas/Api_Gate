import { Router } from 'express';
import crypto from 'node:crypto';
import { db } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/dashboard', (req, res) => {
  const userId = req.user.id;
  const stats = db.prepare(`
    SELECT
      COUNT(*) as totalCalls,
      COALESCE(SUM(CASE WHEN is_success = 1 THEN 1 ELSE 0 END), 0) as successCalls,
      COALESCE(SUM(billed_amount), 0) as totalSpent,
      COALESCE(ROUND(AVG(latency_ms)), 0) as avgLatency
    FROM api_logs
    WHERE user_id = ?
  `).get(userId);

  const daily = db.prepare(`
    SELECT
      substr(created_at, 1, 10) as day,
      COUNT(*) as calls,
      COALESCE(SUM(billed_amount), 0) as spent
    FROM api_logs
    WHERE user_id = ? AND created_at >= datetime('now', '-7 days')
    GROUP BY substr(created_at, 1, 10)
    ORDER BY day ASC
  `).all(userId);

  const byService = db.prepare(`
    SELECT service_slug as slug, COUNT(*) as calls, COALESCE(SUM(billed_amount), 0) as spent
    FROM api_logs
    WHERE user_id = ?
    GROUP BY service_slug
    ORDER BY calls DESC
    LIMIT 6
  `).all(userId);

  const activeKeys = db.prepare('SELECT COUNT(*) as cnt FROM api_keys WHERE user_id = ? AND is_active = 1').get(userId).cnt;

  res.json({
    walletBalance: req.user.wallet_balance,
    activeKeys,
    ...stats,
    daily,
    byService
  });
});

router.get('/services', (req, res) => {
  const rows = db.prepare(`
    SELECT id, slug, name, category, description, http_method, sell_price, rate_limit_per_min, sample_request, sample_response
    FROM services
    WHERE is_active = 1
    ORDER BY id ASC
  `).all();
  res.json({ services: rows });
});

router.get('/keys', (req, res) => {
  const keys = db.prepare(
    'SELECT id, name, key_value, ip_whitelist, is_active, last_used_at, created_at FROM api_keys WHERE user_id = ? ORDER BY id DESC'
  ).all(req.user.id);
  res.json({ keys });
});

router.post('/keys', (req, res) => {
  const { name, ip_whitelist } = req.body || {};
  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: 'نام کلید الزامی است' });
  }
  const keyValue = `ag_live_${crypto.randomBytes(14).toString('hex')}`;
  const result = db.prepare(
    'INSERT INTO api_keys (user_id, name, key_value, ip_whitelist, is_active) VALUES (?, ?, ?, ?, 1)'
  ).run(req.user.id, String(name).trim(), keyValue, String(ip_whitelist || '').trim());

  const created = db.prepare('SELECT * FROM api_keys WHERE id = ?').get(Number(result.lastInsertRowid));
  res.status(201).json({ key: created });
});

router.patch('/keys/:id', (req, res) => {
  const keyId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM api_keys WHERE id = ? AND user_id = ?').get(keyId, req.user.id);
  if (!existing) {
    return res.status(404).json({ error: 'کلید یافت نشد' });
  }
  const { is_active, ip_whitelist, name } = req.body || {};
  db.prepare(
    'UPDATE api_keys SET is_active = ?, ip_whitelist = ?, name = ? WHERE id = ?'
  ).run(
    is_active !== undefined ? (is_active ? 1 : 0) : existing.is_active,
    ip_whitelist !== undefined ? String(ip_whitelist).trim() : existing.ip_whitelist,
    name !== undefined ? String(name).trim() : existing.name,
    keyId
  );
  const updated = db.prepare('SELECT * FROM api_keys WHERE id = ?').get(keyId);
  res.json({ key: updated });
});

router.delete('/keys/:id', (req, res) => {
  const keyId = Number(req.params.id);
  const resDel = db.prepare('DELETE FROM api_keys WHERE id = ? AND user_id = ?').run(keyId, req.user.id);
  if (resDel.changes === 0) {
    return res.status(404).json({ error: 'کلید یافت نشد' });
  }
  res.json({ deleted: true });
});

router.get('/logs', (req, res) => {
  const logs = db.prepare(`
    SELECT id, service_slug, request_body, response_body, status_code, latency_ms, billed_amount, client_ip, is_success, error_message, created_at
    FROM api_logs
    WHERE user_id = ?
    ORDER BY id DESC
    LIMIT 100
  `).all(req.user.id);
  res.json({ logs });
});

router.get('/transactions', (req, res) => {
  const transactions = db.prepare(
    'SELECT * FROM transactions WHERE user_id = ? ORDER BY id DESC LIMIT 100'
  ).all(req.user.id);
  res.json({ transactions, walletBalance: req.user.wallet_balance });
});

router.post('/wallet/topup', (req, res) => {
  const amount = Number(req.body?.amount || 0);
  const gatewayName = String(req.body?.gateway || 'زرین‌پال');
  if (!Number.isFinite(amount) || amount < 10000) {
    return res.status(400).json({ error: 'حداقل مبلغ شارژ ۱۰,۰۰۰ تومان است' });
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('UPDATE users SET wallet_balance = wallet_balance + ? WHERE id = ?').run(amount, req.user.id);
    const updatedUser = db.prepare('SELECT wallet_balance FROM users WHERE id = ?').get(req.user.id);
    const refCode = `PAY-${Math.floor(100000 + Math.random() * 900000)}`;
    db.prepare(
      'INSERT INTO transactions (user_id, type, amount, balance_after, description, ref_code) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(req.user.id, 'topup', amount, updatedUser.wallet_balance, `شارژ آنلاین کیف پول (${gatewayName})`, refCode);
    db.exec('COMMIT');

    res.json({
      success: true,
      walletBalance: updatedUser.wallet_balance,
      refCode
    });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: err.message });
  }
});

export default router;
