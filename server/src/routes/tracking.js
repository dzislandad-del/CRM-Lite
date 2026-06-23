const express = require('express');
const prisma = require('../lib/prisma');

const router = express.Router();

// GET /api/track/open/:pixelId — open tracking pixel (public)
router.get('/open/:pixelId', async (req, res) => {
  try {
    const emailSent = await prisma.emailSent.findUnique({
      where: { trackingPixelId: req.params.pixelId },
    });

    if (emailSent && emailSent.status === 'SENT') {
      await prisma.emailSent.update({
        where: { id: emailSent.id },
        data: { status: 'OPENED', openedAt: new Date() },
      });

      await prisma.emailEvent.create({
        data: {
          emailSentId: emailSent.id,
          type: 'OPENED',
          metadata: {
            userAgent: req.headers['user-agent'],
            ip: req.ip,
          },
        },
      });

      // Update lead status
      await prisma.lead.update({
        where: { id: emailSent.leadId },
        data: { status: 'OPENED' },
      });
    }
  } catch (_) {
    // Silently ignore — never break the email client
  }

  // Return 1x1 transparent GIF
  const pixel = Buffer.from(
    'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
    'base64'
  );
  res.set({
    'Content-Type': 'image/gif',
    'Content-Length': pixel.length,
    'Cache-Control': 'no-store, no-cache, must-revalidate',
  });
  res.end(pixel);
});

// GET /api/track/click/:emailSentId?url=... — click tracking redirect (public)
router.get('/click/:emailSentId', async (req, res) => {
  const { url } = req.query;
  if (!url) return res.status(400).send('Missing url');

  try {
    const emailSent = await prisma.emailSent.findUnique({
      where: { id: req.params.emailSentId },
    });

    if (emailSent) {
      await prisma.emailSent.update({
        where: { id: emailSent.id },
        data: {
          status: 'CLICKED',
          clickedAt: emailSent.clickedAt || new Date(),
        },
      });

      await prisma.emailEvent.create({
        data: {
          emailSentId: emailSent.id,
          type: 'CLICKED',
          metadata: { url, userAgent: req.headers['user-agent'], ip: req.ip },
        },
      });

      await prisma.lead.update({
        where: { id: emailSent.leadId },
        data: { status: 'CLICKED' },
      });
    }
  } catch (_) {}

  res.redirect(url);
});

// GET /api/track/unsubscribe/:emailSentId — unsubscribe (public)
router.get('/unsubscribe/:emailSentId', async (req, res) => {
  try {
    const emailSent = await prisma.emailSent.findUnique({
      where: { id: req.params.emailSentId },
      include: { lead: true },
    });

    if (emailSent) {
      await prisma.unsubscribe.upsert({
        where: { email: emailSent.lead.email },
        update: {},
        create: {
          email: emailSent.lead.email,
          campaignId: emailSent.campaignId,
        },
      });

      await prisma.lead.update({
        where: { id: emailSent.leadId },
        data: { status: 'UNSUBSCRIBED' },
      });

      await prisma.emailEvent.create({
        data: { emailSentId: emailSent.id, type: 'UNSUBSCRIBED' },
      });
    }
  } catch (_) {}

  res.send(`<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>Отписка</title></head>
<body style="font-family:sans-serif;text-align:center;padding:60px 20px;color:#333">
  <h2>Вы отписались от рассылки</h2>
  <p>Ваш email удалён из списка рассылки.</p>
</body>
</html>`);
});

module.exports = router;
