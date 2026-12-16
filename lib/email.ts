import { Resend } from 'resend'

// Created on first send so a missing RESEND_API_KEY only fails email delivery,
// instead of crashing every page that imports auth at module load.
let resendClient: Resend | null = null
const resend = {
  get emails() {
    resendClient ??= new Resend(process.env.RESEND_API_KEY)
    return resendClient.emails
  },
}

const FROM = process.env.RESEND_FROM_EMAIL ?? 'EezzyTrade <onboarding@resend.dev>'
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? ''
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://eezzytrade.com'

// ── Shared white layout ───────────────────────────────────────────────────────
function emailLayout(content: string) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>EezzyTrade</title>
</head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#18181b;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:40px 0;">
    <tr>
      <td align="center">
        <table width="580" cellpadding="0" cellspacing="0" style="max-width:580px;width:100%;">

          <!-- Logo bar -->
          <tr>
            <td style="padding:0 0 20px;">
              <span style="font-size:20px;font-weight:800;letter-spacing:-0.5px;color:#18181b;">Eezzy<span style="color:#F5A623;">Trade</span></span>
            </td>
          </tr>

          <!-- Card -->
          <tr>
            <td style="background:#ffffff;border-radius:12px;border:1px solid #e4e4e7;overflow:hidden;">
              ${content}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:24px 0 0;">
              <p style="margin:0;font-size:11px;color:#a1a1aa;line-height:1.6;text-align:center;">
                EezzyTrade &middot; OTC Crypto Desk &middot; Ghana<br/>
                You received this because you have an active account at eezzytrade.com
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

