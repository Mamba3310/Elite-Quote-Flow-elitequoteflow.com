import { businessSender } from './sender-address.js';

export async function notifyQuoteOwner(env, { ownerEmail, businessName, customer, service, action, reason, link, customerEmail }) {
  if (!env?.RESEND_API_KEY?.trim() || !env?.RESEND_FROM_EMAIL?.trim() || !ownerEmail) return false;
  const sender = businessSender(env, { businessName, replyTo: ownerEmail });
  const from = sender?.from || (String(env.RESEND_FROM_EMAIL).includes('<') ? env.RESEND_FROM_EMAIL : `Elite Quote Flow <${env.RESEND_FROM_EMAIL.trim()}>`);
  const who = customer || 'A customer';
  const job = service || 'a quote';
  const subject = action === 'changes' ? `${who} requested changes to ${job}` : `${who} declined ${job}`;
  const text = [
    `Hello${businessName ? ` ${businessName}` : ''},`,
    '',
    action === 'changes'
      ? `${who} asked for changes on the ${job} quote. The quote is still open.`
      : `${who} declined the ${job} quote.`,
    reason ? `\nTheir note:\n${reason}` : '',
    link ? `\nQuote link:\n${link}` : '',
    customerEmail ? `\nCustomer email: ${customerEmail}` : '',
    '',
    'Elite Quote Flow'
  ].join('\n');
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY.trim()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from,
      to: [ownerEmail],
      reply_to: customerEmail || undefined,
      subject,
      text
    })
  });
  if (!response.ok) console.error('Quote response email failed', response.status);
  return response.ok;
}

export async function ownerEmail(env, userId) {
  if (!env?.SUPABASE_URL?.trim() || !env?.SUPABASE_SERVICE_ROLE_KEY?.trim() || !userId) return '';
  const base = env.SUPABASE_URL.trim().replace(/\/$/, '');
  const key = env.SUPABASE_SERVICE_ROLE_KEY.trim();
  try {
    const response = await fetch(`${base}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` }
    });
    if (!response.ok) return '';
    return (await response.json())?.email || '';
  } catch (error) {
    console.error('Could not load quote owner email', error.message);
    return '';
  }
}
