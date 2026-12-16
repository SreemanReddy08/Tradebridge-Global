/** Email templates. All interpolated values are HTML-escaped. */
export interface Rendered {
  subject: string;
  text: string;
  html: string;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function layout(title: string, body: string): string {
  return `<!doctype html><html><body style="margin:0;background:#fafaf8;font-family:-apple-system,Segoe UI,Inter,sans-serif;color:#1a1d21">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:40px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:16px;border:1px solid #e8eaed">
<tr><td style="padding:32px"><p style="margin:0 0 24px;font-weight:600">TradeBridge Global</p><h1 style="font-size:20px;margin:0 0 16px">${esc(title)}</h1>${body}
<p style="margin:32px 0 0;font-size:12px;color:#6b737e">You received this because someone used this address on TradeBridge Global. If this was unexpected, you can ignore it.</p></td></tr></table>
</td></tr></table></body></html>`;
}

export function render(template: string, data: Record<string, string>): Rendered {
  switch (template) {
    case 'invitation': {
      const org = data.organization ?? 'an organisation';
      const role = data.role ?? 'member';
      const url = data.acceptUrl ?? '';
      if (!/^https?:\/\//.test(url)) throw new Error('invitation: acceptUrl must be absolute http(s)');
      return {
        subject: `You're invited to join ${org} on TradeBridge Global`,
        text: `You have been invited to join ${org} as ${role}.\n\nAccept the invitation (valid for 7 days): ${url}\n`,
        html: layout(`Join ${org}`, `<p>You have been invited to join <strong>${esc(org)}</strong> as <strong>${esc(role)}</strong>.</p>
<p style="margin:24px 0"><a href="${esc(url)}" style="background:#0f1114;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none">Accept invitation</a></p>
<p style="font-size:13px;color:#6b737e">The link works only for this email address and expires in 7 days.</p>`),
      };
    }
    case 'security-alert':
      return {
        subject: 'Security alert for your TradeBridge account',
        text: `${data.message ?? 'A security-relevant change was made to your account.'}\n`,
        html: layout('Security alert', `<p>${esc(data.message ?? 'A security-relevant change was made to your account.')}</p>`),
      };
    default:
      throw new Error(`Unknown email template: ${template}`);
  }
}
