import type { EmailCategory } from '@/lib/types/integrations';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapPennyWiseShell(options: {
  title: string;
  preheader: string;
  badge: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote?: string;
}): string {
  const safeTitle = escapeHtml(options.title);
  const safePreheader = escapeHtml(options.preheader);
  const safeBadge = escapeHtml(options.badge);
  const safeFooter = escapeHtml(
    options.footerNote ||
      'You received this notification from PennyWise Student based on your notification preferences.'
  );

  const ctaSection =
    options.ctaLabel && options.ctaUrl
      ? `<div style="margin-top:24px;text-align:center;">
          <a href="${escapeHtml(options.ctaUrl)}" style="display:inline-block;background-color:#059669;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;padding:12px 24px;border-radius:12px;">
            ${escapeHtml(options.ctaLabel)}
          </a>
        </div>`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;">
  <div style="display:none;max-height:0;overflow:hidden;">${safePreheader}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background-color:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background:linear-gradient(135deg,#059669 0%,#0f766e 100%);padding:24px 28px;color:#ffffff;">
              <div style="font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;opacity:0.9;">
                ₹ PennyWise Student · ${safeBadge}
              </div>
              <h1 style="margin:8px 0 0;font-size:22px;line-height:1.3;font-weight:800;color:#ffffff;">
                ${safeTitle}
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px;font-size:14px;line-height:1.6;color:#334155;">
              ${options.bodyHtml}
              ${ctaSection}
            </td>
          </tr>
          <tr>
            <td style="background-color:#f8fafc;padding:18px 28px;border-top:1px solid #e2e8f0;font-size:11px;line-height:1.5;color:#64748b;">
              <div>${safeFooter}</div>
              <div style="margin-top:6px;">Currency: INR (₹) · Timezone: Asia/Kolkata · PennyWise Student Never Requests Bank PINs or OTPs via Email.</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildWelcomeEmailTemplate(params: {
  name: string;
  appUrl: string;
}): { subject: string; html: string } {
  const firstName = escapeHtml(params.name?.split(' ')[0] || 'Student');
  const subject = `Welcome to PennyWise Student, ${params.name?.split(' ')[0] || 'Friend'}!`;

  const html = wrapPennyWiseShell({
    badge: 'Welcome',
    title: `Welcome aboard, ${firstName}!`,
    preheader: 'Your smart student finance cockpit is ready.',
    ctaLabel: 'Open Your Dashboard',
    ctaUrl: params.appUrl,
    footerNote: 'Sent upon PennyWise Student account registration.',
    bodyHtml: `
      <p style="margin:0 0 14px;">Hi <strong>${firstName}</strong>,</p>
      <p style="margin:0 0 16px;">Your <strong>PennyWise Student</strong> workspace is set up to keep your campus finances clear, calm, and always on budget.</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#ecfdf5;border:1px solid #a7f3d0;border-radius:14px;padding:16px;">
        <tr><td>
          <div style="font-weight:700;color:#065f46;margin-bottom:8px;">What you can automate right away:</div>
          <ul style="margin:0;padding-left:18px;color:#064e3b;font-size:13px;">
            <li style="margin-bottom:6px;"><strong>Quick & AI Expense Logging:</strong> Record canteen, metro, or fee expenses in seconds.</li>
            <li style="margin-bottom:6px;"><strong>Smart Monthly & Category Budgets:</strong> Track remaining allowances with threshold alerts.</li>
            <li style="margin-bottom:6px;"><strong>AI Receipt Scanner (OCR.space):</strong> Extract totals, dates & merchants cleanly before saving.</li>
            <li style="margin-bottom:6px;"><strong>Savings Goals & Autopilot:</strong> Build emergency funds, trips, and gadget targets automatically.</li>
          </ul>
        </td></tr>
      </table>
    `,
  });

  return { subject, html };
}

export function buildFinancialReportEmailTemplate(params: {
  name: string;
  reportType: Extract<
    EmailCategory,
    'weekly_report' | 'monthly_report' | 'savings_progress' | 'budget_performance'
  >;
  periodLabel: string;
  totalIncomeFormatted: string;
  totalExpensesFormatted: string;
  remainingBudgetFormatted: string;
  budgetUtilization: number;
  savingsFormatted: string;
  topCategory: string;
  highlights: string[];
  appUrl: string;
}): { subject: string; html: string } {
  const firstName = escapeHtml(params.name?.split(' ')[0] || 'Student');
  const titleMap: Record<typeof params.reportType, string> = {
    weekly_report: `Weekly Spending Summary (${params.periodLabel})`,
    monthly_report: `Monthly Financial Health Report (${params.periodLabel})`,
    savings_progress: `Savings Goal Progress Update (${params.periodLabel})`,
    budget_performance: `Budget Performance Summary (${params.periodLabel})`,
  };
  const title = titleMap[params.reportType];
  const highlightItems = params.highlights
    .slice(0, 4)
    .map((h) => `<li style="margin-bottom:6px;">${escapeHtml(h)}</li>`)
    .join('');

  const html = wrapPennyWiseShell({
    badge: 'Financial Summary',
    title,
    preheader: `Total spent ${params.totalExpensesFormatted} · Budget used ${params.budgetUtilization}%`,
    ctaLabel: 'View Full Analytics & Exports',
    ctaUrl: `${params.appUrl}/reports`,
    bodyHtml: `
      <p style="margin:0 0 14px;">Hi <strong>${firstName}</strong>, here is your verified financial summary for <strong>${escapeHtml(params.periodLabel)}</strong>:</p>
      <table role="presentation" width="100%" cellspacing="8" cellpadding="0" style="margin:0 -8px 16px;">
        <tr>
          <td width="50%" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px;">
            <div style="font-size:11px;color:#64748b;font-weight:600;">Income Recorded</div>
            <div style="font-size:18px;font-weight:800;color:#059669;margin-top:4px;">${escapeHtml(params.totalIncomeFormatted)}</div>
          </td>
          <td width="50%" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px;">
            <div style="font-size:11px;color:#64748b;font-weight:600;">Expenses Recorded</div>
            <div style="font-size:18px;font-weight:800;color:#0f172a;margin-top:4px;">${escapeHtml(params.totalExpensesFormatted)}</div>
          </td>
        </tr>
        <tr>
          <td width="50%" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px;">
            <div style="font-size:11px;color:#64748b;font-weight:600;">Remaining Budget (${params.budgetUtilization}% used)</div>
            <div style="font-size:16px;font-weight:800;color:#0f172a;margin-top:4px;">${escapeHtml(params.remainingBudgetFormatted)}</div>
          </td>
          <td width="50%" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px;">
            <div style="font-size:11px;color:#64748b;font-weight:600;">Saved in Goals</div>
            <div style="font-size:16px;font-weight:800;color:#4f46e5;margin-top:4px;">${escapeHtml(params.savingsFormatted)}</div>
          </td>
        </tr>
      </table>
      <p style="margin:0 0 8px;"><strong>Top Category:</strong> ${escapeHtml(params.topCategory)}</p>
      ${highlightItems ? `<ul style="margin:0;padding-left:18px;font-size:13px;color:#475569;">${highlightItems}</ul>` : ''}
    `,
  });

  return { subject: `${title} — PennyWise Student`, html };
}

export function buildSmartNotificationEmailTemplate(params: {
  name: string;
  alertType: Extract<
    EmailCategory,
    'budget_alert' | 'budget_exceeded' | 'recurring_reminder' | 'savings_milestone'
  >;
  title: string;
  message: string;
  metricLabel?: string;
  metricValue?: string;
  ctaPath?: string;
  appUrl: string;
}): { subject: string; html: string } {
  const firstName = escapeHtml(params.name?.split(' ')[0] || 'Student');
  const isExceeded = params.alertType === 'budget_exceeded';
  const accentBg = isExceeded ? '#fff1f2' : '#ecfdf5';
  const accentBorder = isExceeded ? '#fecdd3' : '#a7f3d0';
  const accentText = isExceeded ? '#9f1239' : '#065f46';

  const html = wrapPennyWiseShell({
    badge: isExceeded ? 'Budget Alert' : 'Smart Alert',
    title: params.title,
    preheader: params.message,
    ctaLabel: 'Review in PennyWise',
    ctaUrl: `${params.appUrl}${params.ctaPath || '/budgets'}`,
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi <strong>${firstName}</strong>,</p>
      <div style="background-color:${accentBg};border:1px solid ${accentBorder};border-radius:14px;padding:16px;color:${accentText};margin-bottom:16px;">
        <p style="margin:0;font-weight:600;">${escapeHtml(params.message)}</p>
        ${
          params.metricLabel && params.metricValue
            ? `<div style="margin-top:10px;font-size:13px;"><strong>${escapeHtml(params.metricLabel)}:</strong> ${escapeHtml(params.metricValue)}</div>`
            : ''
        }
      </div>
      <p style="margin:0;font-size:13px;color:#64748b;">Adjust alert thresholds or notification rules anytime in Settings or AI Automation.</p>
    `,
  });

  return { subject: `${params.title} — PennyWise`, html };
}

export function buildAccountEmailTemplate(params: {
  name: string;
  accountType: Extract<EmailCategory, 'security_alert' | 'verification'>;
  title: string;
  detail: string;
  actionUrl?: string;
  appUrl: string;
}): { subject: string; html: string } {
  const firstName = escapeHtml(params.name?.split(' ')[0] || 'Student');
  const html = wrapPennyWiseShell({
    badge: params.accountType === 'security_alert' ? 'Security Notice' : 'Verification',
    title: params.title,
    preheader: params.detail,
    ctaLabel: params.actionUrl ? 'Verify / Review Account' : 'Open Settings',
    ctaUrl: params.actionUrl || `${params.appUrl}/settings`,
    footerNote: 'Essential security & verification email from PennyWise Student.',
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi <strong>${firstName}</strong>,</p>
      <p style="margin:0 0 14px;">${escapeHtml(params.detail)}</p>
      <p style="margin:0;font-size:12px;color:#64748b;">If you did not request this change, open Settings immediately and review your active session.</p>
    `,
  });

  return { subject: `${params.title} — PennyWise Security`, html };
}
