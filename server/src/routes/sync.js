const express = require('express');
const { syncLeads } = require('../services/sheets');
const router = express.Router();

// POST /api/sync — trigger manual sync from Google Sheets
router.post('/', async (req, res, next) => {
  try {
    const result = await syncLeads();
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
