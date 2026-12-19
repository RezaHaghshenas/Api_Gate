import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { db } from '../db.js';
import { signToken, requireAuth } from '../middleware/auth.js';

const router = Router();

router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'ایمیل و رمز عبور الزامی است' });
  }
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email).trim().toLowerCase());
  if (!user || !bcrypt.compareSync(String(password), user.password_hash)) {
    return res.status(401).json({ error: 'ایمیل یا رمز عبور اشتباه است' });
  }
  if (!user.is_active) {
    return res.status(403).json({ error: 'حساب کاربری شما غیرفعال شده است' });
  }

  const token = signToken(user);
  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      company: user.company,
      role: user.role,
      wallet_balance: user.wallet_balance
    }
  });
});

router.post('/register', (req, res) => {
  const { name, email, company, password } = req.body || {};
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'نام، ایمیل و رمز عبور الزامی است' });
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    return res.status(409).json({ error: 'این ایمیل قبلاً ثبت شده است' });
  }

  const hash = bcrypt.hashSync(String(password), 10);
  const welcomeBonus = 100000; // 100,000 Tomans free test credit
  const result = db.prepare(
    'INSERT INTO users (name, email, company, password_hash, role, wallet_balance, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)'
  ).run(String(name).trim(), normalizedEmail, String(company || '').trim(), hash, 'customer', welcomeBonus);

  const userId = Number(result.lastInsertRowid);
  const defaultKey = `ag_live_${crypto.randomBytes(12).toString('hex')}`;
  db.prepare('INSERT INTO api_keys (user_id, name, key_value) VALUES (?, ?, ?)').run(userId, 'کلید پیش‌فرض', defaultKey);
  db.prepare(
    'INSERT INTO transactions (user_id, type, amount, balance_after, description, ref_code) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(userId, 'topup', welcomeBonus, welcomeBonus, 'اعتبار هدیه تست اولیه', 'BONUS-WELCOME');

  const user = db.prepare('SELECT id, name, email, company, role, wallet_balance FROM users WHERE id = ?').get(userId);
  const token = signToken(user);
  res.status(201).json({ token, user });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

export default router;
