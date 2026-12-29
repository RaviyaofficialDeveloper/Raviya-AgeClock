'use strict';

const nodemailer = require('nodemailer');
const env = require('../config/env');
const { buildWelcomeEmail } = require('../templates/welcomeEmail');
const { buildVerifyEmail } = require('../templates/verifyEmail');
const { buildResetPasswordEmail } = require('../templates/resetPasswordEmail');

let transporter = null;

function getTransporter() {
  if (!env.isEmailConfigured()) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.email.host,
      port: env.email.port,
      secure: env.email.secure,
      auth: {
        user: env.email.user,
        pass: env.email.pass,
      },
      // Safe timeouts so SMTP never hangs a Vercel serverless invocation
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    });
  }
  return transporter;
}

async function sendMail({ to, subject, html, text }) {
  const tx = getTransporter();
  if (!tx) {
    console.warn('[Email] SMTP credentials not configured — skipping email to:', to);
    return { sent: false, reason: 'EMAIL_NOT_CONFIGURED' };
  }

  try {
    const info = await tx.sendMail({
      from: `"${env.appName}" <${env.email.user}>`,
      to,
      subject,
      html,
      text,
      replyTo: env.supportEmail || env.email.user,
    });
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    // Never log credentials or full SMTP config
    console.error('[Email] Delivery failed:', err.message);
    return { sent: false, reason: 'DELIVERY_FAILED' };
  }
}

async function sendWelcomeEmail({ to, name, verifyUrl, appUrl }) {
  const baseUrl = (appUrl || env.appUrl).replace(/\/+$/, '');
  const dashboardUrl = `${baseUrl}/dashboard.html`;
  const msg = buildWelcomeEmail({ name, dashboardUrl, verifyUrl, appName: env.appName });
  return sendMail({ to, ...msg });
}

async function sendVerificationEmail({ to, name, verifyUrl }) {
  const msg = buildVerifyEmail({ name, verifyUrl });
  return sendMail({ to, ...msg });
}

async function sendPasswordResetEmail({ to, name, resetUrl }) {
  const msg = buildResetPasswordEmail({ name, resetUrl });
  return sendMail({ to, ...msg });
}

module.exports = {
  sendWelcomeEmail,
  sendVerificationEmail,
  sendPasswordResetEmail,
  isConfigured: () => env.isEmailConfigured(),
};
