const storageKey = 'emblem-class-picker-v1';

export function bindClassPickerState(panel, render, tiers, storage = globalThis.localStorage) {
  let saved;
  try { saved = JSON.parse(storage.getItem(storageKey)); } catch {}
  const state = {
    tier: tiers.includes(saved?.tier) ? saved.tier : '',
    search: typeof saved?.search === 'string' ? saved.search : '',
    scrollTop: Number.isFinite(saved?.scrollTop) ? Math.max(0, saved.scrollTop) : 0
  };
  const input = panel.querySelector('#class-search'), results = panel.querySelector('.class-results');
  const window = panel.ownerDocument.defaultView;
  const draw = () => {
    render(state);
    results.scrollTop = state.scrollTop;
  };
  const flush = () => {
    state.scrollTop = results.scrollTop;
    try { storage.setItem(storageKey, JSON.stringify(state)); } catch {}
  };
  input.value = state.search;
  input.oninput = () => { state.search = input.value; state.scrollTop = 0; draw(); };
  results.onscroll = () => { state.scrollTop = results.scrollTop; };
  window.addEventListener('pagehide', flush);
  draw();
  return {
    setTier(tier) { state.tier = tiers.includes(tier) ? tier : ''; state.scrollTop = 0; draw(); },
    dispose() {
      flush();
      window.removeEventListener('pagehide', flush);
      input.oninput = null;
      results.onscroll = null;
    }
  };
}
