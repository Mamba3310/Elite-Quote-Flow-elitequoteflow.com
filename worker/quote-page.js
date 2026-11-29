import { QUOTE_CLIENT_SCRIPT } from './quote-client.js';
import { currencyCode, defaultOptionId, formatMoney, html, priceQuote, publicMedia } from './quote-pricing.js';

const PHOTOS = {
  hvac: '/landing/hvac.jpg',
  plumbing: '/landing/plumbing.jpg',
  electrical: '/landing/electrical.jpg',
  'house-cleaning': '/landing/cleaning.jpg',
  roofing: '/landing/roofing.jpg',
  painting: '/landing/painting.jpg'
};

function futureDate(days) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function option(id, label, description, amount, items, recommended = false) {
  return {
    id,
    label,
    description,
    amount,
    recommended,
    line_items: items.map(([descriptionText, itemAmount]) => ({ description: descriptionText, quantity: 1, unit_price: itemAmount, total: itemAmount }))
  };
}

const PRESETS = {
  hvac: {
    business: 'Northwind HVAC',
    customer: 'Morgan Diaz',
    service: 'Seasonal heat-pump tune-up',
    address: '120 Market Street, Austin, TX',
    phone: '(512) 555-0148',
    color: '#426DDE',
    terms: 'Includes the inspection listed in the option you choose, a written finding, and standard disposal. Work is scheduled after the deposit. This sample quote does not hire Northwind HVAC.',
    addons: [{ id: 'priority', label: 'Priority scheduling', description: 'First open weekday', amount: 45 }],
    options: [
      option('good', 'Good', 'Inspection and tune-up', 165, [['System inspection and tune-up', 165]]),
      option('better', 'Better', 'Tune-up and a new filter', 210, [['System inspection and tune-up', 165], ['Filter and consumables', 45]], true),
      option('best', 'Best', 'Tune-up, filter, and condensate-line cleaning', 265, [['System inspection and tune-up', 165], ['Filter and consumables', 45], ['Condensate-line cleaning', 55]])
    ]
  },
  plumbing: {
    business: 'Harbor Plumbing',
    customer: 'Casey Morgan',
    service: 'Kitchen faucet replacement',
    address: '18 Dock Street, Portland, ME',
    phone: '(207) 555-0162',
    color: '#1F6F8B',
    terms: 'Includes the fixture scope in the option you choose. Existing shutoff valves are inspected. This is a sample quote.',
    addons: [{ id: 'disposal', label: 'Haul away the old faucet', description: 'Removed from the kitchen', amount: 35 }],
    options: [
      option('good', 'Good', 'Install a customer-supplied faucet', 240, [['Faucet installation', 240]]),
      option('better', 'Better', 'Faucet plus new supply lines', 305, [['Faucet installation', 240], ['Supply lines and fittings', 65]], true),
      option('best', 'Best', 'Faucet, supply lines, and shutoff service', 400, [['Service call and diagnosis', 95], ['Faucet installation', 240], ['Supply lines and fittings', 65]])
    ]
  },
  electrical: {
    business: 'Lumen Electric',
    customer: 'Taylor Brooks',
    service: 'Recessed lighting and dimmer',
    address: '44 Cedar Ave, Denver, CO',
    phone: '(303) 555-0194',
    color: '#B45309',
    terms: 'Price covers the listed fixtures and labor. Permit fees, if required by the city, are quoted separately. Sample quote only.',
    addons: [{ id: 'cleanup', label: 'Patch and paint the ceiling spots', description: 'Ready for paint color match', amount: 80 }],
    options: [
      option('good', 'Good', 'Four recessed lights', 740, [['Recessed lights and labor', 740]]),
      option('better', 'Better', 'Lights plus a dimmer', 835, [['Electrician labor', 420], ['Recessed fixtures', 320], ['Dimmer and supplies', 95]], true),
      option('best', 'Best', 'Lights, dimmer, and a circuit check', 960, [['Electrician labor', 420], ['Recessed fixtures', 320], ['Dimmer and supplies', 95], ['Circuit check', 125]])
    ]
  },
  roofing: {
    business: 'Ridgeline Roofing',
    customer: 'Jamie Foster',
    service: 'Flashing and shingle repair',
    address: '9 Hill Road, Asheville, NC',
    phone: '(828) 555-0133',
    color: '#7F1D1D',
    terms: 'Repair scope follows the option you select. Interior leak tracing beyond the flashing is not included. Sample quote only.',
    addons: [{ id: 'gutter', label: 'Clear the nearby gutter run', description: 'One story, safe access', amount: 90 }],
    options: [
      option('good', 'Good', 'Reseal the flashing', 420, [['Flashing reseal', 420]]),
      option('better', 'Better', 'Flashing and replacement shingles', 860, [['Flashing and shingle materials', 390], ['Repair labor', 470]], true),
      option('best', 'Best', 'Flashing, shingles, and a full inspection', 1250, [['Roof inspection and setup', 175], ['Flashing and shingle materials', 390], ['Repair labor and cleanup', 685]])
    ]
  },
  painting: {
    business: 'Fieldstone Painting',
    customer: 'Avery Patel',
    service: 'Two-bedroom interior repaint',
    address: '210 Oak Lane, Madison, WI',
    phone: '(608) 555-0177',
    color: '#3F6212',
    terms: 'Walls in the listed rooms, one color, standard prep. Ceilings and trim follow the option you choose. Sample quote only.',
    addons: [{ id: 'doors', label: 'Paint two interior doors', description: 'Same sheen as the trim', amount: 180 }],
    options: [
      option('good', 'Good', 'Walls only', 1680, [['Surface preparation', 460], ['Walls, paint, and labor', 1220]]),
      option('better', 'Better', 'Walls and trim', 2140, [['Surface preparation and masking', 460], ['Paint and primer', 520], ['Walls and trim', 1160]], true),
      option('best', 'Best', 'Walls, trim, and ceilings', 2460, [['Surface preparation and masking', 460], ['Interior paint and primer', 520], ['Application and cleanup', 1480]])
    ]
  },
  'house-cleaning': {
    business: 'Brightweek Cleaning',
    customer: 'Riley Chen',
    service: 'Move-out deep clean',
    address: '77 Pine Street, Seattle, WA',
    phone: '(206) 555-0118',
    color: '#0F766E',
    terms: 'The checklist matches the option you choose. Inside appliances are included on Better and Best. Sample quote only.',
    addons: [{ id: 'fridge', label: 'Inside the refrigerator', description: 'Empty fridge only', amount: 55 }],
    options: [
      option('good', 'Good', 'Surfaces, floors, and baths', 390, [['Kitchen surfaces', 140], ['Bathrooms', 120], ['Floors', 130]]),
      option('better', 'Better', 'Deep clean with appliances', 550, [['Kitchen and appliances', 180], ['Bathrooms', 160], ['Bedrooms and living areas', 210]], true),
      option('best', 'Best', 'Deep clean, appliances, and inside windows', 680, [['Kitchen and appliances', 180], ['Bathrooms', 160], ['Bedrooms and living areas', 210], ['Inside windows', 130]])
    ]
  }
};

