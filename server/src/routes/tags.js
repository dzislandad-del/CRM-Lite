// tags.js
const express = require('express');
const prisma = require('../lib/prisma');
const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const tags = await prisma.tag.findMany({ orderBy: { name: 'asc' } });
    res.json(tags);
  } catch (err) { next(err); }
});

router.post('/', async (req, res, next) => {
  try {
    const tag = await prisma.tag.create({ data: req.body });
    res.status(201).json(tag);
  } catch (err) { next(err); }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const tag = await prisma.tag.update({ where: { id: req.params.id }, data: req.body });
    res.json(tag);
  } catch (err) { next(err); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await prisma.tag.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err) { next(err); }
});

module.exports = router;