function statusBadge(status: string) {
  const map: Record<string, { label: string; color: string; bg: string; border: string }> = {
    pending:               { label: 'Pending',               color: '#71717a', bg: '#f4f4f5', border: '#d4d4d8' },
    processing:            { label: 'Processing',            color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe' },
    awaiting_payment:      { label: 'Awaiting Payment',      color: '#d97706', bg: '#fffbeb', border: '#fde68a' },
    awaiting_confirmation: { label: 'Awaiting Confirmation', color: '#d97706', bg: '#fffbeb', border: '#fde68a' },
    completed:             { label: 'Completed',             color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0' },
    cancelled:             { label: 'Cancelled',             color: '#dc2626', bg: '#fef2f2', border: '#fecaca' },
  }
  const s = map[status] ?? { label: status, color: '#71717a', bg: '#f4f4f5', border: '#d4d4d8' }
  return `<span style="display:inline-block;padding:4px 12px;border-radius:20px;font-size:11px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;color:${s.color};background:${s.bg};border:1px solid ${s.border};">${s.label}</span>`
}

// ── Signup OTP verification email ────────────────────────────────────────────
export async function sendOtpEmail(data: {
  to: string
  otp: string
  type: 'email-verification' | 'sign-in' | 'forget-password' | 'change-email'
}) {
  const subjectMap: Record<string, string> = {
    'email-verification': 'Your EezzyTrade verification code',
    'sign-in': 'Your EezzyTrade sign-in code',
    'forget-password': 'Your EezzyTrade password reset code',
    'change-email': 'Confirm your new email — EezzyTrade',
  }
  const headingMap: Record<string, string> = {
    'email-verification': 'Verify your email',
    'sign-in': 'Sign-in code',
    'forget-password': 'Reset your password',
    'change-email': 'Confirm email change',
  }
  const bodyMap: Record<string, string> = {
    'email-verification': 'Enter this code to verify your email address and activate your EezzyTrade account. It expires in 10 minutes.',
    'sign-in': 'Enter this code to complete signing in to your EezzyTrade account. It expires in 10 minutes.',
    'forget-password': 'Enter this code to reset your EezzyTrade password. It expires in 10 minutes.',
    'change-email': 'Enter this code to confirm your new email address. It expires in 10 minutes.',
  }

  await resend.emails.send({
    from: FROM,
    to: data.to,
    subject: subjectMap[data.type],
    html: emailLayout(`
      <table width="100%" cellpadding="0" cellspacing="0">
        <tr><td style="background:#F5A623;height:4px;font-size:0;line-height:0;">&nbsp;</td></tr>
        <tr>
          <td style="padding:40px 40px 32px;text-align:center;">
            <p style="margin:0 0 8px;font-size:11px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:#a1a1aa;">${headingMap[data.type]}</p>
            <h2 style="margin:0 0 28px;font-size:26px;font-weight:800;color:#18181b;letter-spacing:-0.5px;">Your verification code</h2>
            <div style="display:inline-block;background:#fafafa;border:2px solid #e4e4e7;border-radius:12px;padding:24px 48px;margin-bottom:28px;">
              <span style="font-size:48px;font-weight:900;letter-spacing:14px;color:#18181b;font-family:'Courier New',Courier,monospace;">${data.otp}</span>
            </div>
            <p style="margin:0 0 8px;font-size:14px;line-height:1.7;color:#52525b;">${bodyMap[data.type]}</p>
            <p style="margin:0;font-size:12px;color:#a1a1aa;">Do not share this code with anyone. EezzyTrade staff will never ask for it.</p>
          </td>
        </tr>
        <tr>
          <td style="padding:20px 40px 32px;border-top:1px solid #f4f4f5;text-align:center;">
            <p style="margin:0;font-size:12px;color:#a1a1aa;">If you did not request this code, you can safely ignore this email.</p>
          </td>
        </tr>
      </table>
    `),
  })
}

// ── Welcome email ─────────────────────────────────────────────────────────────
export async function sendWelcomeEmail(user: { name: string; email: string }) {
  await resend.emails.send({
    from: FROM,
    to: user.email,
    subject: 'Welcome to EezzyTrade — a personal note from our CEO',
    html: emailLayout(`
      <!-- Amber top bar -->
      <tr>
        <td style="background:#F5A623;height:4px;font-size:0;line-height:0;">&nbsp;</td>
      </tr>

      <!-- Hero -->
      <tr>
        <td style="padding:40px 40px 32px;">
          <p style="margin:0 0 8px;font-size:11px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:#a1a1aa;">Welcome aboard</p>
          <h1 style="margin:0 0 16px;font-size:28px;font-weight:800;color:#18181b;line-height:1.2;">Good to have you,<br/>${user.name}.</h1>
          <p style="margin:0 0 28px;font-size:15px;line-height:1.7;color:#52525b;">
            Your EezzyTrade account is ready. Buy and sell USDT, BTC, and other assets at competitive GHS rates with fast OTC settlement.
          </p>
          <a href="${APP_URL}/dashboard"
             style="display:inline-block;background:#F5A623;color:#18181b;font-weight:700;font-size:14px;text-decoration:none;padding:14px 28px;border-radius:8px;letter-spacing:0.2px;">
            Go to Dashboard &rarr;
          </a>
        </td>
      </tr>

      <!-- Divider -->
      <tr><td style="padding:0 40px;"><div style="height:1px;background:#f4f4f5;"></div></td></tr>

      <!-- CEO Message -->
      <tr>
        <td style="padding:32px 40px;">
          <p style="margin:0 0 16px;font-size:11px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:#a1a1aa;">A message from our CEO</p>
          <p style="margin:0 0 14px;font-size:15px;line-height:1.8;color:#18181b;font-weight:600;">Hi ${user.name},</p>
          <p style="margin:0 0 14px;font-size:14px;line-height:1.8;color:#52525b;">
            I personally want to welcome you to EezzyTrade. We built this platform because we believe accessing crypto liquidity in Ghana should be simple, transparent, and reliable — no stress, no surprises.
          </p>
          <p style="margin:0 0 14px;font-size:14px;line-height:1.8;color:#52525b;">
            Whether you are trading for the first time or moving serious volume, our team is here every step of the way. We settle fast, our rates are competitive, and our support team is always reachable.
          </p>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.8;color:#52525b;">
            If you ever need help with a trade, open a support ticket from your dashboard. We take care of our people.
          </p>
          <p style="margin:0;font-size:14px;font-weight:700;color:#18181b;">— The CEO, EezzyTrade</p>
        </td>
      </tr>

      <!-- Divider -->
      <tr><td style="padding:0 40px;"><div style="height:1px;background:#f4f4f5;"></div></td></tr>

      <!-- Get started steps -->
      <tr>
        <td style="padding:28px 40px 36px;">
          <p style="margin:0 0 16px;font-size:11px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:#a1a1aa;">Get started</p>
          <table cellpadding="0" cellspacing="0" width="100%">
            <tr>
              <td style="padding:12px 0;border-bottom:1px solid #f4f4f5;">
                <span style="display:inline-block;width:28px;height:28px;background:#fff7e6;border-radius:50%;text-align:center;line-height:28px;font-size:12px;font-weight:800;color:#F5A623;">1</span>
                <span style="font-size:14px;color:#52525b;margin-left:12px;">Complete your KYC verification</span>
              </td>
            </tr>
            <tr>
              <td style="padding:12px 0;border-bottom:1px solid #f4f4f5;">
                <span style="display:inline-block;width:28px;height:28px;background:#fff7e6;border-radius:50%;text-align:center;line-height:28px;font-size:12px;font-weight:800;color:#F5A623;">2</span>
                <span style="font-size:14px;color:#52525b;margin-left:12px;">Add your payment method</span>
              </td>
            </tr>
            <tr>
              <td style="padding:12px 0;">
                <span style="display:inline-block;width:28px;height:28px;background:#fff7e6;border-radius:50%;text-align:center;line-height:28px;font-size:12px;font-weight:800;color:#F5A623;">3</span>
                <span style="font-size:14px;color:#52525b;margin-left:12px;">Place your first trade</span>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    `),
  })
}

// ── KYC approved email ────────────────────────────────────────────────────────
export async function sendKycApprovedEmail(data: { to: string; userName: string }) {
  await resend.emails.send({
    from: FROM,
    to: data.to,
    subject: 'Your identity has been verified — EezzyTrade',
    html: emailLayout(`
      <!-- Green top bar -->
      <tr>
        <td style="background:#16a34a;height:4px;font-size:0;line-height:0;">&nbsp;</td>
      </tr>
      <tr>
        <td style="padding:40px 40px 36px;">
          <div style="display:inline-block;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:8px 16px;margin-bottom:24px;">
            <span style="font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#16a34a;">Identity Verified</span>
          </div>
          <h2 style="margin:0 0 16px;font-size:26px;font-weight:800;color:#18181b;">You&apos;re verified, ${data.userName}.</h2>
          <p style="margin:0 0 16px;font-size:14px;line-height:1.8;color:#52525b;">
            Your KYC submission has been reviewed and approved. Your account is now fully verified and you have access to all trading features on EezzyTrade.
          </p>
          <p style="margin:0 0 32px;font-size:14px;line-height:1.8;color:#52525b;">
            You can now place buy and sell orders, access higher trading limits, and enjoy the full EezzyTrade experience.
          </p>
          <a href="${APP_URL}/dashboard"
             style="display:inline-block;background:#F5A623;color:#18181b;font-weight:700;font-size:14px;text-decoration:none;padding:14px 28px;border-radius:8px;">
            Start Trading &rarr;
          </a>
        </td>
      </tr>
    `),
  })
}

// ── KYC rejected email ────────────────────────────────────────────────────────
export async function sendKycRejectedEmail(data: { to: string; userName: string; reason?: string | null }) {
  await resend.emails.send({
    from: FROM,
    to: data.to,
    subject: 'Action required: KYC verification unsuccessful — EezzyTrade',
    html: emailLayout(`
      <!-- Red top bar -->
      <tr>
        <td style="background:#dc2626;height:4px;font-size:0;line-height:0;">&nbsp;</td>
      </tr>
      <tr>
        <td style="padding:40px 40px 36px;">
          <div style="display:inline-block;background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:8px 16px;margin-bottom:24px;">
            <span style="font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#dc2626;">Verification Unsuccessful</span>
          </div>
          <h2 style="margin:0 0 16px;font-size:26px;font-weight:800;color:#18181b;">Hi ${data.userName}, we could not verify your identity.</h2>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.8;color:#52525b;">
            Unfortunately your KYC submission did not pass our verification checks. This can happen due to image quality, document expiry, or a mismatch in details.
          </p>
          ${data.reason ? `
          <div style="background:#fef2f2;border-left:3px solid #dc2626;padding:14px 18px;border-radius:0 6px 6px 0;margin-bottom:20px;">
            <p style="margin:0;font-size:13px;line-height:1.7;color:#52525b;"><strong style="color:#18181b;">Reason:</strong> ${data.reason}</p>
          </div>` : ''}
          <p style="margin:0 0 32px;font-size:14px;line-height:1.8;color:#52525b;">
            You can resubmit your KYC at any time from your dashboard with clearer images. Make sure your document is valid and the details match your account.
          </p>
          <a href="${APP_URL}/dashboard/kyc"
             style="display:inline-block;background:#F5A623;color:#18181b;font-weight:700;font-size:14px;text-decoration:none;padding:14px 28px;border-radius:8px;">
            Resubmit KYC &rarr;
          </a>
        </td>
      </tr>
    `),
  })
}

// ── Support ticket opened — user confirmation ─────────────────────────────────
export async function sendTicketOpenedEmail(data: {
  to: string; userName: string; subject: string; ticketId: string; firstMessage: string
}) {
  const ticketUrl = `${APP_URL}/dashboard/support/${data.ticketId}`
  await resend.emails.send({
    from: FROM,
    to: data.to,
    subject: `Your support ticket has been received — EezzyTrade`,
    html: emailLayout(`
      <tr><td style="background:#F5A623;height:4px;font-size:0;line-height:0;">&nbsp;</td></tr>
      <tr>
        <td style="padding:40px 40px 36px;">
          <p style="margin:0 0 6px;font-size:11px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:#a1a1aa;">Support ticket</p>
          <h2 style="margin:0 0 16px;font-size:24px;font-weight:800;color:#18181b;">We&apos;ve received your request, ${data.userName}.</h2>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.8;color:#52525b;">Our support team will review your ticket and get back to you shortly. You can track updates directly in your dashboard.</p>
          <table cellpadding="0" cellspacing="0" width="100%" style="border:1px solid #e4e4e7;border-radius:8px;overflow:hidden;margin-bottom:24px;">
            <tr>
              <td style="padding:12px 18px;font-size:12px;font-weight:600;color:#71717a;border-bottom:1px solid #f4f4f5;background:#fafafa;width:100px;">Subject</td>
              <td style="padding:12px 18px;font-size:13px;color:#18181b;border-bottom:1px solid #f4f4f5;">${data.subject}</td>
            </tr>
            <tr>
              <td style="padding:12px 18px;font-size:12px;font-weight:600;color:#71717a;background:#fafafa;vertical-align:top;">Message</td>
              <td style="padding:12px 18px;font-size:13px;line-height:1.7;color:#52525b;">${data.firstMessage}</td>
            </tr>
          </table>
          <a href="${ticketUrl}" style="display:inline-block;background:#F5A623;color:#18181b;font-weight:700;font-size:14px;text-decoration:none;padding:14px 28px;border-radius:8px;">View Ticket &rarr;</a>
        </td>
      </tr>
    `),
  })
}

// ── Support ticket opened — admin alert ───────────────────────────────────────
export async function sendAdminNewTicketAlert(data: {
  userName: string; userEmail: string; subject: string; ticketId: string; message: string
  recipients?: string[]
}) {
  const recipients = data.recipients?.length ? data.recipients : ADMIN_EMAIL ? [ADMIN_EMAIL] : []
  if (!recipients.length) return
  const ticketUrl = `${APP_URL}/admin/support/${data.ticketId}`
  await resend.emails.send({
    from: FROM,
    to: recipients,
    subject: `New support ticket: ${data.subject} — EezzyTrade`,
    html: emailLayout(`
      <tr><td style="background:#2563eb;height:4px;font-size:0;line-height:0;">&nbsp;</td></tr>
      <tr>
        <td style="padding:40px 40px 36px;">
          <p style="margin:0 0 6px;font-size:11px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:#a1a1aa;">New support ticket</p>
          <h2 style="margin:0 0 20px;font-size:22px;font-weight:800;color:#18181b;">${escapeHtml(data.subject)}</h2>
          <table cellpadding="0" cellspacing="0" width="100%" style="border:1px solid #e4e4e7;border-radius:8px;overflow:hidden;margin-bottom:20px;">
            <tr>
              <td style="padding:12px 18px;font-size:12px;font-weight:600;color:#71717a;border-bottom:1px solid #f4f4f5;background:#fafafa;width:100px;">From</td>
              <td style="padding:12px 18px;font-size:13px;color:#18181b;border-bottom:1px solid #f4f4f5;">${escapeHtml(data.userName)} (${escapeHtml(data.userEmail)})</td>
            </tr>
            <tr>
              <td style="padding:12px 18px;font-size:12px;font-weight:600;color:#71717a;background:#fafafa;vertical-align:top;">Message</td>
              <td style="padding:12px 18px;font-size:13px;line-height:1.7;color:#52525b;white-space:pre-wrap;">${escapeHtml(data.message)}</td>
            </tr>
          </table>
          <a href="${ticketUrl}" style="display:inline-block;background:#18181b;color:#fff;font-weight:700;font-size:14px;text-decoration:none;padding:14px 28px;border-radius:8px;">Open Ticket &rarr;</a>
        </td>
      </tr>
    `),
  })
}

// ── Support ticket status changed ─────────────────────────────────────────────
export async function sendTicketStatusEmail(data: {
  to: string; userName: string; subject: string; ticketId: string
  newStatus: string; adminNote?: string | null
}) {
  const ticketUrl = `${APP_URL}/dashboard/support/${data.ticketId}`
  const statusMap: Record<string, { label: string; body: string; bar: string }> = {
    in_progress: { label: 'In Progress', bar: '#2563eb', body: 'Our support team has picked up your ticket and is actively working on it.' },
    resolved:    { label: 'Resolved',    bar: '#16a34a', body: 'Your support ticket has been marked as resolved. If your issue persists, you can reply to reopen it.' },
    closed:      { label: 'Closed',      bar: '#71717a', body: 'Your support ticket has been closed. If you need further assistance, please open a new ticket.' },
  }
  const s = statusMap[data.newStatus] ?? { label: data.newStatus, bar: '#F5A623', body: `Your ticket status has been updated to ${data.newStatus}.` }
  await resend.emails.send({
    from: FROM,
    to: data.to,
    subject: `Support ticket update: ${s.label} — EezzyTrade`,
    html: emailLayout(`
      <tr><td style="background:${s.bar};height:4px;font-size:0;line-height:0;">&nbsp;</td></tr>
      <tr>
        <td style="padding:40px 40px 36px;">
          <p style="margin:0 0 6px;font-size:11px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:#a1a1aa;">Ticket update</p>
          <h2 style="margin:0 0 8px;font-size:24px;font-weight:800;color:#18181b;">${data.subject}</h2>
          <p style="margin:0 0 20px;font-size:13px;color:#a1a1aa;">Status changed to <strong style="color:#18181b;">${s.label}</strong></p>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.8;color:#52525b;">Hi ${data.userName}, ${s.body}</p>
          ${data.adminNote ? `<div style="background:#f9fafb;border-left:3px solid #d4d4d8;padding:14px 18px;border-radius:0 8px 8px 0;margin-bottom:24px;"><p style="margin:0;font-size:13px;line-height:1.7;color:#52525b;"><strong style="color:#18181b;">Note:</strong> ${data.adminNote}</p></div>` : ''}
          <a href="${ticketUrl}" style="display:inline-block;background:#F5A623;color:#18181b;font-weight:700;font-size:14px;text-decoration:none;padding:14px 28px;border-radius:8px;">View Ticket &rarr;</a>
        </td>
      </tr>
    `),
  })
}

// ── Admin alert — user replied to ticket ──────────────────────────────────────
// toEmail: the claiming admin's personal email. Falls back to ADMIN_EMAIL if unclaimed.
export async function sendAdminUserReplyAlert(data: {
  userName: string; userEmail: string; subject: string; ticketId: string; message: string
  toEmail?: string
}) {
  const recipient = data.toEmail ?? ADMIN_EMAIL
  if (!recipient) return
  const ticketUrl = `${APP_URL}/admin/support/${data.ticketId}`
  await resend.emails.send({
    from: FROM,
    to: recipient,
    subject: `User replied: ${data.subject} — EezzyTrade Support`,
    html: emailLayout(`
      <tr><td style="background:#F5A623;height:4px;font-size:0;line-height:0;">&nbsp;</td></tr>
      <tr>
        <td style="padding:40px 40px 36px;">
          <p style="margin:0 0 6px;font-size:11px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:#a1a1aa;">User reply</p>
          <h2 style="margin:0 0 20px;font-size:22px;font-weight:800;color:#18181b;">${data.subject}</h2>
          <table cellpadding="0" cellspacing="0" width="100%" style="border:1px solid #e4e4e7;border-radius:8px;overflow:hidden;margin-bottom:20px;">
            <tr>
              <td style="padding:12px 18px;font-size:12px;font-weight:600;color:#71717a;border-bottom:1px solid #f4f4f5;background:#fafafa;width:100px;">From</td>
              <td style="padding:12px 18px;font-size:13px;color:#18181b;border-bottom:1px solid #f4f4f5;">${data.userName} (${data.userEmail})</td>
            </tr>
            <tr>
              <td style="padding:12px 18px;font-size:12px;font-weight:600;color:#71717a;background:#fafafa;vertical-align:top;">Message</td>
              <td style="padding:12px 18px;font-size:13px;line-height:1.7;color:#52525b;">${data.message}</td>
            </tr>
          </table>
          <a href="${ticketUrl}" style="display:inline-block;background:#18181b;color:#fff;font-weight:700;font-size:14px;text-decoration:none;padding:14px 28px;border-radius:8px;">Reply in Admin &rarr;</a>
        </td>
      </tr>
    `),
  })
}

// ── Support reply email ────────�����──────────────────────────────────────────────
export async function sendSupportReplyEmail(data: {
  to: string
  userName: string
  subject: string
  message: string
  ticketId: string
}) {
  const ticketUrl = `${APP_URL}/dashboard/support/${data.ticketId}`
  await resend.emails.send({
    from: FROM,
    to: data.to,
    subject: `Re: ${data.subject} — EezzyTrade Support`,
    html: emailLayout(`
      <!-- Amber top bar -->
      <tr>
        <td style="background:#F5A623;height:4px;font-size:0;line-height:0;">&nbsp;</td>
      </tr>
      <tr>
        <td style="padding:40px 40px 36px;">
          <p style="margin:0 0 6px;font-size:11px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:#a1a1aa;">Support reply</p>
          <h2 style="margin:0 0 20px;font-size:22px;font-weight:800;color:#18181b;">${data.subject}</h2>
          <p style="margin:0 0 20px;font-size:14px;color:#52525b;">Hi ${data.userName}, our support team has replied to your ticket:</p>
          <div style="background:#fffbeb;border-left:3px solid #F5A623;padding:16px 20px;border-radius:0 8px 8px 0;margin-bottom:28px;">
            <p style="margin:0;font-size:14px;line-height:1.7;color:#18181b;">${data.message}</p>
          </div>
          <a href="${ticketUrl}"
             style="display:inline-block;background:#F5A623;color:#18181b;font-weight:700;font-size:14px;text-decoration:none;padding:14px 28px;border-radius:8px;">
            View Ticket &rarr;
          </a>
        </td>
      </tr>
    `),
  })
}

// ── Order placed confirmation ─────────────────────────────────────────────────
export async function sendOrderPlacedEmail(data: {
  to: string
  userName: string
  orderNumber: string
  orderId: string
  type: 'buy' | 'sell'
  assetAmount: string
  assetSymbol: string
  fiatAmount: string
  rate: string
}) {
  const orderUrl = `${APP_URL}/dashboard/orders/${data.orderId}`
  const isBuy = data.type === 'buy'
  const nextStep = isBuy
    ? 'Please complete your GHS payment to the account details shown in your order to proceed.'
    : 'Please send the crypto to the wallet address shown in your order, then upload your transaction proof.'

  await resend.emails.send({
    from: FROM,
    to: data.to,
    subject: `Order ${data.orderNumber} placed — EezzyTrade`,
    html: emailLayout(`
      <!-- Amber top bar -->
      <tr>
        <td style="background:#F5A623;height:4px;font-size:0;line-height:0;">&nbsp;</td>
      </tr>
      <tr>
        <td style="padding:40px 40px 32px;">
          <p style="margin:0 0 6px;font-size:11px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:#a1a1aa;">${isBuy ? 'Buy' : 'Sell'} order confirmed</p>
          <h2 style="margin:0 0 4px;font-size:26px;font-weight:800;color:#18181b;">${data.orderNumber}</h2>
          <p style="margin:0 0 28px;font-size:14px;color:#a1a1aa;">Hi ${data.userName}, your order has been received.</p>

          <!-- Order details table -->
          <table cellpadding="0" cellspacing="0" width="100%" style="border:1px solid #e4e4e7;border-radius:8px;overflow:hidden;margin-bottom:24px;">
            <tr style="background:#fafafa;">
              <td style="padding:12px 18px;font-size:12px;font-weight:600;color:#71717a;border-bottom:1px solid #f4f4f5;width:130px;">Order</td>
              <td style="padding:12px 18px;font-size:13px;color:#18181b;border-bottom:1px solid #f4f4f5;">${data.orderNumber}</td>
            </tr>
            <tr>
              <td style="padding:12px 18px;font-size:12px;font-weight:600;color:#71717a;border-bottom:1px solid #f4f4f5;background:#fafafa;">Type</td>
              <td style="padding:12px 18px;font-size:13px;color:#18181b;border-bottom:1px solid #f4f4f5;text-transform:capitalize;">${data.type}</td>
            </tr>
            <tr>
              <td style="padding:12px 18px;font-size:12px;font-weight:600;color:#71717a;border-bottom:1px solid #f4f4f5;background:#fafafa;">Amount</td>
              <td style="padding:12px 18px;font-size:14px;font-weight:800;color:#d97706;border-bottom:1px solid #f4f4f5;">${data.assetAmount} ${data.assetSymbol}</td>
            </tr>
            <tr>
              <td style="padding:12px 18px;font-size:12px;font-weight:600;color:#71717a;border-bottom:1px solid #f4f4f5;background:#fafafa;">Fiat value</td>
              <td style="padding:12px 18px;font-size:13px;color:#18181b;border-bottom:1px solid #f4f4f5;">GHS ${Number(data.fiatAmount).toLocaleString()}</td>
            </tr>
            <tr>
              <td style="padding:12px 18px;font-size:12px;font-weight:600;color:#71717a;background:#fafafa;">Rate</td>
              <td style="padding:12px 18px;font-size:13px;color:#18181b;">GHS ${Number(data.rate).toLocaleString()} / ${data.assetSymbol}</td>
            </tr>
          </table>

          <!-- Next step callout -->
          <div style="background:#fffbeb;border-left:3px solid #F5A623;padding:14px 18px;border-radius:0 8px 8px 0;margin-bottom:28px;">
            <p style="margin:0;font-size:13px;line-height:1.7;color:#18181b;"><strong style="color:#d97706;">Next step:</strong> ${nextStep}</p>
          </div>

          <a href="${orderUrl}"
             style="display:inline-block;background:#F5A623;color:#18181b;font-weight:700;font-size:14px;text-decoration:none;padding:14px 28px;border-radius:8px;">
            View Order &rarr;
          </a>
        </td>
      </tr>
    `),
  })
}

// ── Order status update ───────────────────────────────────────────────────────
export async function sendOrderStatusEmail(data: {
  to: string
  userName: string
  orderNumber: string
  orderId: string
  type: 'buy' | 'sell'
  assetAmount: string
  assetSymbol: string
  fiatAmount: string
  status: string
  adminNote?: string | null
  details?: { label: string; value: string | null | undefined; mono?: boolean }[]
}) {
  const orderUrl = `${APP_URL}/dashboard/orders/${data.orderId}`
  const extraRows = (data.details ?? []).filter(d => d.value).map(d => detailRow(d.label, d.value!, d.mono)).join('')

  const statusMessages: Record<string, { heading: string; body: string; bar: string }> = {
    processing: {
      heading: 'Your order is being processed',
      body: 'Our team has picked up your order and is processing it. We will update you once it is confirmed.',
      bar: '#2563eb',
    },
    awaiting_payment: {
      heading: 'Awaiting your payment',
      body: 'Please complete your GHS payment to the account shown in your order to continue.',
      bar: '#F5A623',
    },
    awaiting_confirmation: {
      heading: 'Payment received — confirming',
      body: 'We have received your payment and are confirming the transaction. This usually takes a few minutes.',
      bar: '#F5A623',
    },
    completed: {
      heading: 'Order completed',
      body: data.type === 'buy'
        ? 'Your crypto has been sent to your wallet address. Thank you for trading with EezzyTrade!'
        : 'Your GHS payment has been sent to your account. Thank you for trading with EezzyTrade!',
      bar: '#16a34a',
    },
    cancelled: {
      heading: 'Order cancelled',
      body: 'Your order has been cancelled. If you believe this is an error, please contact our support team.',
      bar: '#dc2626',
    },
  }

  const msg = statusMessages[data.status] ?? {
    heading: 'Order status updated',
    body: `Your order status has been updated to: ${data.status.replace(/_/g, ' ')}.`,
    bar: '#F5A623',
  }

  await resend.emails.send({
    from: FROM,
    to: data.to,
    subject: `Order ${data.orderNumber} — ${msg.heading} — EezzyTrade`,
    html: emailLayout(`
      <!-- Status colour bar -->
      <tr>
        <td style="background:${msg.bar};height:4px;font-size:0;line-height:0;">&nbsp;</td>
      </tr>
      <tr>
        <td style="padding:40px 40px 32px;">
          <p style="margin:0 0 8px;font-size:11px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:#a1a1aa;">Order update</p>
          <h2 style="margin:0 0 8px;font-size:24px;font-weight:800;color:#18181b;">${msg.heading}</h2>
          <p style="margin:0 0 20px;font-size:13px;color:#a1a1aa;">Order ${data.orderNumber}</p>
          <p style="margin:0 0 24px;">${statusBadge(data.status)}</p>

          <p style="margin:0 0 20px;font-size:14px;line-height:1.8;color:#52525b;">Hi ${data.userName},</p>

          <!-- Summary row -->
          <table cellpadding="0" cellspacing="0" width="100%" style="border:1px solid #e4e4e7;border-radius:8px;overflow:hidden;margin-bottom:20px;">
            <tr>
              <td style="padding:12px 18px;font-size:12px;font-weight:600;color:#71717a;border-bottom:1px solid #f4f4f5;background:#fafafa;width:130px;">Amount</td>
              <td style="padding:12px 18px;font-size:14px;font-weight:800;color:#d97706;border-bottom:1px solid #f4f4f5;">${data.assetAmount} ${data.assetSymbol}</td>
            </tr>
            <tr>
              <td style="padding:12px 18px;font-size:12px;font-weight:600;color:#71717a;border-bottom:1px solid #f4f4f5;background:#fafafa;">Fiat value</td>
              <td style="padding:12px 18px;font-size:13px;color:#18181b;border-bottom:1px solid #f4f4f5;">GHS ${Number(data.fiatAmount).toLocaleString()}</td>
            </tr>
            ${extraRows}
          </table>

          <p style="margin:0 0 24px;font-size:14px;line-height:1.8;color:#52525b;">${msg.body}</p>

          ${data.adminNote ? `
          <div style="background:#f9fafb;border-left:3px solid #d4d4d8;padding:14px 18px;border-radius:0 8px 8px 0;margin-bottom:24px;">
            <p style="margin:0;font-size:13px;line-height:1.7;color:#52525b;"><strong style="color:#18181b;">Note from our team:</strong> ${escapeHtml(data.adminNote)}</p>
          </div>` : ''}

          <a href="${orderUrl}"
             style="display:inline-block;background:#F5A623;color:#18181b;font-weight:700;font-size:14px;text-decoration:none;padding:14px 28px;border-radius:8px;">
            View Order &rarr;
          </a>
        </td>
      </tr>
    `),
  })
}

// ── Admin alert sent when an order is reset to pending ────────────────────────
export async function sendOrderResetAdminAlert(data: {
  adminEmail: string
  adminName: string
  resetByName: string
  resetByEmail: string
  resetByRole: string
  orderNumber: string
  orderId: string
  previousStatus: string
  reason: string
}) {
  if (!data.adminEmail) return
  const orderUrl = `${APP_URL}/admin/orders/${data.orderId}`
  await resend.emails.send({
    from: FROM,
    to: data.adminEmail,
    subject: `Order ${data.orderNumber} reset to pending — EezzyTrade Admin`,
    html: emailLayout(`
      <!-- Red alert bar -->
      <tr>
        <td style="background:#dc2626;height:4px;font-size:0;line-height:0;">&nbsp;</td>
      </tr>
      <tr>
        <td style="padding:40px 40px 36px;">
          <p style="margin:0 0 8px;font-size:11px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:#a1a1aa;">Admin alert</p>
          <h2 style="margin:0 0 6px;font-size:22px;font-weight:800;color:#18181b;">Order reset to pending</h2>
          <p style="margin:0 0 24px;font-size:13px;color:#a1a1aa;">Order ${data.orderNumber}</p>

          <p style="margin:0 0 20px;font-size:14px;line-height:1.8;color:#52525b;">Hi ${data.adminName},</p>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.8;color:#52525b;">
            An order you were involved in has been reset back to <strong style="color:#18181b;">pending</strong> by a senior admin.
          </p>

          <table cellpadding="0" cellspacing="0" width="100%" style="border:1px solid #e4e4e7;border-radius:8px;overflow:hidden;margin-bottom:20px;">
            <tr>
              <td style="padding:12px 18px;font-size:12px;font-weight:600;color:#71717a;border-bottom:1px solid #f4f4f5;background:#fafafa;width:140px;">Order</td>
              <td style="padding:12px 18px;font-size:13px;font-weight:700;color:#18181b;border-bottom:1px solid #f4f4f5;">${data.orderNumber}</td>
            </tr>
            <tr>
              <td style="padding:12px 18px;font-size:12px;font-weight:600;color:#71717a;border-bottom:1px solid #f4f4f5;background:#fafafa;">Previous status</td>
              <td style="padding:12px 18px;font-size:13px;color:#18181b;border-bottom:1px solid #f4f4f5;">${data.previousStatus.replace(/_/g, ' ')}</td>
            </tr>
            <tr>
              <td style="padding:12px 18px;font-size:12px;font-weight:600;color:#71717a;border-bottom:1px solid #f4f4f5;background:#fafafa;">Reset by</td>
              <td style="padding:12px 18px;font-size:13px;color:#18181b;border-bottom:1px solid #f4f4f5;">${data.resetByName} (${data.resetByRole}) — ${data.resetByEmail}</td>
            </tr>
            <tr>
              <td style="padding:12px 18px;font-size:12px;font-weight:600;color:#71717a;background:#fafafa;">Reason</td>
              <td style="padding:12px 18px;font-size:13px;color:#18181b;">${data.reason || 'No reason provided'}</td>
            </tr>
          </table>

          <a href="${orderUrl}"
             style="display:inline-block;background:#18181b;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;padding:14px 28px;border-radius:8px;">
            View Order &rarr;
          </a>
        </td>
      </tr>
    `),
  })
}

// ── Admin alert sent when a new user signs up ─────────────────────────────────
export async function sendAdminNewUserAlert(user: { name: string; email: string; accountType?: string }) {
  if (!ADMIN_EMAIL) return
  await resend.emails.send({
    from: FROM,
    to: ADMIN_EMAIL,
    subject: `New user signup: ${user.name} — EezzyTrade`,
    html: emailLayout(`
      <tr>
        <td style="padding:40px 40px 36px;">
          <p style="margin:0 0 8px;font-size:11px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:#a1a1aa;">New signup</p>
          <h2 style="margin:0 0 20px;font-size:22px;font-weight:800;color:#18181b;">New user registered</h2>
          <table cellpadding="0" cellspacing="0" width="100%" style="border:1px solid #e4e4e7;border-radius:8px;overflow:hidden;">
            <tr>
              <td style="padding:12px 18px;font-size:12px;font-weight:600;color:#71717a;border-bottom:1px solid #f4f4f5;background:#fafafa;width:130px;">Name</td>
              <td style="padding:12px 18px;font-size:13px;color:#18181b;border-bottom:1px solid #f4f4f5;">${user.name}</td>
            </tr>
            <tr>
              <td style="padding:12px 18px;font-size:12px;font-weight:600;color:#71717a;background:#fafafa;">Email</td>
              <td style="padding:12px 18px;font-size:13px;color:#18181b;">${user.email}</td>
            </tr>
          </table>
        </td>
      </tr>
    `),
  })
}

// ── Waitlist signup notification (to the CEO's Zoho inbox) ────────────────────
const WAITLIST_NOTIFY_EMAIL = 'md@eezzygroup.com'

export async function sendWaitlistAdminAlert(data: { fullName: string; email: string; position: number }) {
  await resend.emails.send({
    from: FROM,
    to: WAITLIST_NOTIFY_EMAIL,
    subject: `New waitlist signup: ${data.fullName} — EezzyTrade`,
    html: emailLayout(`
      <tr>
        <td style="padding:40px 40px 36px;">
          <p style="margin:0 0 8px;font-size:11px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:#a1a1aa;">Waitlist</p>
          <h2 style="margin:0 0 20px;font-size:22px;font-weight:800;color:#18181b;">New person joined the waitlist</h2>
          <table cellpadding="0" cellspacing="0" width="100%" style="border:1px solid #e4e4e7;border-radius:8px;overflow:hidden;">
            <tr>
              <td style="padding:12px 18px;font-size:12px;font-weight:600;color:#71717a;border-bottom:1px solid #f4f4f5;background:#fafafa;width:130px;">Name</td>
              <td style="padding:12px 18px;font-size:13px;color:#18181b;border-bottom:1px solid #f4f4f5;">${data.fullName}</td>
            </tr>
            <tr>
              <td style="padding:12px 18px;font-size:12px;font-weight:600;color:#71717a;border-bottom:1px solid #f4f4f5;background:#fafafa;">Email</td>
              <td style="padding:12px 18px;font-size:13px;color:#18181b;border-bottom:1px solid #f4f4f5;">${data.email}</td>
            </tr>
            <tr>
              <td style="padding:12px 18px;font-size:12px;font-weight:600;color:#71717a;background:#fafafa;">Position</td>
              <td style="padding:12px 18px;font-size:13px;color:#18181b;">#${data.position}</td>
            </tr>
          </table>
        </td>
      </tr>
    `),
  })
}

// ── Payment account change alert (to the CEO) ─────────────────────────────────
// Deposit addresses and payout numbers decide where customer money goes, so
// every change is reported out-of-band to catch a malicious edit quickly.
function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export async function sendPaymentAccountChangeAlert(data: {
  action: 'created' | 'updated' | 'enabled' | 'disabled' | 'deleted'
  actorName: string
  actorEmail: string
  actorRole: string
  accountName: string
  accountNumber: string
  provider: string
  type: string
  ip: string
}) {
  const rows: [string, string][] = [
    ['Action', data.action.toUpperCase()],
    ['Changed by', `${data.actorName} (${data.actorEmail})`],
    ['Role', data.actorRole],
    ['Type', data.type],
    ['Provider', data.provider],
    ['Account name', data.accountName],
    ['Address / number', data.accountNumber],
    ['IP address', data.ip],
    ['Time (UTC)', new Date().toISOString().replace('T', ' ').slice(0, 19)],
  ]

  await resend.emails.send({
    from: FROM,
    to: WAITLIST_NOTIFY_EMAIL,
    subject: `[Security] Payment account ${data.action}: ${data.accountName} — EezzyTrade`,
    html: emailLayout(`
      <tr>
        <td style="padding:40px 40px 36px;">
          <p style="margin:0 0 8px;font-size:11px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:#dc2626;">Security alert</p>
          <h2 style="margin:0 0 12px;font-size:22px;font-weight:800;color:#18181b;">A payment account was ${data.action}</h2>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#52525b;">
            Deposit addresses and payout numbers control where customer funds are sent. If you did not expect this change, disable the account in the admin panel and revoke the admin&apos;s access immediately.
          </p>
          <table cellpadding="0" cellspacing="0" width="100%" style="border:1px solid #e4e4e7;border-radius:8px;overflow:hidden;">
            ${rows
              .map(
                ([label, value], i) => `
              <tr>
                <td style="padding:12px 18px;font-size:12px;font-weight:600;color:#71717a;background:#fafafa;width:150px;${i < rows.length - 1 ? 'border-bottom:1px solid #f4f4f5;' : ''}">${label}</td>
                <td style="padding:12px 18px;font-size:13px;color:#18181b;word-break:break-all;${i < rows.length - 1 ? 'border-bottom:1px solid #f4f4f5;' : ''}">${escapeHtml(value)}</td>
              </tr>`,
              )
              .join('')}
          </table>
        </td>
      </tr>
    `),
  })
}

// ── Account locked notification ───────────────────────────────────────────────
export async function sendAccountLockedEmail(data: { to: string; name: string; lockedUntil: Date }) {
  const resetUrl = `${APP_URL}/forgot-password`
  const unlockTime = data.lockedUntil.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZoneName: 'short' })
  await resend.emails.send({
    from: FROM,
    to: data.to,
    subject: 'Your EezzyTrade account has been temporarily locked',
    html: emailLayout(`
      <tr><td style="background:#ef4444;height:4px;font-size:0;line-height:0;">&nbsp;</td></tr>
      <tr>
        <td style="padding:40px 40px 36px;">
          <p style="margin:0 0 8px;font-size:11px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:#a1a1aa;">Security alert</p>
          <h2 style="margin:0 0 20px;font-size:22px;font-weight:800;color:#18181b;">Account temporarily locked</h2>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.8;color:#52525b;">
            Hi ${data.name}, we detected 5 consecutive failed login attempts on your EezzyTrade account.
            To protect your account, access has been temporarily locked until <strong>${unlockTime}</strong>.
          </p>
          <p style="margin:0 0 24px;font-size:14px;line-height:1.8;color:#52525b;">
            If this was you, simply wait 15 minutes and try again. If you forgot your password, reset it now.
          </p>
          <a href="${resetUrl}"
             style="display:inline-block;background:#18181b;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;padding:14px 28px;border-radius:8px;margin-bottom:24px;">
            Reset my password &rarr;
          </a>
          <p style="margin:0;font-size:13px;color:#a1a1aa;">
            If you did not attempt to sign in, please reset your password immediately to secure your account.
          </p>
        </td>
      </tr>
    `),
  })
}

