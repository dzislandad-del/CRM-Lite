const express = require('express');
const prisma = require('../lib/prisma');
const { buildLeadWhere, countSegmentLeads } = require('../lib/segmentFilter');
const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const segments = await prisma.segment.findMany({ orderBy: { createdAt: 'desc' } });
    res.json(segments);
  } catch (err) { next(err); }
});

router.post('/', async (req, res, next) => {
  try {
    const segment = await prisma.segment.create({ data: req.body });
    res.status(201).json(segment);
  } catch (err) { next(err); }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const segment = await prisma.segment.update({ where: { id: req.params.id }, data: req.body });
    res.json(segment);
  } catch (err) { next(err); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await prisma.segment.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err) { next(err); }
});

// GET /api/segments/:id/count — unique lead count (dynamic filter + manual)
router.get('/:id/count', async (req, res, next) => {
  try {
    const segment = await prisma.segment.findUnique({ where: { id: req.params.id } });
    if (!segment) return res.status(404).json({ error: 'Not found' });
    const count = await countSegmentLeads(segment);
    res.json({ count });
  } catch (err) { next(err); }
});

// POST /api/segments/:id/leads — manually add leads
router.post('/:id/leads', async (req, res, next) => {
  try {
    const { leadIds } = req.body;
    if (!leadIds?.length) return res.status(400).json({ error: 'leadIds required' });
    await prisma.segmentLead.createMany({
      data: leadIds.map(leadId => ({ segmentId: req.params.id, leadId })),
      skipDuplicates: true,
    });
    res.json({ success: true, count: leadIds.length });
  } catch (err) { next(err); }
});

// DELETE /api/segments/:id/leads/:leadId — remove a manually added lead
router.delete('/:id/leads/:leadId', async (req, res, next) => {
  try {
    await prisma.segmentLead.delete({
      where: { segmentId_leadId: { segmentId: req.params.id, leadId: req.params.leadId } },
    });
    res.json({ success: true });
  } catch (err) { next(err); }
});

module.exports = router;
