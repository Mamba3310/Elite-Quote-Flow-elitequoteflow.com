import { recordAnalytics } from './site-analytics.js';
import { prepareCustomerDepositCheckout } from './deposit-checkout.js';
import { notifyQuoteOwner, ownerEmail } from './quote-notify.js';
import { buildQuotePdf } from './quote-pdf.js';
import { quoteContentSecurityPolicy, renderPublicQuote, renderUnavailablePage, sampleQuote } from './quote-page.js';
import { cleanId, priceQuote } from './quote-pricing.js';

const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const tokenPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function htmlResponse(body, status, embed = false) {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': quoteContentSecurityPolicy(embed),
      'X-Robots-Tag': 'noindex, nofollow',
      'Referrer-Policy': 'no-referrer'
    }
  });
}

function pdfResponse(bytes, filename = 'quote.pdf') {
  return new Response(bytes, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex, nofollow'
    }
  });
}

function unavailable(request, { expired = false, quote = null } = {}) {
  const url = new URL(request.url);
  return htmlResponse(renderUnavailablePage({
    expired,
    quote,
    origin: url.origin,
    path: url.pathname
  }), expired ? 410 : 404);
}

async function rpc(env, name, payload) {
  const base = env.SUPABASE_URL.trim().replace(/\/$/, '');
  const key = env.SUPABASE_SERVICE_ROLE_KEY.trim();
  const response = await fetch(`${base}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const text = await response.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  if (!response.ok) {
    const error = new Error(`Public quote RPC failed (${response.status}).`);
    error.status = response.status;
    error.body = typeof body === 'string' ? body : JSON.stringify(body || '');
    throw error;
  }
  return body;
}

function missingFunction(error) {
  return /PGRST202|Could not find the function|schema cache/i.test(String(error?.body || error?.message || ''));
}

function normalizeAction(payload) {
  if (payload?.action === 'accept' || payload?.action === 'approve') return 'accept';
  if (payload?.action === 'decline') return 'decline';
  if (payload?.action === 'changes' || payload?.action === 'change') return 'changes';
  return '';
}

function payloadTooLong(payload) {
  const addons = Array.isArray(payload?.addonIds) ? payload.addonIds : [];
  return String(payload?.name || '').length > 120
    || String(payload?.email || '').length > 254
    || String(payload?.reason || '').length > 1000
    || String(payload?.signature || '').length > 30000
    || String(payload?.optionId || '').length > 40
    || addons.length > 8
    || addons.some(id => String(id).length > 40);
}

function pageContext(request, token, quote) {
  const url = new URL(request.url);
  const trade = url.searchParams.get('trade') || '';
  const query = quote?.demo && trade ? `?trade=${encodeURIComponent(trade)}` : '';
  return {
    origin: url.origin,
    path: `/q/${token}${query}`,
    embed: quote?.demo && url.searchParams.get('embed') === '1'
  };
}

function renderQuote(request, token, quote) {
  const context = pageContext(request, token, quote);
  return htmlResponse(renderPublicQuote(quote, context), 200, context.embed);
}

async function readJson(request) {
  try { return await request.json(); } catch { return null; }
}

function demoAcceptance(quote, payload) {
  const optionId = cleanId(payload?.optionId);
  const addonIds = (Array.isArray(payload?.addonIds) ? payload.addonIds : []).map(cleanId).filter(Boolean);
  const priced = priceQuote(quote, { optionId, addonIds });
  const accepted = payload?.status === 'accepted' || payload?.signature;
  return {
    ...quote,
    status: payload?.status === 'declined' ? 'lost' : accepted ? 'won' : quote.status,
    amount: priced.total,
    selected_option_id: optionId,
    selected_addon_ids: addonIds,
    accepted_at: accepted ? (payload.at || new Date().toISOString()) : '',
    accepted_by_name: String(payload?.name || '').slice(0, 120),
    accepted_by_email: String(payload?.email || '').slice(0, 254),
    accepted_signature: String(payload?.signature || '').startsWith('data:image/png') ? String(payload.signature).slice(0, 30000) : '',
    deposit_paid_at: payload?.depositPaid ? (payload.at || new Date().toISOString()) : null,
    rejected_reason: payload?.status === 'declined' || payload?.status === 'changes' ? String(payload.reason || '').slice(0, 1000) : ''
  };
}

async function handleSample(request, env, suffix) {
  const url = new URL(request.url);
  const quote = sampleQuote(url.searchParams.get('trade') || 'hvac');
  if (suffix === 'booking') {
    if (request.method !== 'POST') return new Response('Method not allowed.', { status: 405, headers: { Allow: 'POST' } });
    return json({ received: true, demo: true });
  }
  if (suffix === 'pdf') {
    if (!['GET', 'POST'].includes(request.method)) return new Response('Method not allowed.', { status: 405, headers: { Allow: 'GET, POST' } });
    let documentQuote = quote;
    if (request.method === 'POST') {
      const payload = await readJson(request);
      if (!payload || payloadTooLong(payload)) return json({ error: 'Response details are too long.' }, 400);
      documentQuote = demoAcceptance(quote, payload);
    }
    return pdfResponse(buildQuotePdf(documentQuote), 'sample-quote.pdf');
  }
  if (request.method === 'GET' && url.searchParams.get('view') === 'expired') {
    quote.expires_at = '2026-01-15';
    return unavailable(request, { expired: true, quote });
  }
  if (request.method === 'POST') {
    const payload = await readJson(request);
    if (!payload) return json({ error: 'Invalid response.' }, 400);
    const action = normalizeAction(payload);
    if (!action) return json({ error: 'Choose accept, decline, or request changes.' }, 400);
    if (payloadTooLong(payload)) return json({ error: 'Response details are too long.' }, 400);
    if (action === 'accept' && (!String(payload.name || '').trim() || !String(payload.signature || '').trim())) return json({ error: 'Name and signature are required to accept.' }, 400);
    if (action === 'changes' && String(payload.reason || '').trim().length < 3) return json({ error: 'Tell the business what you would like changed.' }, 400);
    const priced = priceQuote(quote, { optionId: payload.optionId, addonIds: payload.addonIds });
    return json({
      received: true,
      demo: true,
      status: action === 'accept' ? 'accepted' : action === 'changes' ? 'changes' : 'declined',
      depositDue: action === 'accept' && priced.depositPercent > 0
    });
  }
  if (request.method !== 'GET') return new Response('Method not allowed.', { status: 405, headers: { Allow: 'GET, POST' } });
  return renderQuote(request, 'sample', quote);
}

async function checkoutUrlFor(env, request, token, result) {
  if (!result?.received || result.status !== 'accepted') return '';
  if (!(Number(result.deposit_percent) > 0) || result.deposit_paid_at) return '';
  const sameAmount = Number(result.amount) === Number(result.previous_amount);
  if (sameAmount && result.stripe_payment_url) return result.stripe_payment_url;
  try {
    return await prepareCustomerDepositCheckout(env, request, token, result);
  } catch (error) {
    console.error('Deposit checkout after approval failed', error.message);
    return '';
  }
}

export async function onPublicQuoteRequest(request, env, token, suffix = '') {
  if (token === 'sample') return handleSample(request, env, suffix);
  if (!tokenPattern.test(token || '')) return unavailable(request);
  if (!env.SUPABASE_URL?.trim() || !env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return json({ error: 'Public quote service is not configured.' }, 503);
  if (suffix === 'booking') {
    if (request.method !== 'POST') return new Response('Method not allowed.', { status: 405, headers: { Allow: 'POST' } });
    const payload = await readJson(request);
    if (!payload) return json({ error: 'Invalid booking request.' }, 400);
    if (String(payload?.name || '').length > 70 || String(payload?.email || '').length > 254 || String(payload?.note || '').length > 1000 || !Number.isFinite(Date.parse(payload?.scheduledFor || ''))) return json({ error: 'Enter your name, email, and a valid date.' }, 400);
    try {
      const result = await rpc(env, 'request_quote_booking', { p_token: token, p_name: payload.name, p_email: payload.email, p_scheduled_for: payload.scheduledFor, p_note: payload.note || '' });
      if (!result?.received) return json({ error: 'Booking requests are only available for accepted quotes.' }, 409);
      return json({ received: true });
    } catch (error) {
      console.error('Quote booking request failed', error.message);
      return json({ error: 'Could not send your request. Please contact the business directly.' }, 502);
    }
  }
  if (suffix === 'pdf') {
    if (request.method !== 'GET') return new Response('Method not allowed.', { status: 405, headers: { Allow: 'GET' } });
    try {
      const quote = await rpc(env, 'get_public_quote_by_token', { p_token: token });
      if (!quote || quote.expired) return unavailable(request, { expired: Boolean(quote?.expired), quote });
      return pdfResponse(buildQuotePdf(quote), 'quote.pdf');
    } catch (error) {
      console.error('Quote PDF failed', error.message);
      return json({ error: 'Could not prepare this quote PDF.' }, 502);
    }
  }
  if (!['GET', 'POST'].includes(request.method)) return new Response('Method not allowed.', { status: 405, headers: { Allow: 'GET, POST' } });
  let action = '';
  try {
    if (request.method === 'POST') {
      const payload = await readJson(request);
      if (!payload) return json({ error: 'Invalid response.' }, 400);
      action = normalizeAction(payload);
      if (!action) return json({ error: 'Choose accept, decline, or request changes.' }, 400);
      if (payloadTooLong(payload)) return json({ error: 'Response details are too long.' }, 400);
      const base = { p_token: token, p_action: action, p_name: payload.name || '', p_email: payload.email || '', p_signature: payload.signature || '', p_reason: payload.reason || '' };
      const extended = { ...base, p_option_id: cleanId(payload.optionId), p_addon_ids: (Array.isArray(payload.addonIds) ? payload.addonIds : []).map(cleanId).filter(Boolean) };
      let result;
      try {
        result = await rpc(env, 'respond_to_public_quote', extended);
      } catch (error) {
        if (!missingFunction(error) || action === 'changes' || extended.p_option_id || extended.p_addon_ids.length) throw error;
        result = await rpc(env, 'respond_to_public_quote', base);
      }
      if (!result?.received) return json({ error: 'This quote is unavailable, expired, or already answered.' }, 409);
      const checkoutUrl = await checkoutUrlFor(env, request, token, result);
      if ((action === 'decline' || action === 'changes') && result.owner_user_id) {
        const email = await ownerEmail(env, result.owner_user_id);
        const origin = new URL(request.url).origin;
        await notifyQuoteOwner(env, {
          ownerEmail: email,
          businessName: result.business_name,
          customer: result.customer,
          service: result.service,
          action,
          reason: payload.reason || '',
          link: `${origin}/q/${token}`,
          customerEmail: payload.email || ''
        });
      }
      recordAnalytics(env, { path: '/q/:quote', referrer: request.headers.get('Referer') || '', country: request.cf?.country, event: 'quote_decision', decision: action === 'accept' ? 'accepted' : action === 'decline' ? 'declined' : '', ip: request.headers.get('CF-Connecting-IP') });
      return json({
        received: true,
        status: result.status || (action === 'accept' ? 'accepted' : action === 'changes' ? 'changes' : 'declined'),
        checkoutUrl: checkoutUrl || undefined,
        depositDue: Number(result.deposit_percent) > 0 && !result.deposit_paid_at
      });
    }
    const quote = await rpc(env, 'get_public_quote_by_token', { p_token: token });
    if (!quote) return unavailable(request);
    if (quote.expired) return unavailable(request, { expired: true, quote });
    recordAnalytics(env, { path: '/q/:quote', referrer: request.headers.get('Referer') || '', country: request.cf?.country, event: 'quote_view', ip: request.headers.get('CF-Connecting-IP') });
    return renderQuote(request, token, quote);
  } catch (error) {
    console.error('Public quote request failed', error.message);
    if (missingFunction(error) && action === 'changes') return json({ error: 'Requesting changes needs the latest database update. Apply supabase-customer-quote-experience.sql.' }, 409);
    return json({ error: 'Could not process this quote. Please retry or contact the business.' }, 502);
  }
}
