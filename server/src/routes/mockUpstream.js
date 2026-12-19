import { Router } from 'express';

const router = Router();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

router.post('/shahkar', async (req, res) => {
  await sleep(90 + Math.floor(Math.random() * 80));
  const { nationalCode, mobile } = req.body || {};
  if (!nationalCode || !mobile) {
    return res.status(400).json({ matched: false, message: 'nationalCode و mobile الزامی هستند' });
  }
  const matched = String(nationalCode).length === 10 && String(mobile).startsWith('09');
  res.json({
    matched,
    nationalCode,
    mobile,
    message: matched ? 'شماره موبایل متعلق به کد ملی است' : 'عدم تطابق کد ملی و شماره موبایل',
    providerRef: `SH-${Math.floor(10000 + Math.random() * 90000)}`
  });
});

router.post('/national-id', async (req, res) => {
  await sleep(110 + Math.floor(Math.random() * 90));
  const { nationalCode, birthDate } = req.body || {};
  if (!nationalCode) {
    return res.status(400).json({ message: 'nationalCode الزامی است' });
  }
  res.json({
    nationalCode,
    birthDate: birthDate || '1372/05/14',
    firstName: 'رضا',
    lastName: 'احمدی',
    fatherName: 'حسین',
    alive: true,
    gender: 'مرد',
    providerRef: `SABT-${Math.floor(10000 + Math.random() * 90000)}`
  });
});

router.post('/iban-info', async (req, res) => {
  await sleep(70 + Math.floor(Math.random() * 60));
  const { iban } = req.body || {};
  if (!iban || !String(iban).toUpperCase().startsWith('IR')) {
    return res.status(400).json({ message: 'شماره شبا باید با IR شروع شود' });
  }
  res.json({
    iban: String(iban).toUpperCase(),
    bankName: 'بانک پارسیان',
    bankCode: '054',
    accountStatus: 'ACTIVE',
    ownerName: 'علی محمدی',
    providerRef: `IB-${Math.floor(10000 + Math.random() * 90000)}`
  });
});

router.post('/postal-code', async (req, res) => {
  await sleep(60 + Math.floor(Math.random() * 70));
  const { postalCode } = req.body || {};
  if (!postalCode || String(postalCode).length !== 10) {
    return res.status(400).json({ message: 'کد پستی باید ۱۰ رقم باشد' });
  }
  res.json({
    postalCode,
    province: 'تهران',
    city: 'تهران',
    district: 'منطقه ۳',
    address: 'خیابان ولیعصر، نبش کوچه بهار، پلاک ۱۲، واحد ۴',
    providerRef: `PC-${Math.floor(10000 + Math.random() * 90000)}`
  });
});

router.post('/card-to-iban', async (req, res) => {
  await sleep(85 + Math.floor(Math.random() * 65));
  const { cardNumber } = req.body || {};
  if (!cardNumber || String(cardNumber).length !== 16) {
    return res.status(400).json({ message: 'شماره کارت باید ۱۶ رقم باشد' });
  }
  res.json({
    cardNumber,
    iban: 'IR820540102680020817909002',
    accountNumber: '020817909002',
    bankName: 'بانک پارسیان',
    ownerName: 'علی محمدی',
    providerRef: `CTI-${Math.floor(10000 + Math.random() * 90000)}`
  });
});

export default router;