// ── Admin alert: user submitted payment proof ─────────────────────────────────
export async function sendProofSubmittedAdminAlert(data: {
  recipients: string[]
  userName: string
  userEmail: string
  orderNumber: string
  orderId: string
  transactionId: string
  type?: string
  assetAmount?: string
  assetSymbol?: string
  fiatAmount?: string
  rate?: string
  network?: string | null
  walletAddress?: string | null
}) {
  if (!data.recipients.length) return
  const orderUrl = `${APP_URL}/admin/orders/${data.orderId}`
  const isBuy = data.type === 'buy'
  const tradeLabel = data.type ? `${isBuy ? 'Buy' : 'Sell'} ${data.assetAmount ?? ''} ${data.assetSymbol ?? ''}`.trim() : ''
  const rows = [
    detailRow('User', `${data.userName} (${data.userEmail})`),
    detailRow('Order', data.orderNumber),
    data.type ? detailRow('Trade', tradeLabel) : '',
    data.fiatAmount ? detailRow('GHS value', `GHS ${Number(data.fiatAmount).toLocaleString()}`) : '',
    data.rate && data.assetSymbol ? detailRow('Rate', `GHS ${Number(data.rate).toLocaleString()} / ${data.assetSymbol}`) : '',
    data.network ? detailRow('Network', data.network) : '',
    data.walletAddress ? detailRow(isBuy ? 'Send crypto to' : 'User wallet', data.walletAddress, true) : '',
    detailRow(isBuy ? 'Payment reference' : 'Transaction hash', data.transactionId, true),
  ].join('')
  await resend.emails.send({
    from: FROM,
    to: data.recipients,
    subject: `New ${data.type ?? ''} trade — ${tradeLabel || 'Order'} (${data.orderNumber})`.replace(/\s+/g, ' '),
    html: emailLayout(`
      <tr><td style="background:#F5A623;height:4px;font-size:0;line-height:0;">&nbsp;</td></tr>
      <tr>
        <td style="padding:40px 40px 36px;">
          <p style="margin:0 0 8px;font-size:11px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:#a1a1aa;">New trade · Action required</p>
          <h2 style="margin:0 0 6px;font-size:22px;font-weight:800;color:#18181b;">${escapeHtml(tradeLabel || 'Payment proof submitted')}</h2>
          <p style="margin:0 0 24px;font-size:13px;color:#a1a1aa;">Order ${escapeHtml(data.orderNumber)}</p>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.8;color:#52525b;">
            ${isBuy
              ? 'A customer has paid and uploaded their payment receipt. Confirm the GHS payment, then send the crypto.'
              : 'A customer has sent crypto and submitted their transaction hash. Confirm receipt, then pay out the GHS.'}
          </p>
          <table cellpadding="0" cellspacing="0" width="100%" style="border:1px solid #e4e4e7;border-radius:8px;overflow:hidden;margin-bottom:24px;">
            ${rows}
          </table>
          <a href="${orderUrl}"
             style="display:inline-block;background:#18181b;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;padding:14px 28px;border-radius:8px;">
            Review Order &rarr;
          </a>
        </td>
      </tr>
    `),
  })
}

