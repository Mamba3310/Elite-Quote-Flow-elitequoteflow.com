export const QUOTE_CLIENT_SCRIPT = `(() => {
  const configNode = document.querySelector('#quote-config');
  if (!configNode) return;
  const config = JSON.parse(configNode.textContent);
  const money = value => new Intl.NumberFormat('en-US', { style: 'currency', currency: config.currency || 'USD' }).format(Number(value) || 0);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const storageKey = 'eqf-demo-quote:' + (config.trade || 'sample');
  const readDemo = () => {
    if (!config.demo) return null;
    try { return JSON.parse(sessionStorage.getItem(storageKey) || 'null'); } catch { return null; }
  };
  const writeDemo = state => { try { sessionStorage.setItem(storageKey, JSON.stringify(state)); } catch { /* session storage can be blocked */ } };
  const selected = () => {
    const optionId = document.querySelector('input[name="quote-option"]:checked')?.value || '';
    const addonIds = [...document.querySelectorAll('input[name="quote-addon"]:checked')].map(node => node.value);
    const option = (config.options || []).find(item => item.id === optionId) || null;
    const addons = (config.addons || []).filter(item => addonIds.includes(item.id));
    const base = option ? Number(option.amount) || 0 : Number(config.amount) || 0;
    const extra = addons.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const total = Math.round((base + extra) * 100) / 100;
    const deposit = Math.round(total * (Number(config.depositPercent) || 0)) / 100;
    return { option, optionId, addons, addonIds, total, deposit };
  };
  const renderTotals = () => {
    const price = selected();
    const total = document.querySelector('#quote-total');
    if (total) total.textContent = money(price.total);
    const deposit = document.querySelector('#deposit-amount');
    if (deposit) deposit.textContent = money(price.deposit);
    const body = document.querySelector('#item-body');
    const items = price.option && price.option.line_items && price.option.line_items.length ? price.option.line_items : (config.lineItems || []);
    if (!body) return;
    body.innerHTML = items.map(item => {
      const quantity = Number(item.quantity) || 1;
      const unit = Number(item.unit_price) || 0;
      const line = Number.isFinite(Number(item.total)) ? Number(item.total) : quantity * unit;
      return '<tr><td>' + esc(item.description || '') + '</td><td>' + esc(quantity) + '</td><td>' + esc(money(unit)) + '</td><td>' + esc(money(line)) + '</td></tr>';
    }).join('');
  };
  document.querySelectorAll('input[name="quote-option"], input[name="quote-addon"]').forEach(input => input.addEventListener('change', renderTotals));
  const canvas = document.querySelector('#signature');
  const context = canvas && canvas.getContext('2d');
  let drawing = false;
  let hasInk = false;
  if (canvas && context) {
    document.querySelector('#clear-signature')?.addEventListener('click', () => { context.clearRect(0, 0, canvas.width, canvas.height); hasInk = false; });
    context.lineWidth = 2.4;
    context.lineCap = 'round';
    context.strokeStyle = '#172033';
    const point = event => {
      const rect = canvas.getBoundingClientRect();
      return { x: (event.clientX - rect.left) * canvas.width / rect.width, y: (event.clientY - rect.top) * canvas.height / rect.height };
    };
    canvas.addEventListener('pointerdown', event => { drawing = true; canvas.setPointerCapture(event.pointerId); const start = point(event); context.beginPath(); context.moveTo(start.x, start.y); });
    canvas.addEventListener('pointermove', event => { if (!drawing) return; const next = point(event); context.lineTo(next.x, next.y); context.stroke(); hasInk = true; });
    for (const name of ['pointerup', 'pointercancel']) canvas.addEventListener(name, () => { drawing = false; });
  }
  const statusMessage = () => document.querySelector('#message');
  const setMessage = text => { const node = statusMessage(); if (node) node.textContent = text; };
  const downloadPdf = async state => {
    const demoState = state || readDemo();
    const usePost = Boolean(config.demo && demoState);
    try {
      const response = await fetch(location.pathname + '/pdf', {
        method: usePost ? 'POST' : 'GET',
        headers: usePost ? { 'Content-Type': 'application/json' } : undefined,
        body: usePost ? JSON.stringify(demoState) : undefined
      });
      if (!response.ok) throw new Error('Could not prepare the PDF.');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'quote.pdf';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (error) { setMessage(error.message || 'Could not prepare the PDF.'); }
  };
  const showReceipt = state => {
    const panel = document.querySelector('#interactive');
    if (panel) panel.hidden = true;
    const checkout = document.querySelector('#demo-checkout');
    if (checkout) checkout.hidden = true;
    const receipt = document.querySelector('#live-receipt');
    if (!receipt) return;
    const option = (config.options || []).find(item => item.id === state.optionId) || null;
    const addons = (config.addons || []).filter(item => (state.addonIds || []).includes(item.id));
    const base = option ? Number(option.amount) || 0 : Number(config.amount) || 0;
    const extra = addons.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const total = Math.round((base + extra) * 100) / 100;
    const deposit = Math.round(total * (Number(config.depositPercent) || 0)) / 100;
    let markup = '<h2>Quote accepted</h2><p>Accepted by ' + esc(state.name || 'you') + '. This confirmation stays on this link in this browser.</p>';
    if (option) markup += '<p>Option chosen: <strong>' + esc(option.label) + '</strong></p>';
    addons.forEach(item => { markup += '<p>Add-on: ' + esc(item.label) + ' (' + esc(money(item.amount)) + ')</p>'; });
    markup += '<p class="amount" id="quote-total">' + esc(money(total)) + '</p>';
    if (Number(config.depositPercent) > 0) markup += '<p>Deposit ' + esc(money(deposit)) + (state.depositPaid ? ' — demo payment recorded. No card was charged.' : ' — not paid in this demo.') + '</p>';
    if (state.signature) markup += '<section class="signature"><h3>Acceptance record</h3><img alt="Electronic signature" class="saved-signature" src="' + esc(state.signature) + '"></section>';
    markup += '<p><button type="button" id="download-pdf-live">Download PDF</button></p>';
    receipt.innerHTML = markup;
    receipt.hidden = false;
    receipt.querySelector('#download-pdf-live')?.addEventListener('click', () => downloadPdf(state));
  };
  const showClosed = state => {
    const panel = document.querySelector('#interactive');
    if (panel) panel.hidden = true;
    const receipt = document.querySelector('#live-receipt');
    if (!receipt) return;
    const title = state.status === 'changes' ? 'Change request noted' : 'Quote declined';
    const note = state.status === 'changes'
      ? 'On a live quote, the business is emailed and the quote stays open. This demo keeps the note only in this browser.'
      : 'On a live quote, the business is emailed. This demo does not contact anyone.';
    receipt.innerHTML = '<h2>' + esc(title) + '</h2>' + (state.reason ? '<p>' + esc(state.reason) + '</p>' : '') + '<p>' + esc(note) + '</p>';
    receipt.hidden = false;
  };
  document.querySelector('#server-download')?.addEventListener('click', event => {
    if (!config.demo || !readDemo()) return;
    event.preventDefault();
    downloadPdf(readDemo());
  });
  const demoCheckout = document.querySelector('#demo-checkout');
  document.querySelector('#demo-pay')?.addEventListener('click', () => {
    const state = readDemo() || {};
    state.depositPaid = true;
    state.status = 'accepted';
    writeDemo(state);
    showReceipt(state);
  });
  document.querySelector('#demo-skip')?.addEventListener('click', () => {
    const state = readDemo() || {};
    state.depositPaid = false;
    state.status = 'accepted';
    writeDemo(state);
    showReceipt(state);
  });
  document.querySelector('#reset-demo')?.addEventListener('click', () => {
    try { sessionStorage.removeItem(storageKey); } catch { /* ignore */ }
    location.href = location.pathname;
  });
  const existing = readDemo();
  if (existing?.status === 'accepted') showReceipt(existing);
  else if (existing?.status === 'declined' || existing?.status === 'changes') showClosed(existing);
  document.querySelectorAll('[data-action]').forEach(button => button.addEventListener('click', async () => {
    const action = button.dataset.action;
    const accept = action === 'accept';
    const name = document.querySelector('#signer-name')?.value.trim() || '';
    const email = document.querySelector('#signer-email')?.value.trim() || '';
    const reason = (action === 'decline' ? document.querySelector('#decline-reason') : document.querySelector('#change-request'))?.value.trim() || '';
    if (accept && (!name || !hasInk)) { setMessage('Enter your name and sign in the box to accept.'); return; }
    if (action === 'changes' && reason.length < 3) { setMessage('Tell the business what you would like changed.'); return; }
    if (action === 'decline' && !window.confirm('Decline this quote?')) return;
    const price = selected();
    button.disabled = true;
    try {
      const response = await fetch(location.pathname, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, name, email, signature: accept && canvas ? canvas.toDataURL('image/png') : '', reason, optionId: price.optionId, addonIds: price.addonIds })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not save your response.');
      if (config.demo) {
        const state = { status: result.status === 'accepted' ? 'accepted' : action === 'changes' ? 'changes' : 'declined', name, email, signature: accept && canvas ? canvas.toDataURL('image/png') : '', reason, optionId: price.optionId, addonIds: price.addonIds, depositPaid: false, at: new Date().toISOString() };
        writeDemo(state);
        if (result.status === 'accepted' && result.depositDue) {
          const due = document.querySelector('#demo-deposit-amount');
          if (due) due.textContent = money(price.deposit);
          document.querySelector('#interactive')?.setAttribute('hidden', '');
          if (demoCheckout) { demoCheckout.hidden = false; demoCheckout.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
          return;
        }
        if (state.status === 'accepted') showReceipt(state);
        else showClosed(state);
        return;
      }
      if (result.checkoutUrl) { location.href = result.checkoutUrl; return; }
      const unchanged = Math.abs(price.total - Number(config.amount)) < 0.001;
      if (accept && config.stripeUrl && Number(config.depositPercent) > 0 && unchanged) { location.href = config.stripeUrl; return; }
      location.reload();
    } catch (error) {
      setMessage(error.message || 'Could not reach the quote service. Retry.');
      button.disabled = false;
    }
  }));
})();`;
