'use strict';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildVerifyEmail({ name, verifyUrl }) {
  const safeName = escapeHtml(name || 'Friend');
  const safeUrl = escapeHtml(verifyUrl);
  const subject = 'Verify Your Email — Raviya AgeClock';

  const html = `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:32px 12px;background:#05070c;font-family:'Segoe UI',Arial,sans-serif;color:#f7f8fc;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
    <tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;background:#0b101d;border:1px solid #2b2416;border-radius:18px;overflow:hidden;">
        <tr><td style="height:4px;background:linear-gradient(90deg,#a87010,#f8cd6c,#a87010);"></td></tr>
        <tr><td style="padding:32px;font-size:15px;line-height:1.65;color:#d6dce8;">
          <h1 style="margin:0 0 12px 0;font-size:22px;color:#ffffff;">Verify your email address</h1>
          <p style="margin:0 0 14px 0;">Hello ${safeName}, please click the button below to confirm your email address for Raviya AgeClock.</p>
          <p style="margin:0 0 20px 0;">ආයුබෝවන් ${safeName}, ඔබගේ Raviya AgeClock ගිණුමේ ඊමේල් ලිපිනය තහවුරු කිරීමට පහත බොත්තම click කරන්න.</p>
          <table role="presentation" cellspacing="0" cellpadding="0" style="margin:20px 0;">
            <tr><td style="border-radius:999px;background:linear-gradient(135deg,#ffe39e,#f0b43b,#cf8b18);">
              <a href="${safeUrl}" style="display:inline-block;padding:12px 26px;font-size:14px;font-weight:800;color:#161005;text-decoration:none;border-radius:999px;">VERIFY EMAIL</a>
            </td></tr>
          </table>
          <p style="margin:0;font-size:12px;color:#707c96;">This link expires in 24 hours. If you did not create an account, you can safely ignore this email.</p>
        </td></tr>
        <tr><td align="center" style="padding:16px 32px;background:#070a12;font-size:11px;color:#707c96;">POWERED BY CRYPTO RAVIYA • Raviya Official Developer</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const text = `Hello ${name},\n\nVerify your Raviya AgeClock email: ${verifyUrl}\nThis link expires in 24 hours.`;
  return { subject, html, text };
}

module.exports = { buildVerifyEmail };
