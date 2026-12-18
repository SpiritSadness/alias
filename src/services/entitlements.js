/**
 * Product plan & Unify+ feature entitlement scaffold.
 * In Unify 1.0 every game, mode, and local pack is free; this module provides a single
 * contract for cloud packs, online rooms, and Android Play / RuStore billing integration.
 */

export const UNIFY_PLANS = Object.freeze({
  FREE: 'free',
  PLUS: 'plus'
});

export const UNIFY_CATALOG = Object.freeze([
  {
    id: 'core-games',
    title: 'Все 3 игры офлайн (Alias, Правда/Действие, Я никогда не)',
    badge: 'v1.0',
    unlockedInV1: true,
    tier: UNIFY_PLANS.FREE
  },
  {
    id: 'custom-deck-share',
    title: 'Свои колоды и обмен по коду с друзьями',
    badge: 'v1.0',
    unlockedInV1: true,
    tier: UNIFY_PLANS.FREE
  },
  {
    id: 'cloud-packs',
    title: 'Облачные наборы карт (мемы, праздники, фильмы)',
    badge: 'Unify 1.5',
    unlockedInV1: false,
    tier: UNIFY_PLANS.PLUS
  },
  {
    id: 'online-rooms',
    title: 'Онлайн-комнаты по QR и коду с разных телефонов',
    badge: 'Unify 2.0',
    unlockedInV1: false,
    tier: UNIFY_PLANS.PLUS
  }
]);

const ENTITLEMENT_STORAGE_KEY = 'unify-entitlements-v1';

export function createEntitlementService({ storage = null } = {}) {
  let plan = UNIFY_PLANS.FREE;
  const activePacks = new Set(['core-games', 'custom-deck-share']);

  function load() {
    if (!storage) return;
    try {
      const raw = storage.getItem(ENTITLEMENT_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === 'object') {
        if (parsed.plan === UNIFY_PLANS.PLUS) plan = UNIFY_PLANS.PLUS;
        if (Array.isArray(parsed.packs)) {
          for (const id of parsed.packs) {
            if (typeof id === 'string' && id) activePacks.add(id);
          }
        }
      }
    } catch {
      // Optional storage
    }
  }

  load();

  return {
    getPlan() {
      return plan;
    },
    isPlus() {
      return plan === UNIFY_PLANS.PLUS;
    },
    hasFeature(featureId) {
      const entry = UNIFY_CATALOG.find(item => item.id === featureId);
      if (!entry) return false;
      if (entry.unlockedInV1) return true;
      return plan === UNIFY_PLANS.PLUS || activePacks.has(featureId);
    },
    getCatalog() {
      return UNIFY_CATALOG.map(item => ({
        ...item,
        unlocked: item.unlockedInV1 || plan === UNIFY_PLANS.PLUS || activePacks.has(item.id)
      }));
    }
  };
}