function detailRow(label: string, value: string, mono = false) {
  return `
            <tr>
              <td style="padding:12px 18px;font-size:12px;font-weight:600;color:#71717a;border-bottom:1px solid #f4f4f5;background:#fafafa;width:140px;vertical-align:top;">${escapeHtml(label)}</td>
              <td style="padding:12px 18px;font-size:13px;color:#18181b;border-bottom:1px solid #f4f4f5;word-break:break-all;${mono ? 'font-family:monospace;' : ''}">${escapeHtml(value)}</td>
            </tr>`
}

type ConversionEmailData = {
  conversionNumber: string
  fromAmount: string
  fromAssetSymbol: string
  toAmount: string
  toAssetSymbol: string
  receiveWalletAddress: string
  receiveWalletNetwork: string
  txHash?: string | null
}

function conversionRows(c: ConversionEmailData) {
  return [
    detailRow('Conversion', c.conversionNumber),
    detailRow('You send', `${c.fromAmount} ${c.fromAssetSymbol}`),
    detailRow('You receive', `${c.toAmount} ${c.toAssetSymbol}`),
    detailRow('Receive network', c.receiveWalletNetwork),
    detailRow('Receive wallet', c.receiveWalletAddress, true),
    c.txHash ? detailRow('Deposit tx hash', c.txHash, true) : '',
  ].join('')
}

