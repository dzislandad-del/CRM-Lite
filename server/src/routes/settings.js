const express = require('express');
const prisma = require('../lib/prisma');
const { testConnection } = require('../services/smtp');
const router = express.Router();

const ALLOWED_FIELDS = [
  'smtpHost', 'smtpPort', 'smtpUser', 'smtpPass', 'smtpSecure',
  'fromName', 'fromEmail', 'emailSignature',
  'sheetsUrl', 'sheetsTabName', 'sheetsServiceAccountB64',
  'dailyLimit', 'hourlyLimit', 'delayBetweenMs', 'timezone',
];

function filterBody(body) {
  const filtered = {};
  for (const key of ALLOWED_FIELDS) {
    if (key in body) filtered[key] = body[key];
  }
  return filtered;
}

// GET /api/settings
router.get('/', async (req, res, next) => {
  try {
    let settings = await prisma.settings.findUnique({ where: { id: 'singleton' } });
    if (!settings) {
      settings = await prisma.settings.create({ data: { id: 'singleton' } });
    }
    const { smtpPass, sheetsServiceAccountB64, ...safe } = settings;
    res.json({
      ...safe,
      smtpPassSet: !!smtpPass,
      sheetsConnected: !!sheetsServiceAccountB64,
    });
  } catch (err) { next(err); }
});

// PATCH /api/settings
router.patch('/', async (req, res, next) => {
  try {
    const data = filterBody(req.body);
    const settings = await prisma.settings.upsert({
      where: { id: 'singleton' },
      update: data,
      create: { id: 'singleton', ...data },
    });
    const { smtpPass, sheetsServiceAccountB64, ...safe } = settings;
    res.json({ ...safe, smtpPassSet: !!smtpPass, sheetsConnected: !!sheetsServiceAccountB64 });
  } catch (err) { next(err); }
});

// POST /api/settings/test-smtp
router.post('/test-smtp', async (req, res, next) => {
  try {
    await testConnection(req.body);
    res.json({ success: true, message: 'SMTP connection successful' });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

module.exports = router;
