/**
 * Shared company roster utilities for all Unify party games.
 * Keeps player normalization, color assignments, and summary formatting in one game-agnostic place.
 */

export const COMPANY_PLAYER_PALETTE = [
  { color: '#e86858', slice: '#8c292b', sliceHi: '#b8393c' },
  { color: '#58b8e8', slice: '#254d75', sliceHi: '#346da3' },
  { color: '#f0b840', slice: '#8c5a18', sliceHi: '#b87822' },
  { color: '#64c96b', slice: '#275c32', sliceHi: '#398448' },
  { color: '#b47ef0', slice: '#532d7d', sliceHi: '#7240ab' },
  { color: '#f28b50', slice: '#8a4018', sliceHi: '#b85722' },
  { color: '#5bd4c2', slice: '#1d6157', sliceHi: '#2a8779' },
  { color: '#e86fa8', slice: '#7a2550', sliceHi: '#a6336d' },
  { color: '#a2c94b', slice: '#4d661a', sliceHi: '#6b8f24' },
  { color: '#789cf2', slice: '#2b407a', sliceHi: '#3c59ab' }
];

/** Extract unique non-empty player names (up to 10) from Unify's shared company list. */
export function extractCompanyNames(players = []) {
  const seen = new Set();
  const names = [];
  for (const p of Array.isArray(players) ? players : []) {
    const clean = String(p?.name || '').trim().slice(0, 18);
    if (!clean) continue;
    const key = clean.toLocaleLowerCase('ru');
    if (seen.has(key)) continue;
    seen.add(key);
    names.push(clean);
    if (names.length >= 10) break;
  }
  return names;
}

/** Return normalized seats (>=2 slots; neutral defaults Игрок 1..3 if unnamed) with palette colors. */
export function buildCompanySeats(companyPlayers = []) {
  const real = (Array.isArray(companyPlayers) ? companyPlayers : []).map((p, idx) => ({
    id: p?.id || `p-${idx + 1}`,
    name: String(p?.name || ''),
    label: String(p?.name || '').trim() || `Игрок ${idx + 1}`,
    ...(COMPANY_PLAYER_PALETTE[idx % COMPANY_PLAYER_PALETTE.length])
  }));
  if (real.length >= 2) return real;
  const target = real.length === 1 ? 2 : 3;
  const list = [...real];
  while (list.length < target) {
    const idx = list.length;
    list.push({
      id: `slot-${idx + 1}`,
      name: `Игрок ${idx + 1}`,
      label: `Игрок ${idx + 1}`,
      ...(COMPANY_PLAYER_PALETTE[idx % COMPANY_PLAYER_PALETTE.length])
    });
  }
  return list;
}

export function pluralPlayersRu(count) {
  const n = Math.abs(Number(count) || 0);
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} игрок`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} игрока`;
  return `${n} игроков`;
}

export function formatCompanySummary(companyPlayers = []) {
  const list = Array.isArray(companyPlayers) ? companyPlayers : [];
  const names = list.map(p => String(p?.name || '').trim()).filter(Boolean);
  if (names.length) {
    const preview = names.slice(0, 3).join(', ');
    const tail = names.length > 3 ? ` +${names.length - 3}` : '';
    return {
      title: `${preview}${tail}`,
      subtitle: `${pluralPlayersRu(names.length)} · Изменить`
    };
  }
  return {
    title: '+ Добавить друзей',
    subtitle: 'Один раз — для всех игр'
  };
}