function titleCase(slug) {
  return String(slug || 'service').split('-').filter(Boolean).map(part => part.charAt(0).toUpperCase() + part.slice(1)).join(' ');
}

export function sampleQuote(trade = 'hvac') {
  const slug = /^[a-z0-9-]{1,80}$/.test(String(trade || '')) ? String(trade) : 'hvac';
  const preset = PRESETS[slug] || {
    business: `${titleCase(slug)} Co.`,
    customer: 'Alex Morgan',
    service: `${titleCase(slug)} service visit`,
    address: '100 Main Street',
    phone: '(555) 010-0199',
    color: '#426DDE',
    terms: 'Sample quote for this trade. Approve, sign, and practice the deposit. Nothing is charged and nothing is saved.',
    addons: [{ id: 'rush', label: 'Rush scheduling', description: 'Next available opening', amount: 40 }],
    options: [
      option('good', 'Good', 'Essential scope', 180, [['Service visit', 180]]),
      option('better', 'Better', 'Recommended scope', 260, [['Service visit', 180], ['Materials', 80]], true),
      option('best', 'Best', 'Complete scope', 340, [['Service visit', 180], ['Materials', 80], ['Finish work', 80]])
    ]
  };
  const chosen = preset.options.find(item => item.recommended) || preset.options[0];
  return {
    demo: true,
    trade: slug,
    customer: preset.customer,
    service: preset.service,
    amount: chosen.amount,
    currency: 'USD',
    status: 'sent',
    expires_at: futureDate(30),
    quote_terms: preset.terms,
    line_items: chosen.line_items,
    deposit_percent: 30,
    quote_options: preset.options,
    quote_addons: preset.addons,
    job_media: [{ kind: 'photo', name: 'Job photo', src: PHOTOS[slug] || PHOTOS.hvac, type: 'image/jpeg' }],
    brand: {
      business_name: preset.business,
      brand_color: preset.color,
      company_address: preset.address,
      phone: preset.phone
    }
  };
}

