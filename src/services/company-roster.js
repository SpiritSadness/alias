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

// IDs are identities; names are optional display text; slots keep avatars and
// fallback numbers stable when a different person leaves the company.
const LIMIT = COMPANY_PLAYER_PALETTE.length;

export function normalizeCompany(players = []) {
  const rows = (Array.isArray(players) ? players : []).slice(0, LIMIT);
  const knownIds = new Set(rows.map(p => p?.id).filter(id => typeof id === 'string' && id.length));
  const knownSlots = new Set(rows.map(p => p?.slot).filter(n => Number.isInteger(n) && n >= 0 && n < LIMIT));
  const ids = new Set();
  const slots = new Set();
  return rows.map((p, index) => {
    let slot = p?.slot;
    if (!knownSlots.has(slot) || slots.has(slot)) {
      slot = 0;
      while (knownSlots.has(slot) || slots.has(slot)) slot++;
    }
    slots.add(slot);
    let id = p?.id;
    if (!knownIds.has(id) || ids.has(id)) {
      // Deterministic for legacy name-only storage, including a read-only mount.
      id = `seat-${slot + 1}`;
      while (knownIds.has(id) || ids.has(id)) id += '-' + (index + 1);
    }
    ids.add(id);
    return { id, slot, name: String(typeof p === 'string' ? p : p?.name ?? '').slice(0, 18) };
  });
}
export function defaultCompany() {
  return normalizeCompany([{}, {}, {}]);
}
export function addCompanySeat(rows) {
  if (rows.length >= LIMIT) return rows;
  return normalizeCompany([...rows, { id: crypto.randomUUID(), name: '' }]);
}
export function buildCompanySeats(players = []) {
  return (players.length ? normalizeCompany(players) : defaultCompany()).map(p => ({
    ...p, label: p.name.trim() || `Игрок ${p.slot + 1}`, ...COMPANY_PLAYER_PALETTE[p.slot]
  }));
}
// A shared list is never filtered or deduplicated by name.
export function extractCompanyNames(players = []) {
  return players.length ? buildCompanySeats(players).map(p => p.label) : [];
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
  const names = extractCompanyNames(list);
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
