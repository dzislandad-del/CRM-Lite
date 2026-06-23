const express = require('express');
const prisma = require('../lib/prisma');
const { enqueueCampaign } = require('../jobs/emailQueue');
const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const campaigns = await prisma.campaign.findMany({
      orderBy: { createdAt: 'desc' },
      include: { template: { select: { name: true } }, segment: { select: { name: true } } },
    });
    res.json(campaigns);
  } catch (err) { next(err); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const c = await prisma.campaign.findUnique({
      where: { id: req.params.id },
      include: {
        template: true,
        segment: true,
        emailsSent: {
          orderBy: { sentAt: 'desc' },
          take: 100,
          include: { lead: { select: { email: true, firstName: true, lastName: true } } },
        },
      },
    });
    if (!c) return res.status(404).json({ error: 'Not found' });
    res.json(c);
  } catch (err) { next(err); }
});

router.post('/', async (req, res, next) => {
  try {
    const campaign = await prisma.campaign.create({ data: req.body });
    res.status(201).json(campaign);
  } catch (err) { next(err); }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const campaign = await prisma.campaign.update({ where: { id: req.params.id }, data: req.body });
    res.json(campaign);
  } catch (err) { next(err); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await prisma.campaign.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err) { next(err); }
});

// POST /api/campaigns/:id/send — start sending
router.post('/:id/send', async (req, res, next) => {
  try {
    const count = await enqueueCampaign(req.params.id);
    res.json({ success: true, enqueued: count });
  } catch (err) { next(err); }
});

// POST /api/campaigns/:id/pause
router.post('/:id/pause', async (req, res, next) => {
  try {
    await prisma.campaign.update({
      where: { id: req.params.id },
      data: { status: 'PAUSED' },
    });
    res.json({ success: true });
  } catch (err) { next(err); }
});

// GET /api/campaigns/:id/stats
router.get('/:id/stats', async (req, res, next) => {
  try {
    const emails = await prisma.emailSent.findMany({
      where: { campaignId: req.params.id },
    });
    const total = emails.length;
    const opened = emails.filter(e => e.status === 'OPENED' || e.status === 'CLICKED').length;
    const clicked = emails.filter(e => e.status === 'CLICKED').length;
    const bounced = emails.filter(e => e.status === 'BOUNCED').length;

    res.json({
      total,
      opened,
      clicked,
      bounced,
      openRate: total ? Math.round((opened / total) * 100) : 0,
      clickRate: total ? Math.round((clicked / total) * 100) : 0,
      bounceRate: total ? Math.round((bounced / total) * 100) : 0,
    });
  } catch (err) { next(err); }
});

module.exports = router;