// ── Admin alert: new conversion submitted ─────────────────────────────────────
export async function sendConversionSubmittedAdminAlert(data: ConversionEmailData & {
  recipients: string[]
  userName: string
  userEmail: string
}) {
  if (!data.recipients.length) return
  await resend.emails.send({
    from: FROM,
    to: data.recipients,
    subject: `New conversion — ${data.fromAmount} ${data.fromAssetSymbol} → ${data.toAssetSymbol} (${data.conversionNumber})`,
    html: emailLayout(`
      <tr><td style="background:#F5A623;height:4px;font-size:0;line-height:0;">&nbsp;</td></tr>
      <tr>
        <td style="padding:40px 40px 36px;">
          <p style="margin:0 0 8px;font-size:11px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:#a1a1aa;">New trade · Action required</p>
          <h2 style="margin:0 0 20px;font-size:22px;font-weight:800;color:#18181b;">${escapeHtml(`${data.fromAssetSymbol} → ${data.toAssetSymbol} conversion`)}</h2>
          <table cellpadding="0" cellspacing="0" width="100%" style="border:1px solid #e4e4e7;border-radius:8px;overflow:hidden;margin-bottom:24px;">
            ${detailRow('User', `${data.userName} (${data.userEmail})`)}
            ${conversionRows(data)}
          </table>
          <a href="${APP_URL}/admin/conversions" style="display:inline-block;background:#18181b;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;padding:14px 28px;border-radius:8px;">Review Conversion &rarr;</a>
        </td>
      </tr>
    `),
  })
}

