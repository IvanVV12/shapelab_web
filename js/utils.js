let toastTimeout = null;

export function toSafeString(val, fallback = '') {
  if (val === null || val === undefined) return fallback;
  return String(val).trim();
}

export function compareSpanishText(a, b) {
  return toSafeString(a).localeCompare(toSafeString(b), 'es', { sensitivity: 'base' });
}

export function normalizeText(text) {
  if (text === null || text === undefined) return '';
  return String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function compactText(normalizedStr) {
  return normalizedStr.replace(/\s+/g, '');
}

export function getQueryTokens(rawQuery) {
  const normalized = normalizeText(rawQuery);
  if (!normalized) return [];
  return normalized.split(' ').filter(Boolean);
}

export function textMatchesSingleToken(normalizedTarget, compactTarget, token) {
  if (!token) return true;
  return normalizedTarget.includes(token) || compactTarget.includes(token);
}

export function textMatchesAllTokens(rawText, tokens) {
  if (!tokens || tokens.length === 0) return true;
  const norm = normalizeText(rawText);
  const comp = compactText(norm);
  return tokens.every(tok => textMatchesSingleToken(norm, comp, tok));
}

export function escapeHtml(text) {
  if (text === null || text === undefined) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function parseNumericField(rawValue) {
  if (rawValue === '' || rawValue === null || rawValue === undefined) return null;
  const cleaned = String(rawValue).trim().replace(',', '.');
  if (cleaned === '') return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function isEnabled(rawValue) {
  if (typeof rawValue === 'boolean') return rawValue;
  if (typeof rawValue === 'number') return rawValue === 1;
  if (rawValue === null || rawValue === undefined) return false;
  const normalized = String(rawValue).trim().toLowerCase();
  return normalized === 'true' || normalized === '1' || normalized === 'sí' || normalized === 'si' || normalized === 'yes';
}

export function showToast(message) {
  const toast = document.getElementById('toastBanner');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('visible');
  if (toastTimeout) clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.remove('visible');
  }, 2200);
}
