import {WINTER_EDITION} from '../services/season.js?v=97';
import { createHubAmbient } from './hub-ambient.js?v=97';
// These literal paths are packed with the app and integrity-pinned by the SW.
const scenes = Object.freeze({
  cabin: './assets/hub/hub-01-dom-v2.webp',
  cafe: './assets/hub/hub-02-kafe-v2.webp',
  campfire: './assets/hub/hub-03-koster-v2.webp',
  veranda: './assets/hub/hub-04-veranda-v2.webp',
  winterVillage: './assets/hub/hub-05-derevnya-v2.webp'
});
export function createHubBackdrop(layer, choose) {
  const img = layer?.querySelector('img');
  let chosen = null, ready = Promise.resolve();
  if (img) img.hidden = true;
  createHubAmbient(layer);
  const prepare = () => {
    if (!img) return ready;
    if (!chosen) {
      const proposed = choose();
      chosen = Object.hasOwn(scenes, proposed) ? proposed : 'cabin';
      layer.dataset.scene = chosen;
      layer.dataset.artReady = 'pending';
      ready = new Promise(resolve => {
        let settled = false;
        const finish = decoded => {
          if (settled) return;
          settled = true;
          clearTimeout(timeout);
          img.hidden = !decoded;
          layer.dataset.artReady = decoded ? 'decoded' : 'fallback';
          resolve();
        };
        // One local image, one bounded load. Never replace fallback late.
        const timeout = setTimeout(() => finish(false), 2500);
        img.src = WINTER_EDITION?`./assets/hub-winter/${chosen}.webp`:scenes[chosen];
        img.decode().then(() => finish(true), () => finish(false));
      });
    }
    return ready;
  };
  const show = visible => {
    if (!img) return;
    if (visible) void prepare();
    layer.hidden = !visible;
  };
  show.prepare = prepare;
  show.ready = () => ready;
  return show;
}