const PAGE_CSS = `*{box-sizing:border-box}body{margin:0;padding:26px;background:#f4f6fa;color:#172033;font:16px/1.55 system-ui,sans-serif}body.is-embed{padding:12px;background:#eef2f8}.card{--brand:#426DDE;max-width:760px;margin:4vh auto;padding:30px;border:1px solid #dce2ec;border-radius:18px;background:white;box-shadow:0 16px 50px #17203312}.brand{color:var(--brand);font-size:18px;font-weight:750}.logo{max-width:180px;max-height:80px;object-fit:contain}.address,.customer,.muted{color:#687386}h1{margin:20px 0 4px;font-size:28px}.service{margin-top:22px;padding:16px;border-radius:12px;background:#f5f7fb}.amount{margin:22px 0;font-size:32px;font-weight:750;color:var(--brand)}.terms{white-space:pre-wrap;color:#414b5c}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{padding:9px;border-bottom:1px solid #e7eaf0;text-align:left}.summary{margin-left:auto;max-width:280px}.summary div{display:flex;justify-content:space-between;gap:12px;padding:5px 0}.response,.deposit,.changes,.receipt{margin-top:26px;padding-top:18px;border-top:1px solid #e5e9f0}label{display:block;margin:14px 0;font-weight:600}input,textarea{display:block;width:100%;margin-top:5px;padding:10px;border:1px solid #cbd2de;border-radius:7px;font:inherit}canvas{display:block;width:100%;height:auto;touch-action:none;border:1px dashed #9aa5b5;border-radius:7px;background:#fff}button,.pay,a.button{display:inline-block;min-height:44px;padding:10px 18px;border:0;border-radius:8px;background:var(--brand);color:white;font-weight:700;cursor:pointer;text-decoration:none}.secondary{background:#edf0f5;color:#313b4c}.result,.banner{padding:14px;border-radius:10px;background:#eef6f0}.banner{margin-bottom:16px;background:#eef2ff;color:#243056}.media{display:grid;gap:12px;margin:16px 0}.media img,.media video{width:100%;max-height:420px;object-fit:cover;border-radius:12px;background:#eef2f7}.options,.addons{display:grid;gap:10px;margin:16px 0;padding:0;border:0}.option-card,.addon-card{display:flex;justify-content:space-between;gap:12px;align-items:center;padding:12px;border:1px solid #d5dce8;border-radius:12px;font-weight:500}.option-card:has(input:checked),.addon-card:has(input:checked){border-color:var(--brand);box-shadow:0 0 0 2px color-mix(in srgb,var(--brand) 25%,transparent)}.option-card input,.addon-card input{width:auto;margin:0}.saved-signature{display:block;max-width:320px;background:white;border:1px solid #d5dce8;border-radius:8px}.footer{margin-top:24px;color:#7b8492;font-size:12px}.footer a{color:#42526b}.legal-links{display:flex;gap:12px;margin-top:8px}@media print{body{background:white;padding:0}.card{box-shadow:none;border:0}.response,.changes,#demo-checkout,.support-help,.banner button{display:none!important}a.button,button{display:none!important}}`;

