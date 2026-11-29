export const LASTMOD = '2026-11-28';

export const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export const nav = `<nav class="landing-nav site-nav"><a class="brand" href="/" aria-label="Elite Quote Flow home"><span class="brand-mark brand-monogram" aria-hidden="true">EQF</span><span class="brand-name">ELITE <span class="brand-accent">QUOTE FLOW</span><small>FINANCIAL WORKSPACE</small></span></a><div class="site-nav-links"><a href="/estimates">Estimates</a><a href="/follow-up">Follow-up</a><a href="/payments">Payments</a><a href="/pricing">Pricing</a><a href="/trades#trades-directory">Service Trades</a><a href="/?signin=1">Sign in</a><a class="button button-primary" href="/?start=1">Start free</a></div></nav>`;

export const footer = `<footer class="site-footer"><nav aria-label="Site"><a href="/pricing">Pricing</a><a href="/estimates">Estimates</a><a href="/follow-up">Follow-up</a><a href="/payments">Payments</a><a href="/sample-quote">Sample quote</a><a href="/compare/housecall-pro">Vs Housecall Pro</a><a href="/compare/jobber">Vs Jobber</a><a href="/trades">Trades</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></nav><p>Elite Quote Flow keeps the estimate, the follow-up, and the path to getting paid in one place. Job-payment card fees are Stripe’s, on the contractor’s own account.</p></footer>`;

const headLinks = `<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Manrope:wght@700;800&display=swap" rel="stylesheet"><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/landing-refresh.css"><link rel="stylesheet" href="/landing-motion.css"><link rel="stylesheet" href="/site-pages.css">`;

export function pageDocument({ title, description, path, robots = 'index,follow', body }) {
  const url = `https://elitequoteflow.com${path}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#e7eef4"><meta name="robots" content="${robots}"><meta name="description" content="${esc(description)}"><meta property="og:site_name" content="Elite Quote Flow"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${url}"><meta property="og:image" content="https://elitequoteflow.com/landing/hvac.jpg"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="https://elitequoteflow.com/landing/hvac.jpg"><link rel="canonical" href="${url}"><title>${esc(title)}</title>${headLinks}</head><body><main class="landing-screen site-screen">${nav}${body}${footer}</main></body></html>`;
}

export function sitemap(paths) {
  const urls = paths.map(path => `  <url><loc>https://elitequoteflow.com${path === '/' ? '/' : path}</loc><lastmod>${LASTMOD}</lastmod></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
