import { Router } from 'express';
import { db } from '../db.js';

const router = Router();

// In-memory sliding window rate limiter: key `${apiKeyId}:${serviceId}` -> array of timestamps
const rateBuckets = new Map();

function checkRateLimit(apiKeyId, serviceId, limitPerMin) {
  const now = Date.now();
  const windowMs = 60_000;
  const bucketKey = `${apiKeyId}:${serviceId}`;
  const list = (rateBuckets.get(bucketKey) || []).filter((ts) => now - ts < windowMs);
  if (list.length >= limitPerMin) {
    rateBuckets.set(bucketKey, list);
    return { allowed: false, remaining: 0 };
  }
  list.push(now);
  rateBuckets.set(bucketKey, list);
  return { allowed: true, remaining: Math.max(0, limitPerMin - list.length) };
}

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || '';
}

router.all('/:slug', async (req, res) => {
  const startedAt = Date.now();
  const { slug } = req.params;
  const clientIp = getClientIp(req);

  const apiKeyHeader = req.headers['x-api-key'] || req.query.api_key;
  if (!apiKeyHeader) {
    return res.status(401).json({
      success: false,
      error: 'API_KEY_MISSING',
      message: 'هدر x-api-key ارسال نشده است'
    });
  }

  const keyRow = db.prepare(`
    SELECT k.*, u.id as u_id, u.is_active as u_active, u.wallet_balance
    FROM api_keys k
    JOIN users u ON u.id = k.user_id
    WHERE k.key_value = ?
  `).get(String(apiKeyHeader));

  if (!keyRow || !keyRow.is_active || !keyRow.u_active) {
    return res.status(401).json({
      success: false,
      error: 'INVALID_API_KEY',
      message: 'کلید API نامعتبر یا غیرفعال است'
    });
  }

  // IP Whitelist check
  if (keyRow.ip_whitelist && keyRow.ip_whitelist.trim() !== '') {
    const allowedIps = keyRow.ip_whitelist.split(',').map((s) => s.trim()).filter(Boolean);
    const normalizedIp = clientIp.replace('::ffff:', '');
    if (!allowedIps.includes(clientIp) && !allowedIps.includes(normalizedIp)) {
      return res.status(403).json({
        success: false,
        error: 'IP_NOT_ALLOWED',
        message: `آی‌پی ${normalizedIp} در لیست مجاز این کلید نیست`
      });
    }
  }

  const service = db.prepare('SELECT * FROM services WHERE slug = ?').get(slug);
  if (!service || !service.is_active) {
    return res.status(404).json({
      success: false,
      error: 'SERVICE_NOT_FOUND',
      message: 'سرویس درخواستی یافت نشد یا غیرفعال است'
    });
  }

  // Rate limit check
  const rl = checkRateLimit(keyRow.id, service.id, service.rate_limit_per_min);
  res.setHeader('X-RateLimit-Limit', String(service.rate_limit_per_min));
  res.setHeader('X-RateLimit-Remaining', String(rl.remaining));

  if (!rl.allowed) {
    return res.status(429).json({
      success: false,
      error: 'RATE_LIMIT_EXCEEDED',
      message: 'تعداد درخواست بیش از سقف مجاز در دقیقه است'
    });
  }

  // Wallet balance pre-check
  if (keyRow.wallet_balance < service.sell_price) {
    return res.status(402).json({
      success: false,
      error: 'INSUFFICIENT_BALANCE',
      message: 'موجودی کیف پول برای فراخوانی این سرویس کافی نیست',
      required: service.sell_price,
      balance: keyRow.wallet_balance
    });
  }

  // Forward to upstream
  let upstreamHeaders = {};
  try {
    upstreamHeaders = JSON.parse(service.upstream_headers || '{}');
  } catch {
    upstreamHeaders = {};
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), service.timeout_ms || 8000);

  let statusCode = 502;
  let responseData = null;
  let rawResponseText = '';
  let errorMessage = '';
  let isSuccess = 0;

  try {
    const method = (service.http_method || req.method || 'POST').toUpperCase();
    const fetchOpts = {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...upstreamHeaders
      },
      signal: controller.signal
    };
    if (method !== 'GET' && method !== 'HEAD') {
      fetchOpts.body = JSON.stringify(req.body || {});
    }

    const upstreamRes = await fetch(service.upstream_url, fetchOpts);
    statusCode = upstreamRes.status;
    rawResponseText = await upstreamRes.text();
    try {
      responseData = JSON.parse(rawResponseText);
    } catch {
      responseData = { raw: rawResponseText };
    }
    isSuccess = statusCode >= 200 && statusCode < 300 ? 1 : 0;
    if (!isSuccess) {
      errorMessage = responseData?.message || `Upstream returned HTTP ${statusCode}`;
    }
  } catch (err) {
    statusCode = err.name === 'AbortError' ? 504 : 502;
    errorMessage = err.name === 'AbortError' ? 'زمان انتظار پاسخ از سرویس بالادستی به پایان رسید' : err.message;
    responseData = { success: false, error: 'UPSTREAM_ERROR', message: errorMessage };
    rawResponseText = JSON.stringify(responseData);
  } finally {
    clearTimeout(timer);
  }

  const latencyMs = Date.now() - startedAt;
  const billedAmount = isSuccess ? service.sell_price : 0;
  const costAmount = isSuccess ? service.cost_price : 0;
  const profitAmount = billedAmount - costAmount;

  let balanceAfter = keyRow.wallet_balance;

  // Atomic billing & logging
  db.exec('BEGIN IMMEDIATE');
  try {
    if (isSuccess && billedAmount > 0) {
      const updated = db.prepare(
        'UPDATE users SET wallet_balance = wallet_balance - ? WHERE id = ? AND wallet_balance >= ?'
      ).run(billedAmount, keyRow.u_id, billedAmount);

      if (updated.changes === 0) {
        db.exec('ROLLBACK');
        return res.status(402).json({
          success: false,
          error: 'INSUFFICIENT_BALANCE',
          message: 'موجودی کیف پول کافی نیست'
        });
      }

      const freshUser = db.prepare('SELECT wallet_balance FROM users WHERE id = ?').get(keyRow.u_id);
      balanceAfter = freshUser.wallet_balance;

      db.prepare(`
        INSERT INTO transactions (user_id, type, amount, balance_after, description, ref_code)
        VALUES (?, 'usage', ?, ?, ?, ?)
      `).run(
        keyRow.u_id,
        -billedAmount,
        balanceAfter,
        `مصرف سرویس ${service.name} (${service.slug})`,
        `GW-${Date.now().toString().slice(-6)}`
      );
    }

    db.prepare('UPDATE api_keys SET last_used_at = datetime(\'now\') WHERE id = ?').run(keyRow.id);

    db.prepare(`
      INSERT INTO api_logs (user_id, api_key_id, service_id, service_slug, request_body, response_body, status_code, latency_ms, billed_amount, cost_amount, profit_amount, client_ip, is_success, error_message)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      keyRow.u_id,
      keyRow.id,
      service.id,
      service.slug,
      JSON.stringify(req.body || {}),
      rawResponseText.slice(0, 4000),
      statusCode,
      latencyMs,
      billedAmount,
      costAmount,
      profitAmount,
      clientIp.replace('::ffff:', ''),
      isSuccess,
      errorMessage
    );

    db.exec('COMMIT');
  } catch (txErr) {
    db.exec('ROLLBACK');
    return res.status(500).json({ success: false, error: 'GATEWAY_DB_ERROR', message: txErr.message });
  }

  res.setHeader('X-Gateway-Latency-Ms', String(latencyMs));
  res.setHeader('X-Gateway-Billed', String(billedAmount));
  res.setHeader('X-Gateway-Balance-After', String(balanceAfter));

  return res.status(statusCode).json({
    gateway: {
      service: service.slug,
      statusCode,
      latencyMs,
      billedTomans: billedAmount,
      balanceAfterTomans: balanceAfter
    },
    data: responseData
  });
});

export default router;
