const express = require('express');
const prisma = require('../lib/prisma');
const router = express.Router();

// GET /api/analytics/overview
router.get('/overview', async (req, res, next) => {
  try {
    const [
      totalLeads,
      totalCampaigns,
      totalSent,
      totalOpened,
      totalClicked,
      totalUnsubscribed,
    ] = await Promise.all([
      prisma.lead.count(),
      prisma.campaign.count(),
      prisma.emailSent.count(),
      prisma.emailSent.count({ where: { status: { in: ['OPENED', 'CLICKED'] } } }),
      prisma.emailSent.count({ where: { status: 'CLICKED' } }),
      prisma.lead.count({ where: { status: 'UNSUBSCRIBED' } }),
    ]);

    res.json({
      totalLeads,
      totalCampaigns,
      totalSent,
      totalOpened,
      totalClicked,
      totalUnsubscribed,
      openRate: totalSent ? Math.round((totalOpened / totalSent) * 100) : 0,
      clickRate: totalSent ? Math.round((totalClicked / totalSent) * 100) : 0,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/analytics/campaigns — per-campaign stats
router.get('/campaigns', async (req, res, next) => {
  try {
    const campaigns = await prisma.campaign.findMany({
      where: { status: { in: ['SENDING', 'COMPLETED'] } },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    const stats = await Promise.all(campaigns.map(async (c) => {
      const emails = await prisma.emailSent.findMany({ where: { campaignId: c.id } });
      const sent = emails.length;
      const opened = emails.filter(e => ['OPENED', 'CLICKED'].includes(e.status)).length;
      const clicked = emails.filter(e => e.status === 'CLICKED').length;
      return {
        id: c.id,
        name: c.name,
        sent,
        opened,
        clicked,
        openRate: sent ? Math.round((opened / sent) * 100) : 0,
        clickRate: sent ? Math.round((clicked / sent) * 100) : 0,
        createdAt: c.createdAt,
      };
    }));

    res.json(stats);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
