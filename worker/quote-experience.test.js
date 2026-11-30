import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import worker from './index.js';
import { priceQuote, validateJobMedia } from './quote-pricing.js';
import { buildQuotePdf, quoteDocumentLines } from './quote-pdf.js';
import { sampleQuote } from './quote-page.js';

const baseEnv = { SUPABASE_URL: 'https://supabase.example', SUPABASE_ANON_KEY: 'public-key', SUPABASE_SERVICE_ROLE_KEY: 'service-role', STRIPE_SECRET_KEY: 'sk_test_x' };
const jsonRequest = (url, body, method = 'POST') => new Request(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('homepage revalidates while versioned local JS and CSS can be cached immutably', async () => {
  const assetHeaders = { 'Content-Type': 'text/plain', 'Cache-Control': 'public, max-age=60' };
  const env = { ASSETS: { fetch: async () => new Response('asset', { headers: assetHeaders }) } };
  const homepage = await worker.fetch(new Request('https://elitequoteflow.com/'), env);
  assert.match(homepage.headers.get('cache-control'), /max-age=0, must-revalidate/);
  const versionedCss = await worker.fetch(new Request('https://elitequoteflow.com/styles.css?v=0123456789ab'), env);
  assert.match(versionedCss.headers.get('cache-control'), /max-age=31536000, immutable/);
  const unversionedCss = await worker.fetch(new Request('https://elitequoteflow.com/styles.css'), env);
  assert.equal(unversionedCss.headers.get('cache-control'), 'public, max-age=60');
});

test('sample quote is interactive, branded, and does not call the database', async () => {
  let called = false;
  const original = globalThis.fetch;
  globalThis.fetch = () => { called = true; return Promise.resolve(Response.json({})); };
  try {
    const response = await worker.fetch(new Request('https://elitequoteflow.com/q/sample'), baseEnv);
    const body = await response.text();
    assert.equal(response.status, 200);
    assert.equal(called, false);
    assert.match(body, /Approve & pay deposit/);
    assert.match(body, /Choose Good, Better, or Best/);
    assert.match(body, /Request changes/);
    assert.match(body, /id="deposit-amount">\$63\.00/);
    assert.match(body, /No card is charged/);
    assert.match(body, /Your customer opens one link/);
    assert.match(body, /href="\/privacy"/);
    assert.match(body, /property="og:title"/);
    assert.match(body, /From the job/);
    assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  } finally {
    globalThis.fetch = original;
  }
});

test('sample approval and deposit stay in demo mode', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = () => { throw new Error('demo must not call the network'); };
  try {
    const response = await worker.fetch(jsonRequest('https://elitequoteflow.com/q/sample', { action: 'accept', name: 'Morgan', signature: 'data:image/png;base64,abc', optionId: 'best', addonIds: ['priority'] }), baseEnv);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.demo, true);
    assert.equal(body.status, 'accepted');
    assert.equal(body.depositDue, true);
    const changes = await worker.fetch(jsonRequest('https://elitequoteflow.com/q/sample', { action: 'changes', reason: 'Please move it to Friday' }), baseEnv);
    assert.equal(changes.status, 200);
    assert.equal((await changes.json()).status, 'changes');
  } finally {
    globalThis.fetch = original;
  }
});

test('sample embed can be framed by the same site and expired sample shows contact details', async () => {
  const embed = await worker.fetch(new Request('https://elitequoteflow.com/q/sample?trade=plumbing&embed=1'), baseEnv);
  assert.match(embed.headers.get('content-security-policy'), /frame-ancestors 'self'/);
  assert.match(await embed.text(), /Harbor Plumbing/);
  const expired = await worker.fetch(new Request('https://elitequoteflow.com/q/sample?view=expired'), baseEnv);
  const expiredBody = await expired.text();
  assert.equal(expired.status, 410);
  assert.match(expiredBody, /This quote has expired/);
  assert.match(expiredBody, /\(512\) 555-0148/);
  assert.match(expiredBody, /Northwind HVAC/);
  const missing = await worker.fetch(new Request('https://elitequoteflow.com/q/not-a-token'), baseEnv);
  const missingBody = await missing.text();
  assert.equal(missing.status, 404);
  assert.match(missingBody, /We could not open this quote/);
  assert.match(missingBody, /Elite Quote Flow/);
  assert.doesNotMatch(missingBody, /<h1>This quote is unavailable<\/h1>/);
});

