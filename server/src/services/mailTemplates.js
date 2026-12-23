// User-controlled values (like names) must be escaped before they go into HTML.
const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const shell = (body) => `<!doctype html><html><body style="margin:0;background:#0a0a0f;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">
<table role="presentation" width="480" cellspacing="0" cellpadding="0" style="max-width:480px;background:#11111a;border:1px solid #262636;border-radius:16px;">
<tr><td style="padding:28px 28px 8px;font-size:20px;font-weight:700;color:#ffffff;">Medi<span style="color:#00f0ff;">Sync</span> HMS</td></tr>
<tr><td style="padding:8px 28px 28px;color:#cbd5e1;font-size:14px;line-height:1.6;">${body}</td></tr>
</table></td></tr></table></body></html>`;

export const resetEmail = ({ name, link, minutes }) => ({
  subject: "Reset your MediSync password",
  text: `Hi ${name},

We received a request to reset your MediSync password. Open this link to choose a new one (valid for ${minutes} minutes, works once):

${link}

If you didn't ask for this, you can ignore this email. Your password will not change.`,
  html: shell(`
    <p style="margin:0 0 16px;">Hi ${esc(name)},</p>
    <p style="margin:0 0 20px;">We received a request to reset your MediSync password. This link is valid for ${minutes} minutes and works once.</p>
    <p style="margin:0 0 20px;"><a href="${link}" style="display:inline-block;background:#00f0ff;color:#0a0a0f;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:10px;">Reset password</a></p>
    <p style="margin:0 0 8px;color:#94a3b8;font-size:12px;">Or paste this into your browser:</p>
    <p style="margin:0 0 20px;word-break:break-all;color:#a77bff;font-size:12px;">${link}</p>
    <p style="margin:0;color:#94a3b8;font-size:12px;">If you didn't ask for this, ignore this email. Your password will not change.</p>`),
});

export const passwordChangedEmail = ({ name, when }) => ({
  subject: "Your MediSync password was changed",
  text: `Hi ${name},

Your MediSync password was changed on ${when}. You were signed out everywhere.

If this wasn't you, contact your clinic administrator immediately.`,
  html: shell(`
    <p style="margin:0 0 16px;">Hi ${esc(name)},</p>
    <p style="margin:0 0 16px;">Your MediSync password was changed on ${esc(when)}. You were signed out of all devices.</p>
    <p style="margin:0;color:#fda4af;">If this wasn't you, contact your clinic administrator immediately.</p>`),
});

export const verificationEmail = ({ name, link, minutes }) => ({
  subject: "Verify your MediSync email address",
  text: `Hi ${name},

Welcome to MediSync HMS! Please verify your email address by clicking the link below (valid for ${minutes} minutes):

${link}

If you didn't create this account, you can ignore this email.`,
  html: shell(`
    <p style="margin:0 0 16px;">Hi ${esc(name)},</p>
    <p style="margin:0 0 20px;">Welcome to MediSync HMS! Please verify your email address to activate your account. This link is valid for ${minutes} minutes.</p>
    <p style="margin:0 0 20px;"><a href="${link}" style="display:inline-block;background:#00f0ff;color:#0a0a0f;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:10px;">Verify email address</a></p>
    <p style="margin:0 0 8px;color:#94a3b8;font-size:12px;">Or paste this into your browser:</p>
    <p style="margin:0 0 20px;word-break:break-all;color:#a77bff;font-size:12px;">${link}</p>
    <p style="margin:0;color:#94a3b8;font-size:12px;">If you didn't create this account, ignore this email.</p>`),
});