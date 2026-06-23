const prisma = require('./prisma');

function buildLeadWhere(filters = {}) {
  const where = {
    status: { notIn: ['UNSUBSCRIBED', 'BOUNCED'] },
  };

  if (filters.status?.length) where.status = { in: filters.status };
  if (filters.tags?.length) where.tags = { some: { tagId: { in: filters.tags } } };
  if (filters.industry?.length) where.industry = { in: filters.industry };

  const createdAt = {};
  if (filters.dateFrom) createdAt.gte = new Date(filters.dateFrom);
  if (filters.dateTo) createdAt.lte = new Date(filters.dateTo);
  if (filters.createdDaysAgo != null) createdAt.gte = new Date(Date.now() - filters.createdDaysAgo * 86400000);
  if (Object.keys(createdAt).length) where.createdAt = createdAt;

  const min = filters.lastContactedDaysAgoMin;
  const max = filters.lastContactedDaysAgoMax;
  if (min != null || max != null) {
    const now = Date.now();
    const AND = [];
    if (min != null) {
      const cutoff = new Date(now - min * 86400000);
      AND.push({ emailsSent: { none: { sentAt: { gt: cutoff } } } });
      AND.push({ emailsSent: { some: {} } });
    }
    if (max != null) {
      const cutoff = new Date(now - max * 86400000);
      AND.push({ emailsSent: { some: { sentAt: { gte: cutoff } } } });
    }
    where.AND = AND;
  }

  return where;
}

// Returns all leads for a segment: dynamic filter union manually added leads.
async function resolveSegmentLeads(segment) {
  if (!segment) return [];
  const [dynamic, manual] = await Promise.all([
    prisma.lead.findMany({ where: buildLeadWhere(segment.filters || {}) }),
    prisma.segmentLead.findMany({ where: { segmentId: segment.id }, include: { lead: true } }),
  ]);
  const seen = new Set(dynamic.map(l => l.id));
  const extras = manual.filter(sl => !seen.has(sl.leadId)).map(sl => sl.lead);
  return [...dynamic, ...extras];
}

// Returns unique lead count for a segment.
async function countSegmentLeads(segment) {
  const [dynamic, manual] = await Promise.all([
    prisma.lead.findMany({ where: buildLeadWhere(segment.filters || {}), select: { id: true } }),
    prisma.segmentLead.findMany({ where: { segmentId: segment.id }, select: { leadId: true } }),
  ]);
  const ids = new Set([...dynamic.map(l => l.id), ...manual.map(sl => sl.leadId)]);
  return ids.size;
}

module.exports = { buildLeadWhere, resolveSegmentLeads, countSegmentLeads };
