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
  let chosen = null;
  if (!img) return () => {};
  // Never show a broken-image badge over the fallback. No retry loop, network
  // fallback or change of scenery if one optional painting fails to decode.
  img.addEventListener('error', () => { img.hidden = true; });
  return visible => {
    if (visible && !chosen) {
      const proposed = choose();
      chosen = Object.hasOwn(scenes, proposed) ? proposed : 'cabin';
      layer.dataset.scene = chosen;
      img.src = scenes[chosen];
    }
    layer.hidden = !visible;
  };
}
