import { currencyCode, formatMoney, priceQuote, publicMedia } from './quote-pricing.js';

function pdfText(value) {
  return String(value ?? '').replace(/[^\x20-\x7E]/g, ' ').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function wrap(value, width = 92) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  if (!text) return [];
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > width) {
      if (line) lines.push(line);
      line = word.slice(0, width);
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export function quoteDocumentLines(quote = {}) {
  const selection = quote.accepted_selection || {};
  const priced = priceQuote(quote, {
    optionId: selection.option?.id || quote.selected_option_id || '',
    addonIds: Array.isArray(selection.addons) ? selection.addons.map(item => item.id) : quote.selected_addon_ids
  });
  const money = value => formatMoney(value, currencyCode(quote.currency));
  const brand = quote.brand || {};
  const lines = [
    brand.business_name || 'Service quote',
    brand.company_address || '',
    brand.phone ? `Phone: ${brand.phone}` : '',
    '',
    quote.demo ? 'DEMO QUOTE — no charge and no saved customer record' : '',
    quote.status === 'won' ? 'Quote accepted' : quote.status === 'lost' ? 'Quote declined' : 'Service quote',
    `Prepared for ${quote.customer || 'Customer'}`,
    quote.service || '',
    quote.expires_at ? `Valid through ${quote.expires_at}` : '',
    '',
    'Scope'
  ];
  const items = priced.lineItems.length ? priced.lineItems : [];
  if (!items.length) lines.push(quote.service || 'Service');
  for (const item of items) {
    const quantity = Number(item.quantity) || 1;
    const total = Number.isFinite(Number(item.total)) ? Number(item.total) : quantity * (Number(item.unit_price) || 0);
    lines.push(`${item.description || 'Item'}   qty ${quantity}   ${money(total)}`);
  }
  if (priced.option) lines.push('', `Selected option: ${priced.option.label} — ${money(priced.option.amount)}`);
  for (const addon of priced.addons) lines.push(`Add-on: ${addon.label} — ${money(addon.amount)}`);
  lines.push('', `Total ${money(selection.total ?? priced.total)}`);
  if (priced.depositPercent > 0) {
    const deposit = selection.deposit ?? priced.deposit;
    lines.push(`Deposit ${priced.depositPercent}% ${money(deposit)}${quote.deposit_paid_at ? ' — paid' : ''}`);
  }
  if (quote.quote_terms) lines.push('', 'Terms', ...wrap(quote.quote_terms));
  lines.push('', 'Acceptance record');
  if (quote.accepted_at || quote.accepted_by_name) {
    lines.push(`Accepted ${quote.accepted_at || 'online'}${quote.accepted_by_name ? ` by ${quote.accepted_by_name}` : ''}.`);
    if (quote.accepted_by_email) lines.push(quote.accepted_by_email);
    lines.push(quote.accepted_signature ? 'Electronic signature on file.' : 'Accepted online.');
  } else lines.push('Not yet accepted.');
  if (quote.rejected_reason) lines.push('', 'Response note', ...wrap(quote.rejected_reason));
  const media = publicMedia(quote);
  if (media.length) {
    lines.push('', 'Job photos and video on the online quote');
    for (const item of media) lines.push(`- ${item.kind === 'video' ? 'Video' : 'Photo'}: ${item.name}`);
  }
  lines.push('', 'Prepared with Elite Quote Flow');
  lines.push('Your customer opens one link. No account required.');
  return lines.filter(line => line !== undefined && line !== null);
}

export function buildQuotePdf(quote) {
  const lines = quoteDocumentLines(quote);
  const pages = [];
  for (let index = 0; index < lines.length; index += 46) pages.push(lines.slice(index, index + 46));
  if (!pages.length) pages.push(['Quote']);
  const fontId = 1;
  const contentIds = pages.map((_, index) => 2 + index);
  const pageIds = pages.map((_, index) => 2 + pages.length + index);
  const pagesId = 2 + pages.length * 2;
  const catalogId = pagesId + 1;
  const objects = new Map();
  objects.set(fontId, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  pages.forEach((pageLines, index) => {
    const commands = ['BT', '/F1 11 Tf', '14 TL', '50 760 Td'];
    pageLines.forEach((line, lineIndex) => {
      const shown = `(${pdfText(line).slice(0, 140)}) Tj`;
      commands.push(lineIndex === 0 ? shown : `T* ${shown}`);
    });
    commands.push('ET');
    const stream = commands.join('\n');
    objects.set(contentIds[index], `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`);
    objects.set(pageIds[index], `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 612 792] /Contents ${contentIds[index]} 0 R /Resources << /Font << /F1 ${fontId} 0 R >> >> >>`);
  });
  objects.set(pagesId, `<< /Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] >>`);
  objects.set(catalogId, `<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  let offset = 0;
  const chunks = ['%PDF-1.4\n'];
  offset += Buffer.byteLength(chunks[0]);
  const xref = [0];
  for (let id = 1; id <= catalogId; id += 1) {
    xref[id] = offset;
    const body = `${id} 0 obj\n${objects.get(id)}\nendobj\n`;
    chunks.push(body);
    offset += Buffer.byteLength(body);
  }
  const xrefOffset = offset;
  let xrefTable = `xref\n0 ${catalogId + 1}\n0000000000 65535 f \n`;
  for (let id = 1; id <= catalogId; id += 1) xrefTable += `${String(xref[id]).padStart(10, '0')} 00000 n \n`;
  chunks.push(xrefTable);
  chunks.push(`trailer\n<< /Size ${catalogId + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);
  return Buffer.from(chunks.join(''));
}
