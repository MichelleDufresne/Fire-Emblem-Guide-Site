import { createUiSound, defaultVolume } from './ui-sound.js';

const sound = createUiSound();
const muteKey = 'emblem-ui-muted-v1';
const volumeKey = 'emblem-ui-volume-v1';
const motions = new WeakMap();
const ease = 'cubic-bezier(.18,.83,.22,1)';

export function playCue(name) {
  if (!globalThis.document?.hidden) sound.play(name);
}

export function initFeedback() {
  const toggle = document.querySelector('#ui-sound');
  const slider = document.querySelector('#ui-volume');
  const preview = document.querySelector('#ui-preview');
  let volume = defaultVolume;
  function setMuted(muted, level = volume) {
    sound.setEnabled(!muted);
    sound.setVolume(level);
    toggle.setAttribute('aria-pressed', String(!muted));
    toggle.title = muted ? 'Enable sound effects' : 'Mute sound effects';
    slider.value = muted ? 0 : level;
    slider.style.setProperty('--level', slider.value + '%');
    slider.setAttribute('aria-valuetext', slider.value + '%');
    slider.title = 'Sound effects ' + slider.value + '%';
    preview.disabled = muted;
    preview.textContent = slider.value + '%';
    preview.title = muted ? 'Sound effects muted' : 'Test sound at ' + preview.textContent;
    preview.setAttribute('aria-label', preview.title);
  }
  function saveVolume() {
    try {
      localStorage.setItem(muteKey, String(slider.valueAsNumber === 0));
      localStorage.setItem(volumeKey, String(volume));
    } catch { /* Session only. */ }
  }
  try {
    const stored = Number(localStorage.getItem(volumeKey));
    if (Number.isInteger(stored) && stored > 0 && stored <= 100) volume = stored;
    setMuted(localStorage.getItem(muteKey) === 'true');
  } catch { setMuted(false); }
  slider.addEventListener('input', () => {
    setMuted(slider.valueAsNumber === 0, slider.valueAsNumber);
  });
  slider.addEventListener('change', () => {
    // Dragging to zero must restore the last committed level, not the last pixel.
    if (slider.valueAsNumber > 0) volume = slider.valueAsNumber;
    saveVolume();
  });
  toggle.addEventListener('click', () => {
    const muted = toggle.getAttribute('aria-pressed') === 'true';
    setMuted(muted);
    saveVolume();
    if (!muted) { sound.unlock(); playCue('select'); }
    pulse(toggle.querySelector('svg'));
  });

  bindPressSounds();
  if (window.chrome?.webview) {
    // Prepare the desktop audio device and buffers before the first interaction.
    if (window.requestIdleCallback) window.requestIdleCallback(sound.prepare, { timeout: 400 });
    else setTimeout(sound.prepare, 0);
  }
}