function pageHead({ title, description, color, origin, path, image, embed }) {
  const url = `${origin}${path}`;
  const robots = embed ? 'noindex, nofollow' : 'noindex, nofollow';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="${robots}"><meta name="description" content="${html(description)}"><meta property="og:site_name" content="Elite Quote Flow"><meta property="og:type" content="website"><meta property="og:title" content="${html(title)}"><meta property="og:description" content="${html(description)}"><meta property="og:url" content="${html(url)}"><meta property="og:image" content="${html(image)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${html(title)}"><meta name="twitter:description" content="${html(description)}"><meta name="twitter:image" content="${html(image)}"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><title>${html(title)}</title><style>${PAGE_CSS.replace('#426DDE', color)}</style></head>`;
}

function legalFooter() {
  return `<div class="footer"><p>Questions? Contact the business named on this quote.</p><nav class="legal-links" aria-label="Legal"><a href="/privacy">Privacy Policy</a><a href="/terms">Terms of Use</a></nav></div>`;
}

function supportWidget(color) {
  return `<aside class="support-help"><button id="support-open" type="button">Ask Stacey</button><dialog id="support-dialog"><h2>Stacey</h2><p>Ask about reviewing or responding to your quote.</p><div id="support-log" aria-live="polite"></div><form id="support-form"><label for="support-input">Your question</label><textarea id="support-input" maxlength="2000" required></textarea><button type="submit">Ask Stacey</button></form><button type="button" id="support-close">Close</button><small>Never share passwords or payment-card details.</small></dialog></aside><style>.support-help{margin-top:20px}.support-help dialog{width:min(480px,calc(100% - 24px));max-height:80vh;border:1px solid #dce2ec;border-radius:12px}.support-help dialog::backdrop{background:#17203388}#support-log{max-height:35vh;overflow:auto}.support-help .chat-message{padding:8px;margin:8px 0;background:#f4f6fa;border-radius:8px;white-space:pre-wrap}.support-help textarea{min-height:60px}.support-help button{margin:5px;padding:9px;border:0;border-radius:6px;background:${color};color:white;cursor:pointer}</style><script>const d=document.querySelector('#support-dialog'),f=document.querySelector('#support-form'),i=document.querySelector('#support-input'),l=document.querySelector('#support-log'),h=[];document.querySelector('#support-open').onclick=()=>d.showModal();document.querySelector('#support-close').onclick=()=>d.close();const add=(role,text)=>{const p=document.createElement('p');p.className='chat-message';p.textContent=(role==='user'?'You: ':'Assistant: ')+text;l.append(p);l.scrollTop=l.scrollHeight};f.onsubmit=async e=>{e.preventDefault();const text=i.value.trim();if(!text)return;h.push({role:'user',content:text});add('user',text);i.value='';const b=f.querySelector('button');b.disabled=true;try{const r=await fetch('/api/support-chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:h,language:document.documentElement.lang||'en'})}),v=await r.json();if(!r.ok)throw Error(v.error||'Support is unavailable.');h.push({role:'assistant',content:v.reply});add('assistant',v.reply)}catch(x){add('assistant',x.message+' Contact the business that sent this quote for quote-specific help.')}finally{b.disabled=false}};</script>`;
}

function mediaBlock(quote) {
  const media = publicMedia(quote);
  if (!media.length) return '';
  const figures = media.map(item => item.kind === 'video'
    ? `<figure class="media"><video controls playsinline src="${html(item.src)}" aria-label="${html(item.name)}"></video><figcaption>${html(item.name)}</figcaption></figure>`
    : `<figure class="media"><img src="${html(item.src)}" alt="${html(item.name)}"></figure>`).join('');
  return `<section aria-label="Job photos"><h2>From the job</h2>${figures}</section>`;
}

function itemRows(items, currency) {
  return items.map(item => {
    const quantity = Number(item.quantity) || 1;
    const unitPrice = Number(item.unit_price) || 0;
    const lineTotal = Number.isFinite(Number(item.total)) ? Number(item.total) : quantity * unitPrice;
    return `<tr><td>${html(item.description || '')}</td><td>${html(quantity)}</td><td>${html(formatMoney(unitPrice, currency))}</td><td>${html(formatMoney(lineTotal, currency))}</td></tr>`;
  }).join('');
}

function choiceFields(quote, priced) {
  const options = Array.isArray(quote.quote_options) ? quote.quote_options : [];
  const addons = Array.isArray(quote.quote_addons) ? quote.quote_addons : [];
  const optionCards = options.map(optionItem => `<label class="option-card"><input type="radio" name="quote-option" value="${html(optionItem.id)}"${optionItem.id === priced.option?.id ? ' checked' : ''}><span><strong>${html(optionItem.label || 'Option')}</strong><small class="muted"> ${html(optionItem.description || '')}</small></span><b>${html(formatMoney(optionItem.amount, quote.currency))}</b></label>`).join('');
  const addonCards = addons.map(addon => `<label class="addon-card"><input type="checkbox" name="quote-addon" value="${html(addon.id)}"><span><strong>${html(addon.label || 'Add-on')}</strong><small class="muted"> ${html(addon.description || '')}</small></span><b>${html(formatMoney(addon.amount, quote.currency))}</b></label>`).join('');
  return `${options.length ? `<fieldset class="options"><legend>Choose Good, Better, or Best</legend>${optionCards}</fieldset>` : ''}${addons.length ? `<fieldset class="addons"><legend>Optional add-ons</legend>${addonCards}</fieldset>` : ''}`;
}

function configJson(quote, priced) {
  const payload = {
    demo: Boolean(quote.demo),
    trade: quote.trade || '',
    currency: currencyCode(quote.currency),
    amount: Number(quote.amount) || 0,
    depositPercent: Number(quote.deposit_percent) || 0,
    stripeUrl: quote.stripe_payment_url || '',
    options: (quote.quote_options || []).map(optionItem => ({ id: optionItem.id, label: optionItem.label, amount: Number(optionItem.amount) || 0, line_items: optionItem.line_items || [] })),
    addons: (quote.quote_addons || []).map(addon => ({ id: addon.id, label: addon.label, amount: Number(addon.amount) || 0 })),
    lineItems: priced.lineItems || []
  };
  return JSON.stringify(payload).replace(/</g, '\\u003c');
}

function interactiveBlock(quote, priced, pdfPath) {
  const depositDue = priced.depositPercent > 0 && !quote.deposit_paid_at;
  const heading = depositDue ? 'Approve & pay deposit' : 'Approve this quote';
  const button = depositDue ? 'Approve & pay deposit' : 'Sign and accept';
  const intro = depositDue
    ? 'Your customer opens one link. No account required. Sign to approve, then continue to the deposit. The deposit updates when you change an option or add-on.'
    : 'Your customer opens one link. No account required. Sign to approve this quote.';
  const stripe = quote.stripe_payment_url ? `<noscript><p><a href="${html(quote.stripe_payment_url)}" rel="nofollow noopener">Pay deposit securely</a></p></noscript>` : '';
  const changeNote = quote.rejected_reason ? `<p class="banner">Latest note from this link: ${html(quote.rejected_reason)}</p>` : '';
  return `<section class="response" id="interactive" data-stripe-url="${html(quote.stripe_payment_url || '')}"><h2>${heading}</h2><p>${intro}</p>${changeNote}${choiceFields(quote, priced)}<label>Your name <input id="signer-name" maxlength="120" autocomplete="name" required></label><label>Email (optional) <input id="signer-email" type="email" maxlength="254" autocomplete="email"></label><label>Signature <canvas id="signature" width="640" height="180" aria-label="Draw your signature"></canvas></label><button type="button" class="secondary" id="clear-signature">Clear signature</button>${depositDue ? `<p class="deposit"><strong>Deposit (${html(priced.depositPercent)}%): <span id="deposit-amount">${html(formatMoney(priced.deposit, quote.currency))}</span></strong></p>` : ''}<button data-action="accept" id="approve-button">${button}</button> <a class="button secondary" id="server-download" href="${html(pdfPath)}">Download PDF</a>${stripe}<div class="changes"><h2>Request changes</h2><p>The quote stays open. The business gets your note.</p><label>What should change? <textarea id="change-request" maxlength="1000"></textarea></label><button data-action="changes" class="secondary" type="button">Request changes</button><h2>Decline instead</h2><label>Reason (optional) <textarea id="decline-reason" maxlength="1000"></textarea></label><button data-action="decline" class="secondary" type="button">Decline quote</button></div><p id="message" role="status"></p></section>`;
}

function receiptBlock(quote, priced, pdfPath) {
  const selection = quote.accepted_selection || {};
  const optionLabel = selection.option?.label || priced.option?.label || '';
  const addons = Array.isArray(selection.addons) && selection.addons.length ? selection.addons : priced.addons;
  const total = selection.total ?? priced.total;
  const deposit = selection.deposit ?? priced.deposit;
  const paid = quote.deposit_paid_at ? '<p>Deposit payment recorded.</p>' : priced.depositPercent > 0 && quote.stripe_payment_url ? `<p><a class="button" href="${html(quote.stripe_payment_url)}" rel="nofollow noopener">Pay deposit</a></p>` : priced.depositPercent > 0 ? '<p>Contact the business to arrange the deposit.</p>' : '';
  const signature = quote.accepted_signature ? `<img class="saved-signature" alt="Electronic signature" src="${html(quote.accepted_signature)}">` : '';
  const booking = quote.demo ? '' : quote.status === 'won' ? `<section class="booking-request"><h2>Request a service date</h2><p>Choose a preferred date. The business will confirm availability.</p><form id="booking-form"><label>Your name <input name="name" maxlength="70" required value="${html(quote.accepted_by_name || quote.customer)}"></label><label>Email <input name="email" type="email" maxlength="254" required value="${html(quote.accepted_by_email || '')}"></label><label>Preferred date and time <input name="scheduled_for" type="datetime-local" required></label><label>Note (optional) <textarea name="note" maxlength="1000"></textarea></label><button type="submit">Request a date</button><p id="booking-result" role="status"></p></form></section><script>document.querySelector('#booking-form')?.addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget,b=f.querySelector('button'),v=Object.fromEntries(new FormData(f));b.disabled=true;try{const r=await fetch(location.pathname+'/booking',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:v.name,email:v.email,scheduledFor:new Date(v.scheduled_for).toISOString(),note:v.note})}),j=await r.json();if(!r.ok)throw Error(j.error||'Could not send request.');document.querySelector('#booking-result').textContent='Request received. The business will follow up to confirm.';f.reset()}catch(x){document.querySelector('#booking-result').textContent=x.message}finally{b.disabled=false}});</script>` : '';
  return `<section class="receipt" id="receipt"><h2>${quote.status === 'lost' ? 'Quote declined' : 'Quote accepted'}</h2><section class="signature"><h3>Acceptance record</h3><p>${quote.accepted_at ? `Accepted ${html(quote.accepted_at)}` : 'Closed'}${quote.accepted_by_name ? ` by ${html(quote.accepted_by_name)}` : ''}.</p>${quote.accepted_by_email ? `<p>${html(quote.accepted_by_email)}</p>` : ''}${signature}${quote.rejected_reason ? `<p>${html(quote.rejected_reason)}</p>` : ''}</section>${optionLabel ? `<p>Option chosen: <strong>${html(optionLabel)}</strong></p>` : ''}${addons.map(addon => `<p>Add-on: ${html(addon.label)} (${html(formatMoney(addon.amount, quote.currency))})</p>`).join('')}<p class="amount">${html(formatMoney(total, quote.currency))}</p>${priced.depositPercent > 0 ? `<p>Deposit (${html(priced.depositPercent)}%): ${html(formatMoney(deposit, quote.currency))}</p>${paid}` : ''}<p><a class="button secondary" id="server-download" href="${html(pdfPath)}">Download PDF</a></p>${booking}<p>You can reopen this link anytime to see this confirmation.</p></section>`;
}

export function renderPublicQuote(quote, { origin = 'https://elitequoteflow.com', path = '/q/sample', pdfPath = '', embed = false } = {}) {
  const brand = quote.brand || {};
  const color = /^#[0-9a-f]{6}$/i.test(brand.brand_color || '') ? brand.brand_color : '#426DDE';
  const currency = currencyCode(quote.currency);
  const priced = priceQuote(quote, { optionId: defaultOptionId(quote), addonIds: quote.selected_addon_ids || quote.accepted_selection?.addons?.map(item => item.id) || [] });
  const closed = quote.status === 'won' || quote.status === 'lost';
  const title = `${brand.business_name || 'Service quote'} quote`;
  const description = `Review and approve this ${quote.service || 'service'} quote from ${brand.business_name || 'the business'}. Your customer opens one link. No account required.`;
  const image = `${origin}/landing/hvac.jpg`;
  const filePath = pdfPath || `${path.split('?')[0].replace(/\/pdf$/, '')}/pdf${path.includes('?') ? `?${path.split('?')[1]}` : ''}`;
  const banner = quote.demo ? `<p class="banner">Demo quote. You can approve, sign, and practice the deposit. No card is charged, and nothing is saved to a business account. <button type="button" class="secondary" id="reset-demo">Reset demo</button></p>` : '';
  const demoCheckout = quote.demo ? `<section id="demo-checkout" class="deposit" hidden><h2>Demo deposit checkout</h2><p>This stands in for Stripe. The card below is a sample number. Completing it does not create a charge.</p><p>Deposit due: <strong id="demo-deposit-amount">${html(formatMoney(priced.deposit, currency))}</strong></p><label>Card number <input value="4242 4242 4242 4242" readonly></label><label>Expiry <input value="12 / 34" readonly></label><label>CVC <input value="123" readonly></label><button type="button" id="demo-pay">Complete demo deposit</button> <button type="button" class="secondary" id="demo-skip">View receipt without paying</button></section>` : '';
  const body = `${banner}${brand.company_logo_url ? `<img class="logo" src="${html(brand.company_logo_url)}" alt="${html(brand.business_name || 'Business logo')}">` : ''}<div class="brand">${html(brand.business_name || 'Elite Quote Flow')}</div>${brand.company_address ? `<div class="address">${html(brand.company_address)}</div>` : ''}${brand.phone ? `<div class="address">${html(brand.phone)}</div>` : ''}<h1>${html(closed ? (quote.status === 'won' ? 'Quote accepted' : 'Quote declined') : 'Your service quote')}</h1><div class="customer">Prepared for ${html(quote.customer)}</div><p class="muted">Your customer opens one link. No account required.</p><section class="service"><strong>${html(quote.service)}</strong>${quote.expires_at ? `<div>Expires ${html(quote.expires_at)}</div>` : ''}</section>${mediaBlock(quote)}${priced.lineItems.length ? `<table><thead><tr><th>Item</th><th>Qty</th><th>Unit</th><th>Total</th></tr></thead><tbody id="item-body">${itemRows(priced.lineItems, currency)}</tbody></table>` : ''}<div class="summary">${quote.subtotal_amount != null && !quote.quote_options?.length ? `<div><span>Subtotal</span><span>${html(formatMoney(quote.subtotal_amount, currency))}</span></div>` : ''}${quote.discount_amount ? `<div><span>Discount</span><span>−${html(formatMoney(quote.discount_amount, currency))}</span></div>` : ''}${quote.tax_rate ? `<div><span>Tax (${html(quote.tax_rate)}%)</span><span>${html(formatMoney(Number(quote.amount) - Number(quote.subtotal_amount || quote.amount) + Number(quote.discount_amount || 0), currency))}</span></div>` : ''}</div><div class="amount" id="quote-total">${html(formatMoney(priced.total, currency))}</div>${quote.quote_terms ? `<section class="terms">${html(quote.quote_terms)}</section>` : ''}${closed ? receiptBlock(quote, priced, filePath) : interactiveBlock(quote, priced, filePath)}${demoCheckout}<section id="live-receipt" class="receipt" hidden></section>${legalFooter()}${supportWidget(color)}`;
  return `${pageHead({ title, description, color, origin, path: path.split('?')[0], image, embed })}<body class="${embed ? 'is-embed' : ''}"><main class="card">${body}</main><script type="application/json" id="quote-config">${configJson(quote, priced)}</script><script>${QUOTE_CLIENT_SCRIPT}</script></body></html>`;
}

export function renderUnavailablePage({ expired = false, quote = null, origin = 'https://elitequoteflow.com', path = '/q/unavailable' } = {}) {
  const brand = quote?.brand || {};
  const color = /^#[0-9a-f]{6}$/i.test(brand.brand_color || '') ? brand.brand_color : '#426DDE';
  const known = Boolean(quote && (brand.business_name || brand.phone || brand.company_address));
  const title = expired && known ? `This quote from ${brand.business_name || 'the business'} has expired` : 'We could not open this quote';
  const description = expired
    ? 'This quote link has passed its expiry date. Contact the business for a new link.'
    : 'This quote link is unavailable. Ask the business for a new link. No account is required when they send one.';
  const contact = expired && known ? `<section class="service"><strong>Contact ${html(brand.business_name || 'the business')}</strong>${brand.phone ? `<div>${html(brand.phone)}</div>` : ''}${brand.company_address ? `<div>${html(brand.company_address)}</div>` : ''}${quote.expires_at ? `<div>This quote expired ${html(quote.expires_at)}.</div>` : ''}<p>Ask them to send a fresh quote link. You still will not need an account.</p></section>` : `<section class="service"><strong>The link may be mistyped, or the business may have replaced it.</strong><p>Ask the business to send the quote again. When the link is current, you can review it, approve it, and pay a deposit without creating an account.</p></section>`;
  const image = `${origin}/landing/hvac.jpg`;
  return `${pageHead({ title, description, color, origin, path, image, embed: false })}<body><main class="card"><div class="brand">${html(expired && known ? (brand.business_name || 'Elite Quote Flow') : 'Elite Quote Flow')}</div><h1>${html(expired ? 'This quote has expired' : 'We could not open this quote')}</h1>${contact}<p><a class="button" href="/">Back to Elite Quote Flow</a></p>${legalFooter()}</main></body></html>`;
}

export function quoteContentSecurityPolicy(embed = false) {
  const ancestors = embed ? "frame-ancestors 'self'" : "frame-ancestors 'none'";
  return `default-src 'none'; img-src https: data:; media-src https: data: blob:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'self'; ${ancestors}`;
}
