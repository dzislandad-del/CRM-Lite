const { Queue, Worker, QueueEvents } = require('bullmq');
const IORedis = require('ioredis');
const prisma = require('../lib/prisma');
const { sendEmail, interpolate } = require('../services/smtp');
const { resolveSegmentLeads } = require('../lib/segmentFilter');

const connection = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});

const EMAIL_QUEUE = 'email-send';

const emailQueue = new Queue(EMAIL_QUEUE, { connection });

// Worker — processes one email job at a time
const emailWorker = new Worker(
  EMAIL_QUEUE,
  async (job) => {
    const { leadId, campaignId, sequenceStepId, subject, bodyHtml, bodyText, fromName, fromEmail, replyTo } = job.data;

    const lead = await prisma.lead.findUnique({ where: { id: leadId } });
    if (!lead) throw new Error(`Lead ${leadId} not found`);

    const interpolatedSubject = interpolate(subject, lead);
    const interpolatedHtml = interpolate(bodyHtml, lead);
    const interpolatedText = bodyText ? interpolate(bodyText, lead) : undefined;

    await sendEmail({
      leadId,
      campaignId,
      sequenceStepId,
      to: lead.email,
      subject: interpolatedSubject,
      html: interpolatedHtml,
      text: interpolatedText,
      fromName,
      fromEmail,
      replyTo,
    });

    // Update lead status
    await prisma.lead.update({
      where: { id: leadId },
      data: { status: 'CONTACTED' },
    });

    // Update campaign sent count
    if (campaignId) {
      await prisma.campaign.update({
        where: { id: campaignId },
        data: { sentCount: { increment: 1 } },
      });
    }
  },
  {
    connection,
    concurrency: 1, // one at a time to respect rate limits
    limiter: {
      max: 10,
      duration: 60_000, // max 10 emails per minute
    },
  }
);

emailWorker.on('completed', (job) => {
  console.log(`Email job ${job.id} completed`);
});

emailWorker.on('failed', (job, err) => {
  console.error(`Email job ${job?.id} failed:`, err.message);
});

// Enqueue a single email
async function enqueueEmail(data, opts = {}) {
  return emailQueue.add('send', data, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    delay: opts.delay || 0,
    ...opts,
  });
}

// Enqueue all leads in a campaign
async function enqueueCampaign(campaignId) {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: { template: true, segment: true },
  });

  if (!campaign || !campaign.template) {
    throw new Error('Campaign or template not found');
  }

  // Resolve leads from segment
  const leads = await resolveLeadsForCampaign(campaign.segment);

  // Update campaign status
  await prisma.campaign.update({
    where: { id: campaignId },
    data: { status: 'SENDING', startedAt: new Date(), totalLeads: leads.length },
  });

  const settings = await prisma.settings.findUnique({ where: { id: 'singleton' } });
  const delayMs = settings?.delayBetweenMs || 1000;

  for (let i = 0; i < leads.length; i++) {
    await enqueueEmail(
      {
        leadId: leads[i].id,
        campaignId,
        subject: campaign.template.subject,
        bodyHtml: campaign.template.bodyHtml,
        bodyText: campaign.template.bodyText,
        fromName: campaign.fromName,
        fromEmail: campaign.fromEmail,
        replyTo: campaign.replyTo,
      },
      { delay: i * delayMs }
    );
  }

  return leads.length;
}

// Resolve leads for a campaign segment (dynamic filters + manually added)
async function resolveLeadsForCampaign(segment) {
  return resolveSegmentLeads(segment);
}

module.exports = { emailQueue, enqueueEmail, enqueueCampaign };