// A newer selection supersedes the old animation, never the action itself.
function animate(target, frames, duration) {
  if (!target?.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  motions.get(target)?.cancel();
  const action = target.animate(frames, { duration, easing: ease });
  motions.set(target, action);
  return action;
}

export function reveal(target, x = 0, y = 6) {
  const start = { opacity: .38 };
  if (x || y) start.translate = x + 'px ' + y + 'px';
  animate(target, [start, { opacity: 1, translate: 'none' }], 165);
}

export function pulse(target) {
  animate(target, [{ scale: '.93' }, { scale: '1.035', offset: .5 }, { scale: '1' }], 225);
}

export function dismissPicker(panel, comparison) {
  for (const element of [panel, comparison]) {
    if (!element) continue;
    // Release IDs immediately so a quick reopen can never attach to the outgoing picker.
    element.inert = true;
    element.removeAttribute('id');
    element.querySelectorAll('[id]').forEach(child => child.removeAttribute('id'));
    const exit = animate(element, [{ opacity: 0, translate: element === panel ? '-28px 0' : '12px 0' }], 105);
    if (exit) exit.onfinish = exit.oncancel = () => element.remove();
    else element.remove();
  }
}

const arrowTargets = '[data-page], [data-pick-class], [data-pick-mount]';
const tabs = [
  ['[data-filter]', '#party-rows'],
  ['[data-class-tier], [data-mount-bond]', '.class-results'],
  ['[data-picker-route]', '#character-results'],
  ['[data-rg-route]', '.rg-results'],
  ['[data-rg-detail-tab]', '[role="tabpanel"]'],
  ['[data-map-tab], [data-map-category], [data-map-quest-tab]', '.map-results'],
  ['[data-map-route], [data-map-view]', '.map-stage']
];

const actions = {
  switch: '[data-page], [data-open-plan], [data-list], [data-person-seed]',
  back: `[data-close], [data-close-class], [data-close-mount], [data-cancel-plan-links], [data-map-back],
    [data-cancel-reset], [data-map-close], [data-rg-skill-close], [data-action="stop-search"],
    [data-delete-person], [data-delete-entry], [data-remove-plan-group], #delete-list`,
  open: `[data-class-picker], [data-mount-picker], [data-choose-character], [data-new-plan-group],
    [data-add-group-plan], [data-edit-plan-group], [data-link-party-plans], [data-reset-plan],
    [data-clear-progress], [data-action="add-list"], [data-action="edit-list"], [data-action="new-plan"],
    [data-action="paste-observations"], #save-plan-person, [data-map-item], [data-map-place],
    [data-map-license-place], [data-map-quest], [data-map-battle], [data-map-locate]`,
  confirm: `[data-picker-id], [data-pick-class], [data-pick-mount], [data-modifier-mode], [data-complete],
    [data-plan-complete-next], [data-move-to-group], [data-confirm-reset], [data-use-seed]`
};

function buttonCue(button, event) {
  if (button.matches(':disabled, [aria-disabled="true"], #ui-sound, [data-sidebar-drag], [data-drag-person]')) return;
  if (button.matches('.game-switch a')) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || button.hasAttribute('aria-current')) return;
    return 'switch';
  }
  if (button.type === 'submit' && button.form) return; // Wait for validation.
  if (button.matches('summary')) return button.parentElement.open ? 'back' : 'open';
  if (button.matches('[data-history="undo"], #toast-undo, [data-plan-skip][aria-pressed="true"]')) return 'back';
  if (button.matches('[aria-current]')) return 'select';
  if (tabs.some(([selector]) => button.matches(selector))) {
    return button.matches('.active, [aria-selected="true"]') ? 'select' : 'switch';
  }
  if (button.matches('[data-disclosure], [data-workspace-menu]')) {
    return button.getAttribute('aria-expanded') === 'true' ? 'back' : 'open';
  }
  if (button.matches('[data-toggle-done], [data-party-step-complete], [data-plan-complete], [data-map-visited], [data-map-complete], [data-map-track]')) {
    return button.matches('[aria-pressed="true"], [data-party-control="undo"], .done, .active') ? 'back' : 'confirm';
  }
  for (const [cue, selector] of Object.entries(actions)) {
    if (button.matches(selector)) return cue;
  }
  return 'select';
}

