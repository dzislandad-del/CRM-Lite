const express = require('express');
const prisma = require('../lib/prisma');
const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const templates = await prisma.emailTemplate.findMany({ orderBy: { createdAt: 'desc' } });
    res.json(templates);
  } catch (err) { next(err); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const t = await prisma.emailTemplate.findUnique({ where: { id: req.params.id } });
    if (!t) return res.status(404).json({ error: 'Not found' });
    res.json(t);
  } catch (err) { next(err); }
});

router.post('/', async (req, res, next) => {
  try {
    // Auto-detect variables in subject+body
    const combined = `${req.body.subject} ${req.body.bodyHtml}`;
    const variables = [...new Set([...combined.matchAll(/\{(\w+)\}/g)].map(m => m[1]))];
    const template = await prisma.emailTemplate.create({
      data: { ...req.body, variables },
    });
    res.status(201).json(template);
  } catch (err) { next(err); }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const combined = `${req.body.subject || ''} ${req.body.bodyHtml || ''}`;
    const variables = [...new Set([...combined.matchAll(/\{(\w+)\}/g)].map(m => m[1]))];
    const template = await prisma.emailTemplate.update({
      where: { id: req.params.id },
      data: { ...req.body, variables },
    });
    res.json(template);
  } catch (err) { next(err); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await prisma.emailTemplate.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err) { next(err); }
});

module.exports = router;
