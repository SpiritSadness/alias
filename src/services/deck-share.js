const SHARE_PREFIX = 'UNIFY1:';
export const MAX_SHARE_CARDS = 60;
const INVALID_CODE = 'Не удалось прочитать код. Скопируйте его целиком.';

function bytesToBase64Url(bytes) {
  let bin = '';
  for (const byte of bytes) bin += String.fromCharCode(byte);
  const b64 = typeof btoa === 'function'
    ? b64Encode(bin)
    : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function b64Encode(bin) {
  return btoa(bin);
}

function base64UrlToBytes(b64Url) {
  const padded = b64Url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64Url.length + 3) % 4);
  if (typeof atob === 'function') {
    const bin = atob(padded);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(padded, 'base64'));
}

function sanitizeCards(game, rawCards) {
  const list = Array.isArray(rawCards) ? rawCards : [];
  if (game === 'tod') {
    return list
      .filter(c => c && typeof c.text === 'string' && c.text.trim().length >= 4)
      .slice(0, MAX_SHARE_CARDS)
      .map(c => ({
        heat: ['chill', 'party', 'hot'].includes(c.heat) ? c.heat : 'party',
        kind: c.kind === 'dare' ? 'dare' : 'truth',
        text: c.text.trim().slice(0, 140)
      }));
  }
  if (game === 'never') {
    return list
      .filter(c => c && typeof c.text === 'string' && c.text.trim().length >= 4)
      .slice(0, MAX_SHARE_CARDS)
      .map(c => ({
        vibe: ['company', 'life', 'spicy', 'all'].includes(c.vibe) ? c.vibe : 'company',
        text: c.text.trim().slice(0, 140)
      }));
  }
  return [];
}

/**
 * Encode custom cards into a compact offline-portable UNIFY1:... share string.
 */
export function encodeCustomDeck({ game, cards } = {}) {
  if (game !== 'tod' && game !== 'never') return '';
  const cleaned = sanitizeCards(game, cards);
  if (!cleaned.length) return '';
  const payload = JSON.stringify({ v: 1, g: game, c: cleaned });
  const bytes = new TextEncoder().encode(payload);
  return `${SHARE_PREFIX}${bytesToBase64Url(bytes)}`;
}

/**
 * Decode and strictly validate a shared UNIFY1:... deck string.
 */
export function decodeCustomDeck(rawCode, { expectedGame = null } = {}) {
  const text = String(rawCode || '').trim();
  if (!text) return { ok: false, error: 'Вставьте код колоды' };
  const idx = text.indexOf(SHARE_PREFIX);
  if (idx < 0) return { ok: false, error: INVALID_CODE };

  const token = text.slice(idx + SHARE_PREFIX.length).split(/\s+/)[0];
  if (!token || !/^[A-Za-z0-9_-]+$/.test(token)) {
    return { ok: false, error: INVALID_CODE };
  }

  try {
    const json = new TextDecoder().decode(base64UrlToBytes(token));
    const parsed = JSON.parse(json);
    if (!parsed || parsed.v !== 1 || (parsed.g !== 'tod' && parsed.g !== 'never')) {
      return { ok: false, error: 'Эта версия игры не поддерживает код.' };
    }
    if (expectedGame && parsed.g !== expectedGame) {
      return {
        ok: false,
        error: parsed.g === 'tod'
          ? 'Этот код от «Правды или действия»'
          : 'Этот код от «Я никогда не…»'
      };
    }
    const cards = sanitizeCards(parsed.g, parsed.c);
    if (!cards.length) return { ok: false, error: 'В коде нет подходящих карточек' };
    return { ok: true, game: parsed.g, cards };
  } catch {
    return { ok: false, error: INVALID_CODE };
  }
}