// Press feedback is independent of the click that commits the action. Pair
// the events by control, since a long hold can outlast the entire sound.
function bindPressSounds() {
  let pressed;
  const clear = () => { pressed = null; };
  function handle(event) {
    if (!event.isTrusted || event.defaultPrevented || !event.target?.closest) return;
    const target = event.target;
    if (document.documentElement.classList.contains('three-houses') &&
        !target.closest('.game-switch, .sound-controls')) return;
    sound.unlock();
    const button = target.closest('button, summary, .game-switch a');
    if (event.type === 'click') {
      const handled = pressed === button;
      clear();
      if (handled || event.button !== 0) return;
    } else if (event.type === 'pointerdown') {
      clear();
      // A finger can start scrolling on a button. Wait for its confirmed tap.
      if (event.button !== 0 || !event.isPrimary || event.pointerType === 'touch') return;
    } else {
      if (event.isComposing || !['Enter', ' '].includes(event.key)) return;
      if (event.key === ' ' && button?.matches('a')) return;
    }
    if (!button) return;
    const cue = buttonCue(button, event);
    if (!cue) return;
    if (event.type !== 'click') pressed = button;
    if (!event.repeat) playCue(cue);
  }
  for (const type of ['pointerdown', 'keydown', 'click']) document.addEventListener(type, handle, true);
  document.addEventListener('pointercancel', clear, true);
  window.addEventListener('blur', clear);
}

function animateClick(event) {
  const button = event.target.closest('button');
  if (!button || event.defaultPrevented || button.matches(':disabled, [aria-current]')) return;
  const tab = tabs.find(([selector]) => button.matches(selector));
  if (tab && !button.matches('.active, [aria-selected="true"]')) {
    const scope = button.closest('[data-rg-character], #class-drawer') || document;
    requestAnimationFrame(() => reveal(scope.querySelector(tab[1])));
  }
  if (button.matches('[data-disclosure], [data-workspace-menu]')) {
    const id = button.getAttribute('aria-controls');
    if (id && button.getAttribute('aria-expanded') !== 'true') {
      requestAnimationFrame(() => reveal(document.getElementById(id), 0, -5));
    }
  }
}

// Registered with the Weave workspace so Three Houses keeps its own controls.
export function bindWeaveFeedback(events) {
  // Native selects and radio groups can fire change while browsing by key.
  let browsingOptions = false;
  const endBrowse = () => { browsingOptions = false; };
  events.on(document, 'pointerdown', endBrowse, true);
  events.on(document, 'keyup', endBrowse, true);
  events.on(document, 'click', animateClick, true);
  events.on(document, 'change', event => {
    if (!browsingOptions && event.target.matches('select, input[type="checkbox"], input[type="radio"]')) playCue('select');
  }, true);
  events.on(document, 'invalid', () => playCue('error'), true);
  events.on(document, 'submit', event => {
    const form = event.target;
    // Seed forms perform an additional range check and cue their own result.
    if (form.matches('#plan-seed, #known-seed')) return;
    if (form.closest('dialog[open]') && form.querySelector('.form-error:not(:empty)')) return playCue('error');
    if (form.closest('dialog[open]') && form.querySelector(':invalid')) return;
    playCue(event.submitter?.value === 'cancel' ? 'back' : 'confirm');
  });
  events.on(document, 'cancel', event => {
    if (event.target.matches('dialog')) playCue('back');
  }, true);

  events.on(document, 'keydown', event => {
    browsingOptions = event.key.startsWith('Arrow') || ['Tab', 'Home', 'End', 'PageUp', 'PageDown'].includes(event.key);
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    if (event.key === 'Escape' && document.querySelector('#class-drawer, .row-context-menu, #sidebar.menu-open')) playCue('back');
    if (event.key === 'ArrowDown' && event.target.matches('#class-search, #mount-search, [data-class-tier], [data-mount-bond]')) {
      const first = document.querySelector('#class-drawer .class-results button:enabled');
      if (first) { event.preventDefault(); first.focus(); }
      return;
    }
    if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    const group = event.target.closest('#sidebar .nav, .class-results');
    if (!group || !event.target.matches(arrowTargets)) return;
    const items = [...group.querySelectorAll(arrowTargets)].filter(item => !item.disabled && item.getClientRects().length);
    const delta = event.key === 'ArrowDown' ? 1 : -1;
    const index = items.indexOf(event.target) + delta;
    const next = index < 0 ? group.closest('#class-drawer')?.querySelector('input') : items[index];
    event.preventDefault();
    next?.focus();
  }, true);
}
