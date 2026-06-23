const express = require('express');
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { sendEmail, interpolate } = require('../services/smtp');

const router = express.Router();

// GET /api/leads — list with filters, pagination, search
router.get('/', async (req, res, next) => {
  try {
    const { search, status, tags, industry, createdDaysAgo, page = 1, limit = 50, sortBy = 'createdAt', sortDir = 'desc' } = req.query;

    const where = {};

    if (search) {
      where.OR = [
        { email: { contains: search, mode: 'insensitive' } },
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { company: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (status) where.status = { in: status.split(',') };
    if (industry) where.industry = { in: industry.split(',') };
    if (tags) {
      where.tags = { some: { tagId: { in: tags.split(',') } } };
    }
    if (createdDaysAgo) {
      where.createdAt = { gte: new Date(Date.now() - parseInt(createdDaysAgo) * 86400000) };
    }

    if (req.query.all === 'true') {
      const rows = await prisma.lead.findMany({ where, select: { id: true }, orderBy: { [sortBy]: sortDir } });
      return res.json({ ids: rows.map(r => r.id) });
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [leads, total] = await Promise.all([
      prisma.lead.findMany({
        where,
        skip,
        take: parseInt(limit),
        orderBy: { [sortBy]: sortDir },
        include: {
          tags: { include: { tag: true } },
          _count: { select: { emailsSent: true } },
        },
      }),
      prisma.lead.count({ where }),
    ]);

    res.json({ leads, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    next(err);
  }
});

// GET /api/leads/:id — single lead with full history
router.get('/:id', async (req, res, next) => {
  try {
    const lead = await prisma.lead.findUnique({
      where: { id: req.params.id },
      include: {
        tags: { include: { tag: true } },
        emailsSent: {
          orderBy: { sentAt: 'desc' },
          include: { events: true },
        },
        sequenceEnrollments: {
          include: { sequence: true },
        },
      },
    });
    if (!lead) return res.status(404).json({ error: 'Lead not found' });
    res.json(lead);
  } catch (err) {
    next(err);
  }
});

// POST /api/leads — create manually
router.post('/', async (req, res, next) => {
  try {
    const data = z.object({
      email: z.string().email(),
      firstName: z.string().optional(),
      lastName: z.string().optional(),
      company: z.string().optional(),
      industry: z.string().optional(),
      position: z.string().optional(),
      phone: z.string().optional(),
      website: z.string().optional(),
      notes: z.string().optional(),
    }).parse(req.body);

    const lead = await prisma.lead.create({ data: { ...data, source: 'manual' } });
    res.status(201).json(lead);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/leads/:id — update
router.patch('/:id', async (req, res, next) => {
  try {
    const lead = await prisma.lead.update({
      where: { id: req.params.id },
      data: req.body,
    });
    res.json(lead);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/leads/:id
router.delete('/:id', async (req, res, next) => {
  try {
    await prisma.lead.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// POST /api/leads/:id/send-email — instant send bypassing queue
router.post('/:id/send-email', async (req, res, next) => {
  try {
    const lead = await prisma.lead.findUnique({ where: { id: req.params.id } });
    if (!lead) return res.status(404).json({ error: 'Lead not found' });

    let subject, bodyHtml, bodyText;

    if (req.body.templateId) {
      const tpl = await prisma.emailTemplate.findUnique({ where: { id: req.body.templateId } });
      if (!tpl) return res.status(404).json({ error: 'Template not found' });
      subject = interpolate(tpl.subject, lead);
      bodyHtml = interpolate(tpl.bodyHtml, lead);
      bodyText = tpl.bodyText ? interpolate(tpl.bodyText, lead) : undefined;
    } else {
      const { subject: s, bodyHtml: b } = req.body;
      if (!s?.trim() || !b?.trim()) return res.status(400).json({ error: 'subject и bodyHtml обязательны' });
      subject = interpolate(s, lead);
      bodyHtml = interpolate(b, lead);
    }

    await sendEmail({ leadId: lead.id, to: lead.email, subject, html: bodyHtml, text: bodyText });

    await prisma.lead.update({ where: { id: lead.id }, data: { status: 'CONTACTED' } });

    res.json({ success: true });
  } catch (err) { next(err); }
});

// POST /api/leads/:id/tags — add tag to single lead
router.post('/:id/tags', async (req, res, next) => {
  try {
    const { tagId } = req.body;
    if (!tagId) return res.status(400).json({ error: 'tagId required' });
    await prisma.leadTag.upsert({
      where: { leadId_tagId: { leadId: req.params.id, tagId } },
      create: { leadId: req.params.id, tagId },
      update: {},
    });
    res.json({ success: true });
  } catch (err) { next(err); }
});

// DELETE /api/leads/:id/tags/:tagId — remove tag from single lead
router.delete('/:id/tags/:tagId', async (req, res, next) => {
  try {
    await prisma.leadTag.delete({
      where: { leadId_tagId: { leadId: req.params.id, tagId: req.params.tagId } },
    });
    res.json({ success: true });
  } catch (err) { next(err); }
});

// POST /api/leads/bulk/untag — bulk remove tag
router.post('/bulk/untag', async (req, res, next) => {
  try {
    const { leadIds, tagId } = req.body;
    if (!leadIds?.length || !tagId) return res.status(400).json({ error: 'leadIds and tagId required' });
    await prisma.leadTag.deleteMany({ where: { leadId: { in: leadIds }, tagId } });
    res.json({ success: true });
  } catch (err) { next(err); }
});

// POST /api/leads/bulk/tag — bulk assign tags
router.post('/bulk/tag', async (req, res, next) => {
  try {
    const { leadIds, tagId } = req.body;
    if (!leadIds?.length || !tagId) return res.status(400).json({ error: 'leadIds and tagId required' });

    await prisma.leadTag.createMany({
      data: leadIds.map(leadId => ({ leadId, tagId })),
      skipDuplicates: true,
    });
    res.json({ success: true, count: leadIds.length });
  } catch (err) {
    next(err);
  }
});

// POST /api/leads/bulk/delete
router.post('/bulk/delete', async (req, res, next) => {
  try {
    const { leadIds } = req.body;
    if (!leadIds?.length) return res.status(400).json({ error: 'leadIds required' });
    await prisma.lead.deleteMany({ where: { id: { in: leadIds } } });
    res.json({ success: true, count: leadIds.length });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