// ── User: conversion completed / cancelled ────────────────────────────────────
export async function sendConversionStatusEmail(data: ConversionEmailData & {
  to: string
  userName: string
  status: string
  adminNote?: string | null
}) {
  const completed = data.status === 'completed'
  const heading = completed ? 'Conversion completed' : data.status === 'cancelled' ? 'Conversion cancelled' : 'Conversion updated'
  const body = completed
    ? `Your ${escapeHtml(`${data.toAmount} ${data.toAssetSymbol}`)} has been sent to your wallet. Thank you for trading with EezzyTrade!`
    : data.status === 'cancelled'
      ? 'Your conversion has been cancelled. If you believe this is an error, please contact our support team.'
      : `Your conversion status is now ${escapeHtml(data.status.replace(/_/g, ' '))}.`
  await resend.emails.send({
    from: FROM,
    to: data.to,
    subject: `${heading} — ${data.conversionNumber} — EezzyTrade`,
    html: emailLayout(`
      <tr><td style="background:${completed ? '#16a34a' : data.status === 'cancelled' ? '#dc2626' : '#F5A623'};height:4px;font-size:0;line-height:0;">&nbsp;</td></tr>
      <tr>
        <td style="padding:40px 40px 32px;">
          <p style="margin:0 0 8px;font-size:11px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:#a1a1aa;">Conversion update</p>
          <h2 style="margin:0 0 20px;font-size:24px;font-weight:800;color:#18181b;">${heading}</h2>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.8;color:#52525b;">Hi ${escapeHtml(data.userName)}, ${body}</p>
          <table cellpadding="0" cellspacing="0" width="100%" style="border:1px solid #e4e4e7;border-radius:8px;overflow:hidden;margin-bottom:24px;">
            ${conversionRows(data)}
          </table>
          ${data.adminNote ? `<div style="background:#f9fafb;border-left:3px solid #d4d4d8;padding:14px 18px;border-radius:0 8px 8px 0;margin-bottom:24px;"><p style="margin:0;font-size:13px;line-height:1.7;color:#52525b;"><strong style="color:#18181b;">Note from our team:</strong> ${escapeHtml(data.adminNote)}</p></div>` : ''}
          <a href="${APP_URL}/dashboard/convert" style="display:inline-block;background:#F5A623;color:#18181b;font-weight:700;font-size:14px;text-decoration:none;padding:14px 28px;border-radius:8px;">View Conversions &rarr;</a>
        </td>
      </tr>
    `),
  })
}