test('package price and add-ons change the deposit', () => {
  const quote = sampleQuote('hvac');
  const better = priceQuote(quote, { optionId: 'better', addonIds: [] });
  assert.equal(better.total, 210);
  assert.equal(better.deposit, 63);
  const best = priceQuote(quote, { optionId: 'best', addonIds: ['priority'] });
  assert.equal(best.total, 310);
  assert.equal(best.deposit, 93);
  assert.equal(best.lineItems.length, 3);
});

test('quote PDF includes the acceptance record and rejects oversized media', () => {
  const quote = sampleQuote('hvac');
  quote.status = 'won';
  quote.accepted_at = '2026-11-28T12:00:00.000Z';
  quote.accepted_by_name = 'Morgan Diaz';
  quote.accepted_signature = 'data:image/png;base64,abc';
  quote.selected_option_id = 'better';
  const lines = quoteDocumentLines(quote).join('\n');
  assert.match(lines, /Acceptance record/);
  assert.match(lines, /Morgan Diaz/);
  assert.match(lines, /Electronic signature on file/);
  const pdf = buildQuotePdf(quote);
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.match(pdf.toString('latin1'), /Northwind HVAC/);
  assert.equal(validateJobMedia([{ kind: 'photo', type: 'image/png', src: `data:image/png;base64,${'a'.repeat(2_000_000)}` }]), 'Each photo must be 1.2 MB or smaller.');
  assert.equal(validateJobMedia([{ kind: 'video', type: 'video/exe', src: 'data:video/exe;base64,aaaa' }]), 'Video must be an MP4 or WebM clip.');
});

test('sample PDF download does not touch stored quotes', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = () => { throw new Error('pdf demo must not call the network'); };
  try {
    const response = await worker.fetch(jsonRequest('https://elitequoteflow.com/q/sample/pdf', { status: 'accepted', name: 'Morgan Diaz', signature: 'data:image/png;base64,abc', optionId: 'better', depositPaid: true }), baseEnv);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /application\/pdf/);
    const bytes = Buffer.from(await response.arrayBuffer());
    assert.match(bytes.toString('latin1'), /Morgan Diaz/);
    assert.match(bytes.toString('latin1'), /Acceptance record/);
  } finally {
    globalThis.fetch = original;
  }
});

test('known expired quotes render the business contact and unknown links stay generic', async () => {
  const token = '550e8400-e29b-41d4-a716-446655440000';
  const original = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ expired: true, service: 'Repair', customer: 'Alex', expires_at: '2020-01-01', brand: { business_name: 'Acme', phone: '555-0100', company_address: '1 Main', brand_color: '#123456' } });
  try {
    const response = await worker.fetch(new Request(`https://elitequoteflow.com/q/${token}`), baseEnv);
    const body = await response.text();
    assert.equal(response.status, 410);
    assert.match(body, /Acme/);
    assert.match(body, /555-0100/);
    assert.match(body, /1 Main/);
    assert.doesNotMatch(body, /<canvas id="signature"/);
  } finally {
    globalThis.fetch = original;
  }
});

