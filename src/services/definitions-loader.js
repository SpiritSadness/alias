let loadingPromise = null;

/**
 * Lazily import the ~1.2 MB definitions dictionary only when the user opens
 * a word definition in review, keeping initial startup light and fast.
 */
export async function loadDefinitions() {
  if (!loadingPromise) {
    loadingPromise = import('../../definitions.js?v=71')
      .then(mod => mod.DEFINITIONS || {})
      .catch(error => {
        loadingPromise = null;
        throw error;
      });
  }
  return loadingPromise;
}

export async function getWordDefinitions(family) {
  const dict = await loadDefinitions();
  return dict[family] || [];
}