// ── Landing page leads ("Trade Now (Instant)" and "Join Eezzy") ──────────────
export type LeadFlow = 'trade-now' | 'join'

const LEAD_NOTIFY_EMAILS = (process.env.LEAD_NOTIFY_EMAIL ?? WAITLIST_NOTIFY_EMAIL)
  .split(',')
  .map((address) => address.trim())
  .filter(Boolean)

const usdtFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })

// resend.emails.send() resolves with { error } instead of throwing, so surface failures explicitly.
async function sendLeadEmail(payload: { to: string | string[]; subject: string; html: string; replyTo?: string }) {
  if (!process.env.RESEND_API_KEY) {
    console.warn('RESEND_API_KEY is not set, skipping lead email:', payload.subject)
    return
  }
  const { error } = await resend.emails.send({ from: FROM, ...payload })
  if (error) throw new Error(`Resend rejected "${payload.subject}": ${error.message}`)
}

function leadRow(label: string, value: string, last = false) {
  const border = last ? '' : 'border-bottom:1px solid #f4f4f5;'
  return `<tr>
    <td style="padding:12px 18px;font-size:12px;font-weight:600;color:#71717a;${border}background:#fafafa;width:130px;">${label}</td>
    <td style="padding:12px 18px;font-size:13px;color:#18181b;${border}">${value}</td>
  </tr>`
}