test('marketing pages link the customer quote, legal pages, and walkthrough slot', async () => {
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const hvac = await readFile(new URL('../public/hvac.html', import.meta.url), 'utf8');
  const privacy = await readFile(new URL('../public/privacy.html', import.meta.url), 'utf8');
  const terms = await readFile(new URL('../public/terms.html', import.meta.url), 'utf8');
  const walkthrough = await readFile(new URL('../public/quote-walkthrough.js', import.meta.url), 'utf8');
  assert.match(html, /styles\.css\?v=(?:__BUILD_SHA__|[0-9a-f]{12})/);
  assert.match(html, /<main class="auth-screen" id="auth-screen" hidden><div class="hero-workflow-decor"[\s\S]*?<section class="auth-card">/);
  assert.match(html, /hero-flow-quote/);
  assert.match(html, /hero-flow-followup/);
  assert.match(html, /hero-workflow\.css\?v=(?:__BUILD_SHA__|[0-9a-f]{12})/);
  const heroWorkflow = await readFile(new URL('../public/hero-workflow.css', import.meta.url), 'utf8');
  assert.match(heroWorkflow, /prefers-reduced-motion: reduce/);
  assert.match(heroWorkflow, /\.auth-screen[\s\S]*min-width: 1100px/);
  assert.match(heroWorkflow, /\.auth-screen \.hero-workflow-decor \{ display: none; \}/);
  assert.match(heroWorkflow, /hero-flow-quote[^\n]+top: 50%/);
  assert.match(heroWorkflow, /hero-flow-followup[^\n]+top: 50%/);
  assert.match(heroWorkflow, /hero-flow-float-center/);
  assert.match(html, /app\.js\?v=(?:__BUILD_SHA__|[0-9a-f]{12})/);
  assert.match(html, /Your customer opens one link\. No account required\./);
  assert.match(html, /Stripe deposits are on Solo Pro/);
  assert.match(html, /href="\/q\/sample">Try a customer quote/);
  assert.match(html, /Approve &amp; pay deposit/);
  assert.match(html, /Deposit \$63\.00/);
  assert.match(html, /id="quote-walkthrough" data-video-src="\/media\/elite-quote-flow-walkthrough\.mp4"/);
  assert.match(html, /data-video-webm="\/media\/elite-quote-flow-walkthrough\.webm"/);
  assert.match(html, /poster="\/media\/elite-quote-flow-walkthrough-poster\.jpg"/);
  assert.match(html, /<source src="\/media\/elite-quote-flow-walkthrough\.webm" type="video\/webm"><source src="\/media\/elite-quote-flow-walkthrough\.mp4" type="video\/mp4">/);
  assert.match(walkthrough, /type: 'video\/webm'/);
  assert.match(walkthrough, /playsInline/);
  assert.match(walkthrough, /muted = false/);
  assert.match(html, /property="og:image"/);
  assert.match(html, /href="\/privacy">Privacy Policy/);
  assert.match(html, /href="\/terms">Terms of Use/);
  assert.match(hvac, /QUOTE EXAMPLE/);
  assert.match(hvac, /\/q\/sample\?trade=hvac&embed=1/);
  assert.match(hvac, /twitter:card/);
  assert.match(privacy, /<h1>Privacy<\/h1>/);
  assert.match(terms, /Terms of use/);
  assert.doesNotMatch(privacy, /DRAFT FOR OWNER REVIEW/);
  assert.doesNotMatch(terms, /DRAFT FOR OWNER REVIEW/);
  assert.match(walkthrough, /videoSrc/);
  const assets = { fetch: async request => { const pathname = new URL(request.url).pathname; const file = pathname.endsWith('.html') ? pathname : `${pathname}.html`; return new Response(await readFile(new URL(`../public${file}`, import.meta.url), 'utf8'), { headers: { 'Content-Type': 'text/html' } }); } };
  const privacyResponse = await worker.fetch(new Request('https://elitequoteflow.com/privacy'), { ASSETS: assets });
  assert.equal(privacyResponse.status, 200);
  const privacyBody = await privacyResponse.text();
  assert.match(privacyBody, /<h1>Privacy<\/h1>/);
  assert.doesNotMatch(privacyBody, /DRAFT FOR OWNER REVIEW/);
  const demo = await worker.fetch(new Request('https://elitequoteflow.com/demo'), baseEnv);
  assert.equal(demo.status, 302);
  assert.equal(demo.headers.get('location'), 'https://elitequoteflow.com/q/sample');
});
