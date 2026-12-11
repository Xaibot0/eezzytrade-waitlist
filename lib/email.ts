import { Resend } from 'resend'

const resend = new Resend(process.env.RESEND_API_KEY)

const FROM = process.env.RESEND_FROM_EMAIL ?? 'EezzyTrade <onboarding@resend.dev>'
const WAITLIST_NOTIFY_EMAIL = process.env.ADMIN_EMAIL || 'md@eezzygroup.com'

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function row(label: string, value: string, last = false) {
  const border = last ? '' : 'border-bottom:1px solid #f4f4f5;'
  return `<tr>
    <td style="padding:12px 18px;font-size:12px;font-weight:600;color:#71717a;${border}background:#fafafa;width:130px;">${label}</td>
    <td style="padding:12px 18px;font-size:13px;color:#18181b;${border}">${value}</td>
  </tr>`
}

export async function sendWaitlistAdminAlert(data: { fullName: string; email: string; position: number }) {
  if (!process.env.RESEND_API_KEY) return

  await resend.emails.send({
    from: FROM,
    to: WAITLIST_NOTIFY_EMAIL,
    subject: `New waitlist signup: ${data.fullName} — EezzyTrade`,
    html: `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:40px 0;background:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#18181b;">
  <table width="580" align="center" cellpadding="0" cellspacing="0" style="max-width:580px;width:100%;">
    <tr><td style="padding:0 0 20px;"><span style="font-size:20px;font-weight:800;color:#18181b;">Eezzy<span style="color:#F5A623;">Trade</span></span></td></tr>
    <tr><td style="background:#ffffff;border-radius:12px;border:1px solid #e4e4e7;padding:40px;">
      <p style="margin:0 0 8px;font-size:11px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:#a1a1aa;">Waitlist</p>
      <h2 style="margin:0 0 20px;font-size:22px;font-weight:800;color:#18181b;">New person joined the waitlist</h2>
      <table cellpadding="0" cellspacing="0" width="100%" style="border:1px solid #e4e4e7;border-radius:8px;overflow:hidden;">
        ${row('Name', escapeHtml(data.fullName))}
        ${row('Email', escapeHtml(data.email))}
        ${row('Position', `#${data.position}`, true)}
      </table>
    </td></tr>
  </table>
</body>
</html>`,
  })
}