function accessIdCode(accessId: string) {
  return `<code style="font-family:'Courier New',Courier,monospace;font-size:13px;font-weight:700;color:#18181b;word-break:break-all;">${escapeHtml(accessId)}</code>`
}

export async function sendAccessRequestAdminAlert(data: {
  accessId: string
  flow: LeadFlow
  email: string
  phone: string
  preferSignal: boolean
  name?: string | null
  tradeValueUsdt?: number | null
  source?: string | null
}) {
  if (!LEAD_NOTIFY_EMAILS.length) return
  const isTrade = data.flow === 'trade-now'
  const who = data.name ? escapeHtml(data.name) : escapeHtml(data.email)
  const value = data.tradeValueUsdt ? `${usdtFormat.format(data.tradeValueUsdt)} USDT` : null

  const rows = [
    leadRow('Access ID', accessIdCode(data.accessId)),
    data.name ? leadRow('Name', escapeHtml(data.name)) : '',
    value ? leadRow('Trade value', `<strong>${value}</strong>`) : '',
    leadRow('Email', escapeHtml(data.email)),
    leadRow('Phone', escapeHtml(data.phone)),
    data.source ? leadRow('Heard about us', escapeHtml(data.source)) : '',
    leadRow('Contact via', isTrade ? 'WhatsApp (sent to the desk)' : data.preferSignal ? 'Signal (preferred)' : 'Email / phone', true),
  ].join('')

  await sendLeadEmail({
    to: LEAD_NOTIFY_EMAILS,
    replyTo: data.email,
    subject: isTrade
      ? `New F2F trade: ${data.name ?? data.email}${value ? ` — ${value}` : ''} [${data.accessId.slice(0, 8)}]`
      : `New Join Eezzy request: ${data.email} [${data.accessId.slice(0, 8)}]`,
    html: emailLayout(`
      <tr><td style="background:#F5A623;height:4px;font-size:0;line-height:0;">&nbsp;</td></tr>
      <tr>
        <td style="padding:40px 40px 36px;">
          <p style="margin:0 0 8px;font-size:11px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:#a1a1aa;">${isTrade ? 'Trade Now (Instant)' : 'Join Eezzy'}</p>
          <h2 style="margin:0 0 20px;font-size:22px;font-weight:800;color:#18181b;">${isTrade ? `${who} wants to trade F2F` : `${who} asked to join EezzyTrade`}</h2>
          <table cellpadding="0" cellspacing="0" width="100%" style="border:1px solid #e4e4e7;border-radius:8px;overflow:hidden;">${rows}</table>
          ${isTrade ? '<p style="margin:20px 0 0;font-size:13px;line-height:1.7;color:#52525b;">They were sent to the desk WhatsApp with their details pre-written. Look out for their message.</p>' : ''}
        </td>
      </tr>
    `),
  })
}

export async function sendLeadConfirmationEmail(data: {
  accessId: string
  flow: LeadFlow
  to: string
  name?: string | null
  tradeValueUsdt?: number | null
}) {
  const isTrade = data.flow === 'trade-now'
  const greeting = data.name ? `Hi ${escapeHtml(data.name)},` : 'Hi there,'
  const value = data.tradeValueUsdt ? `${usdtFormat.format(data.tradeValueUsdt)} USDT` : null

  await sendLeadEmail({
    to: data.to,
    subject: isTrade ? 'We have your F2F trade request — EezzyTrade' : 'We have your request to join — EezzyTrade',
    html: emailLayout(`
      <tr><td style="background:#F5A623;height:4px;font-size:0;line-height:0;">&nbsp;</td></tr>
      <tr>
        <td style="padding:40px 40px 36px;">
          <p style="margin:0 0 8px;font-size:11px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:#a1a1aa;">${isTrade ? 'Face2Face desk' : 'Join Eezzy'}</p>
          <h2 style="margin:0 0 16px;font-size:24px;font-weight:800;color:#18181b;">${isTrade ? 'Your trade request is in' : 'Your request is in'}</h2>
          <p style="margin:0 0 14px;font-size:14px;line-height:1.8;color:#52525b;">${greeting}</p>
          <p style="margin:0 0 14px;font-size:14px;line-height:1.8;color:#52525b;">
            ${isTrade
              ? `Thanks for choosing EezzyTrade for your F2F trade${value ? ` of <strong style="color:#18181b;">${value}</strong>` : ''}. A member of our desk will continue with you on WhatsApp.`
              : 'Thanks for your interest in EezzyTrade. Our team will review your request and reach out to you shortly.'}
          </p>
          <div style="margin:0 0 20px;padding:16px 18px;background:#fafafa;border:1px solid #e4e4e7;border-radius:8px;">
            <p style="margin:0 0 6px;font-size:11px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:#a1a1aa;">Your unique Access ID</p>
            <p style="margin:0 0 8px;">${accessIdCode(data.accessId)}</p>
            <p style="margin:0;font-size:12px;line-height:1.7;color:#71717a;">Keep this safe. You will need it to sign in, and you can quote it to our team so we can find your request quickly.</p>
          </div>
          <p style="margin:0;font-size:12px;line-height:1.7;color:#a1a1aa;">EezzyTrade staff will never ask for your passwords, codes, or private keys.</p>
        </td>
      </tr>
    `),
  })
}
