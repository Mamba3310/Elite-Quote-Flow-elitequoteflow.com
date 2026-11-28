export const MEDIA_LIMITS = {
  maxPhotos: 4,
  maxPhotoBytes: Math.floor(1.2 * 1024 * 1024),
  maxVideos: 1,
  maxVideoBytes: 4 * 1024 * 1024,
  photoTypes: ['image/jpeg', 'image/png', 'image/webp'],
  videoTypes: ['video/mp4', 'video/webm']
};

const DATA_IMAGE = /^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=\s]+$/i;
const DATA_VIDEO = /^data:video\/(mp4|webm);base64,[a-z0-9+/=\s]+$/i;
const HTTPS_URL = /^https:\/\/[\w\-./%@?&=:+~#]+$/i;
const SAME_ORIGIN = /^\/(?!\/)[\w\-./%@?&=:+~#]+$/;

export const html = (value = '') => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));

export function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function currencyCode(value) {
  return /^[A-Z]{3}$/.test(value || '') ? value : 'USD';
}

export function formatMoney(value, currency = 'USD') {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: currencyCode(currency) }).format(Number(value) || 0);
  } catch {
    return `${currencyCode(currency)} ${Number(value || 0).toFixed(2)}`;
  }
}

export function cleanId(value) {
  return String(value || '').trim().slice(0, 40).replace(/[^\w-]/g, '');
}

export function asList(value) {
  return Array.isArray(value) ? value : [];
}

export function defaultOptionId(quote) {
  const options = asList(quote?.quote_options);
  if (!options.length) return '';
  const current = cleanId(quote.selected_option_id);
  if (current && options.some(option => option.id === current)) return current;
  const saved = cleanId(quote.accepted_selection?.option?.id);
  if (saved && options.some(option => option.id === saved)) return saved;
  return (options.find(option => option.recommended) || options.find(option => Number(option.amount) === Number(quote.amount)) || options[0]).id;
}

export function priceQuote(quote = {}, selection = {}) {
  const options = asList(quote.quote_options);
  const addons = asList(quote.quote_addons);
  const optionId = cleanId(selection.optionId || defaultOptionId(quote));
  const option = options.find(item => item.id === optionId) || null;
  const requested = new Set(asList(selection.addonIds || quote.accepted_selection?.addons?.map(item => item.id) || quote.selected_addon_ids).map(cleanId));
  const chosenAddons = addons.filter(item => requested.has(item.id));
  const base = option ? Number(option.amount) || 0 : Number(quote.amount) || 0;
  const addonTotal = chosenAddons.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const total = roundMoney(Math.max(0, base + addonTotal));
  const depositPercent = Math.max(0, Math.min(100, Number(quote.deposit_percent) || 0));
  const deposit = roundMoney(total * depositPercent / 100);
  const lineItems = option && asList(option.line_items).length ? option.line_items : asList(quote.line_items);
  return { option, addons: chosenAddons, total, deposit, depositPercent, lineItems, base };
}

export function safeMediaSrc(item) {
  const src = String(item?.src || item?.url || '');
  const kind = item?.kind === 'video' ? 'video' : 'photo';
  if (kind === 'video') return DATA_VIDEO.test(src) || HTTPS_URL.test(src) || SAME_ORIGIN.test(src) ? src : '';
  return DATA_IMAGE.test(src) || HTTPS_URL.test(src) || SAME_ORIGIN.test(src) ? src : '';
}

export function publicMedia(quote) {
  return asList(quote?.job_media).slice(0, MEDIA_LIMITS.maxPhotos + MEDIA_LIMITS.maxVideos).map(item => {
    const kind = item?.kind === 'video' ? 'video' : 'photo';
    const src = safeMediaSrc({ ...item, kind });
    if (!src) return null;
    return { kind, name: String(item?.name || (kind === 'video' ? 'Job video' : 'Job photo')).slice(0, 80), src };
  }).filter(Boolean).filter((item, index, list) => item.kind === 'photo' ? list.filter(entry => entry.kind === 'photo').indexOf(item) < MEDIA_LIMITS.maxPhotos : list.filter(entry => entry.kind === 'video').indexOf(item) < MEDIA_LIMITS.maxVideos);
}

export function validateJobMedia(items) {
  const media = asList(items);
  const photos = media.filter(item => item?.kind !== 'video');
  const videos = media.filter(item => item?.kind === 'video');
  if (photos.length > MEDIA_LIMITS.maxPhotos) return `Attach up to ${MEDIA_LIMITS.maxPhotos} job photos.`;
  if (videos.length > MEDIA_LIMITS.maxVideos) return 'Attach one short video clip.';
  for (const item of media) {
    const kind = item?.kind === 'video' ? 'video' : 'photo';
    const type = String(item?.type || '');
    const allowed = kind === 'video' ? MEDIA_LIMITS.videoTypes : MEDIA_LIMITS.photoTypes;
    if (type && !allowed.includes(type)) return kind === 'video' ? 'Video must be an MP4 or WebM clip.' : 'Photos must be JPEG, PNG, or WebP.';
    if (!safeMediaSrc({ ...item, kind })) return 'That job file could not be stored.';
    const src = String(item.src || '');
    const bytes = src.startsWith('data:') ? Math.floor((src.split(',')[1] || '').replace(/\s/g, '').length * 3 / 4) : 0;
    const limit = kind === 'video' ? MEDIA_LIMITS.maxVideoBytes : MEDIA_LIMITS.maxPhotoBytes;
    if (bytes > limit) return kind === 'video' ? 'Video clips must be 4 MB or smaller.' : 'Each photo must be 1.2 MB or smaller.';
  }
  return '';
}
