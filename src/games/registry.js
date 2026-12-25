/**
 * Declarative registry of games inside the Unify hub.
 * Adding a new game only requires registering its entry action, views, and world position.
 */
import {EXTRA_META} from './extra/meta.js?v=97';

export const HUB_WORLD_POS = Object.freeze({ x: 0, y: 0 });

export const UNIFY_GAMES = Object.freeze([
  Object.freeze({
    id: 'alias',
    title: 'Alias',
    openAction: 'open-alias',
    entryView: 'home',
    views: Object.freeze(['home', 'setup', 'game', 'stats', 'words']),
    worldPos: Object.freeze({ x: -1, y: 0 })
  }),
  Object.freeze({
    id: 'tod',
    title: 'Правда или действие',
    openAction: 'open-tod',
    entryView: 'tod-setup',
    views: Object.freeze(['tod-setup', 'tod-play']),
    worldPos: Object.freeze({ x: 1, y: 0 })
  }),
  Object.freeze({
    id: 'never',
    title: 'Я никогда не…',
    openAction: 'open-never',
    entryView: 'never-setup',
    views: Object.freeze(['never-setup', 'never-play']),
    worldPos: Object.freeze({ x: 0, y: 1 })
  }),
  Object.freeze({id:'danetki', title:'Данетки', openAction:'open-danetki', entryView:'danetki',
    views:Object.freeze(['danetki']), worldPos:Object.freeze({x:0,y:-1})}),
  ...EXTRA_META.map(meta=>Object.freeze({id:meta.id,title:meta.title,openAction:meta.openAction,entryView:meta.view,views:Object.freeze([meta.view]),worldPos:meta.world}))
]);

export function findGameByOpenAction(action) {
  return UNIFY_GAMES.find(game => game.openAction === action) || null;
}

export function findGameByView(view) {
  return UNIFY_GAMES.find(game => game.views.includes(view)) || null;
}

export function resolveWorldPosForView(view) {
  if (!view || view === 'unify') return HUB_WORLD_POS;
  return findGameByView(view)?.worldPos || HUB_WORLD_POS;
}

export function isUnifyPartyView(view) {
  const game = findGameByView(view);
  return Boolean(game && (game.id === 'tod' || game.id === 'never'));
}
