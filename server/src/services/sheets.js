const { google } = require('googleapis');
const prisma = require('../lib/prisma');

function getAuth(b64) {
  if (!b64) throw new Error('Google Service Account не настроен — загрузите ключ в Настройках');
  const credentials = JSON.parse(Buffer.from(b64, 'base64').toString('utf-8'));
  return new google.auth.GoogleAuth({
    credentials,
    scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
  });
}

function extractSpreadsheetId(url) {
  const match = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!match) throw new Error('Invalid Google Sheets URL');
  return match[1];
}

// Fetch all rows from the sheet
async function fetchSheetRows(sheetsUrl, tabName = 'Sheet1', serviceAccountB64) {
  const auth = getAuth(serviceAccountB64);
  const sheets = google.sheets({ version: 'v4', auth });
  const spreadsheetId = extractSpreadsheetId(sheetsUrl);

  const response = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: tabName,
  });

  const rows = response.data.values || [];
  if (rows.length < 2) return [];

  const headers = rows[0].map(h => h.toLowerCase().trim());
  return rows.slice(1).map((row, i) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = row[idx] || '';
    });
    obj._rowIndex = i + 2; // 1-based, skip header
    return obj;
  });
}

// Map sheet column names to lead fields (flexible mapping)
function mapRowToLead(row) {
  const get = (...keys) => {
    for (const k of keys) {
      if (row[k] !== undefined && row[k] !== '') return row[k];
    }
    return null;
  };

  const email = get('email', 'e-mail', 'почта', 'email address');
  if (!email || !email.includes('@')) return null;

  return {
    email: email.toLowerCase().trim(),
    firstName: get('first name', 'firstname', 'имя', 'name', 'first_name'),
    lastName: get('last name', 'lastname', 'фамилия', 'last_name'),
    company: get('company', 'компания', 'organization', 'organisation'),
    industry: get('industry', 'отрасль', 'сфера', 'sector'),
    position: get('position', 'должность', 'title', 'job title', 'role'),
    phone: get('phone', 'телефон', 'tel', 'mobile'),
    website: get('website', 'сайт', 'site', 'url'),
    sheetRowId: String(row._rowIndex),
  };
}

// Sync leads from Google Sheets to DB
async function syncLeads() {
  const settings = await prisma.settings.findUnique({ where: { id: 'singleton' } });
  if (!settings?.sheetsUrl) throw new Error('Google Sheets URL not configured');

  const rows = await fetchSheetRows(settings.sheetsUrl, settings.sheetsTabName || 'Sheet1', settings.sheetsServiceAccountB64);

  let created = 0;
  let updated = 0;
  let skipped = 0;

  for (const row of rows) {
    const leadData = mapRowToLead(row);
    if (!leadData) { skipped++; continue; }

    // Check if unsubscribed
    const unsub = await prisma.unsubscribe.findUnique({ where: { email: leadData.email } });
    if (unsub) { skipped++; continue; }

    const existing = await prisma.lead.findUnique({ where: { email: leadData.email } });
    if (existing) {
      await prisma.lead.update({
        where: { email: leadData.email },
        data: {
          firstName: leadData.firstName || existing.firstName,
          lastName: leadData.lastName || existing.lastName,
          company: leadData.company || existing.company,
          industry: leadData.industry || existing.industry,
          position: leadData.position || existing.position,
          phone: leadData.phone || existing.phone,
          website: leadData.website || existing.website,
        },
      });
      updated++;
    } else {
      await prisma.lead.create({ data: { ...leadData, source: 'google_sheets' } });
      created++;
    }
  }

  return { created, updated, skipped, total: rows.length };
}

module.exports = { syncLeads, fetchSheetRows };
