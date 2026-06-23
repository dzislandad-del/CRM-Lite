const nodemailer = require('nodemailer');
const prisma = require('../lib/prisma');

let _transporter = null;

async function getTransporter(overrideConfig = null) {
  const config = overrideConfig || await getSmtpConfig();

  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: {
      user: config.user,
      pass: config.pass,
    },
  });
}

async function getSmtpConfig() {
  const settings = await prisma.settings.findUnique({ where: { id: 'singleton' } });
  if (!settings?.smtpHost || !settings?.smtpUser) {
    throw new Error('SMTP not configured. Go to Settings to set it up.');
  }
  return {
    host: settings.smtpHost,
    port: settings.smtpPort || 587,
    secure: settings.smtpSecure || false,
    user: settings.smtpUser,
    pass: settings.smtpPass,
    fromName: settings.fromName,
    fromEmail: settings.fromEmail,
    signature: settings.emailSignature,
  };
}

// Test SMTP connection
async function testConnection(config) {
  const transporter = await getTransporter(config);
  await transporter.verify();
  return true;
}

// Send a single email and record it
async function sendEmail({ leadId, campaignId, sequenceStepId, to, subject, html, text, fromName, fromEmail, replyTo }) {
  const smtpConfig = await getSmtpConfig();
  const transporter = await getTransporter(smtpConfig);

  // Check unsubscribe list
  const unsub = await prisma.unsubscribe.findUnique({ where: { email: to.toLowerCase() } });
  if (unsub) {
    throw new Error(`${to} is unsubscribed`);
  }

  // Add signature if set
  let finalHtml = html;
  if (smtpConfig.signature) {
    finalHtml += `<br/><br/>--<br/>${smtpConfig.signature}`;
  }

  // Create DB record first to get trackingPixelId
  const emailRecord = await prisma.emailSent.create({
    data: {
      leadId,
      campaignId,
      sequenceStepId,
      subject,
      fromEmail: fromEmail || smtpConfig.fromEmail,
      toEmail: to.toLowerCase(),
    },
  });

  // Inject tracking pixel
  const pixelUrl = `${process.env.APP_URL || 'http://localhost:3001'}/api/track/open/${emailRecord.trackingPixelId}`;
  finalHtml += `<img src="${pixelUrl}" width="1" height="1" style="display:none;" alt=""/>`;

  const info = await transporter.sendMail({
    from: `"${fromName || smtpConfig.fromName}" <${fromEmail || smtpConfig.fromEmail}>`,
    to,
    replyTo,
    subject,
    html: finalHtml,
    text,
  });

  // Update with message ID
  await prisma.emailSent.update({
    where: { id: emailRecord.id },
    data: { messageId: info.messageId },
  });

  // Record event
  await prisma.emailEvent.create({
    data: { emailSentId: emailRecord.id, type: 'SENT' },
  });

  return emailRecord;
}

// Interpolate template variables into subject/body
function interpolate(template, lead) {
  const vars = {
    firstName: lead.firstName || '',
    lastName: lead.lastName || '',
    company: lead.company || '',
    industry: lead.industry || '',
    position: lead.position || '',
    email: lead.email || '',
    website: lead.website || '',
  };

  return template.replace(/\{(\w+)\}/g, (match, key) => vars[key] ?? match);
}

module.exports = { sendEmail, testConnection, getSmtpConfig, interpolate };
