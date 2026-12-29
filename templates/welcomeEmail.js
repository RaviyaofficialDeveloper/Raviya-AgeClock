'use strict';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function buildWelcomeEmail({ name, dashboardUrl, verifyUrl, appName = 'Raviya AgeClock' }) {
  const safeName = escapeHtml(name || 'Friend');
  const safeDash = escapeHtml(dashboardUrl || 'https://ageclock.cryptoraviya.com/dashboard.html');
  const safeVerify = verifyUrl ? escapeHtml(verifyUrl) : null;

  const subject = 'Welcome to Raviya AgeClock! Your Life, Every Second.';

  const verifyBlock = safeVerify
    ? `
      <tr>
        <td style="padding:0 32px 24px 32px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0d1a2e;border:1px solid #264875;border-radius:12px;">
            <tr>
              <td style="padding:16px 20px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.55;color:#cfe3ff;">
                <strong style="color:#7ab8ff;">Verify Your Email / ඔබගේ ඊමේල් ලිපිනය තහවුරු කරන්න:</strong><br/>
                Please confirm your email address to keep your account secure.<br/>
                <a href="${safeVerify}" style="display:inline-block;margin-top:10px;color:#f8cd6c;font-weight:bold;text-decoration:underline;">Confirm Email Address →</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    `
    : '';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#05070c;font-family:'Segoe UI',Arial,Helvetica,sans-serif;color:#f7f8fc;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#05070c;padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background-color:#0b101d;border:1px solid #2b2416;border-radius:20px;overflow:hidden;">
          <!-- Gold top bar -->
          <tr>
            <td style="height:4px;background:linear-gradient(90deg,#a87010,#f8cd6c,#ffe59e,#f8cd6c,#a87010);font-size:0;line-height:0;">&nbsp;</td>
          </tr>

          <!-- Brand Header -->
          <tr>
            <td align="center" style="padding:36px 32px 24px 32px;background:radial-gradient(circle at 50% 0%,#1f190d,#0b101d 70%);">
              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="center" style="width:62px;height:62px;border-radius:18px;background:#121828;border:2px solid #e8a82e;font-size:26px;line-height:62px;color:#ffe19c;font-weight:bold;">
                    &#9201;
                  </td>
                </tr>
              </table>
              <h1 style="margin:16px 0 4px 0;font-size:26px;line-height:1.2;font-weight:800;letter-spacing:-0.5px;color:#ffffff;">
                ${escapeHtml(appName)}
              </h1>
              <p style="margin:0;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#f8cd6c;font-weight:700;">
                Your Life. Every Second.
              </p>
            </td>
          </tr>

          <!-- SINHALA SECTION -->
          <tr>
            <td style="padding:26px 32px 26px 32px;font-size:15px;line-height:1.75;color:#d6dce8;">
              <p style="margin:0 0 12px 0;font-size:11px;letter-spacing:1.8px;text-transform:uppercase;color:#f8cd6c;font-weight:700;">
                සිංහල අනුවාදය
              </p>
              <h2 style="margin:0 0 14px 0;font-size:20px;line-height:1.35;color:#ffffff;">
                ආයුබෝවන් ${safeName},
              </h2>
              <p style="margin:0 0 12px 0;">
                <strong style="color:#ffffff;">Raviya AgeClock</strong> වෙත ඔබව සාදරයෙන් පිළිගනිමු!
              </p>
              <p style="margin:0 0 14px 0;">
                <strong style="color:#f8cd6c;">Crypto Raviya</strong> සන්නාමය යටතේ, <strong style="color:#ffffff;">Raviya Official Developer</strong> විසින් නිර්මාණය කරන ලද මෙම වේදිකාවට ඔබ සම්බන්ධ වීම පිළිබඳව අපි සතුටු වෙමු.
              </p>
              <p style="margin:0 0 12px 0;">
                Raviya AgeClock මඟින් ඔබට ඕනෑම පුද්ගලයෙකුගේ උපන්දිනය ඇතුළත් කර එම උපන්දිනයේ සිට මේ දක්වා ගතවී ඇති කාලය සජීවීව ගණනය කර බැලීමට හැකියාව ලැබේ.
              </p>
              <p style="margin:0 0 10px 0;font-weight:700;color:#ffffff;">ඔබට මෙහිදී කළ හැකි දේ:</p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 18px 0;background:#0e1526;border:1px solid #1e2a45;border-radius:12px;">
                <tr>
                  <td style="padding:16px 20px;font-size:14px;line-height:1.9;color:#d6dce8;">
                    &#10022; එකම ගිණුමක් යටතේ අවශ්‍ය තරම් උපන්දින එකතු කර කළමනාකරණය කිරීම.<br/>
                    &#10022; මව, පියා, සහෝදර සහෝදරියන්, මිතුරන් සහ ඔබ කැමති ඕනෑම අයෙකුගේ උපන්දින එකතු කිරීම.<br/>
                    &#10022; එක් එක් පුද්ගලයාගේ වයස <strong style="color:#f8cd6c;">DAYS</strong> හෝ <strong style="color:#f8cd6c;">YEARS</strong> ආකාරයෙන් සජීවීව බැලීම.<br/>
                    &#10022; සෑම උපන්දිනයකටම ඔබේම Logo එකක් සහ Background Photo එකක් එක් කර අලංකාර කරගැනීම.<br/>
                    &#10022; ඔබේ උපන්දින තොරතුරු අවශ්‍ය ඕනෑම වේලාවක සංස්කරණය කිරීම සහ කළමනාකරණය කිරීම.<br/>
                    &#10022; ඕනෑම වේලාවක ඔබේ ගිණුමට Login වී කලින් Save කළ තොරතුරු නැවත බැලීම.
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 16px 0;">
                ඔබ එකතු කරන උපන්දින සහ පුද්ගලික සැකසුම් ඔබේ ගිණුමේ සුරක්ෂිතව තැන්පත් වේ.<br/>
                දැන්ම ඔබේ AgeClock අත්දැකීම ආරම්භ කරන්න.
              </p>
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:18px 0;">
                <tr>
                  <td align="center" style="border-radius:999px;background:#162440;border:1px solid #f8cd6c;">
                    <a href="${safeDash}" style="display:inline-block;padding:12px 26px;font-size:14px;font-weight:700;color:#ffe39e;text-decoration:none;border-radius:999px;">
                      මගේ AGECLOCK වෙත යන්න
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:0;font-size:13px;color:#a8b2c7;">
                Raviya AgeClock තෝරාගැනීම පිළිබඳව ඔබට ස්තූතියි!<br/>
                ඔබේ ජීවිතයේ සෑම තත්පරයක්ම වටිනාකමකින් යුක්තයි.<br/>
                <strong style="color:#f8cd6c;">ඔබේ ජීවිතය. සෑම තත්පරයක්ම.</strong><br/>
                නිර්මාණය සහ සංවර්ධනය: Raviya Official Developer.<br/>
                Powered by Crypto Raviya.
              </p>
            </td>
          </tr>

          <!-- ENGLISH SECTION -->
          <tr>
            <td style="padding:8px 32px 24px 32px;font-size:15px;line-height:1.65;color:#d6dce8;">
              <p style="margin:0 0 12px 0;font-size:11px;letter-spacing:1.8px;text-transform:uppercase;color:#f8cd6c;font-weight:700;">
                English
              </p>
              <h2 style="margin:0 0 14px 0;font-size:21px;line-height:1.3;color:#ffffff;">
                Hello ${safeName},
              </h2>
              <p style="margin:0 0 12px 0;">
                Welcome to <strong style="color:#ffffff;">Raviya AgeClock</strong>!
              </p>
              <p style="margin:0 0 16px 0;">
                We are delighted to have you join our platform, created by <strong style="color:#f8cd6c;">Crypto Raviya</strong> and developed by <strong style="color:#ffffff;">Raviya Official Developer</strong>.
              </p>
              <p style="margin:0 0 10px 0;">
                Raviya AgeClock allows you to calculate and explore the time that has passed since a birthday.
              </p>
              <p style="margin:0 0 10px 0;font-weight:700;color:#ffffff;">Here is what you can do:</p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 18px 0;background:#0e1526;border:1px solid #1e2a45;border-radius:12px;">
                <tr>
                  <td style="padding:16px 20px;font-size:14px;line-height:1.85;color:#d6dce8;">
                    &#10022; Create and manage unlimited birthday records in one account.<br/>
                    &#10022; Add birthdays for your family members, friends and loved ones.<br/>
                    &#10022; View each person's live age in <strong style="color:#f8cd6c;">DAYS</strong> or <strong style="color:#f8cd6c;">YEARS</strong> mode.<br/>
                    &#10022; Customize every birthday dashboard with your own logo and background photograph.<br/>
                    &#10022; Edit and manage your saved birthday records whenever you want.<br/>
                    &#10022; Access your personal dashboard securely whenever you log in.
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 16px 0;">
                Your birthdays and personal settings are saved to your account, so you can return anytime.<br/>
                <strong style="color:#ffffff;">Ready to get started?</strong> Click the button below to open your dashboard.
              </p>
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:20px 0 18px 0;">
                <tr>
                  <td align="center" style="border-radius:999px;background:linear-gradient(135deg,#ffe39e,#f0b43b,#cf8b18);">
                    <a href="${safeDash}" style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:800;letter-spacing:0.6px;color:#161005;text-decoration:none;border-radius:999px;">
                      OPEN MY AGECLOCK
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:0;font-size:13px;color:#a8b2c7;">
                Thank you for choosing Raviya AgeClock.<br/>
                <strong style="color:#f8cd6c;">Your Life. Every Second.</strong><br/>
                Designed &amp; Developed by Raviya Official Developer.<br/>
                Powered by Crypto Raviya.
              </p>
            </td>
          </tr>

          <!-- Divider -->
          <tr>
            <td style="padding:0 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="height:1px;background:linear-gradient(90deg,transparent,#e8a82e,transparent);font-size:0;line-height:0;">&nbsp;</td>
                </tr>
              </table>
            </td>
          </tr>

          ${verifyBlock}

          <!-- Footer -->
          <tr>
            <td align="center" style="padding:20px 32px 28px 32px;background:#070a12;border-top:1px solid #182033;font-size:12px;line-height:1.6;color:#707c96;">
              <strong style="color:#f8cd6c;letter-spacing:1.4px;">POWERED BY CRYPTO RAVIYA</strong><br/>
              Designed &amp; Developed by Raviya Official Developer • ageclock.cryptoraviya.com<br/>
              © 2026 Crypto Raviya
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `Hello ${name},

Welcome to Raviya AgeClock! Your Life. Every Second.
Created by Crypto Raviya | Developed by Raviya Official Developer

Open your dashboard: ${dashboardUrl}
${verifyUrl ? `Verify your email: ${verifyUrl}\n` : ''}
---
ආයුබෝවන් ${name},

Raviya AgeClock වෙත ඔබව සාදරයෙන් පිළිගනිමු!
ඔබේ ජීවිතය. සෑම තත්පරයක්ම.
මගේ AGECLOCK වෙත යන්න: ${dashboardUrl}

Powered by Crypto Raviya • Designed & Developed by Raviya Official Developer`;

  return { subject, html, text };
}

module.exports = { buildWelcomeEmail };
