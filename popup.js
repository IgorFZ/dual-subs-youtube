'use strict';

const STORAGE_KEY = 'yt_dual_subs_prefs_v2';
const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;
const ALLOWED_WEIGHTS = new Set(['400', '500', '700']);

function t(key, fallback) {
  try {
    const val = chrome?.i18n?.getMessage?.(key);
    return val || fallback;
  } catch (_) {
    return fallback;
  }
}

function defaultSecondaryChoice() {
  const lang = (navigator.language || 'en').split('-')[0].toLowerCase();
  if (lang === 'en') return 'tlang:es';
  return `tlang:${lang}`;
}

const DEFAULT_PREFS = {
  enabled: true,
  primaryChoice: 'lang:en',
  secondaryChoice: defaultSecondaryChoice(),
  fontFamily: 'roboto',
  fontWeight: '500',
  primarySize: 30,
  secondarySize: 30,
  primaryColor: '#ffffff',
  secondaryColor: '#ffe69a',
  bgOpacity: 75,
  textOutline: false,
  allowExternalFallback: true,
  lineGap: 6,
  bottomOffset: 100
};

let prefs = { ...DEFAULT_PREFS };
let undoPrefs = null;
let undoTimer = null;

const enabledToggle = document.getElementById('enabled-toggle');
const enableSwitchLabel = document.getElementById('enable-switch-label');
const controlsWrap = document.querySelector('.controls');
const pairSummary = document.getElementById('pair-summary');
const size1 = document.getElementById('size1');
const size1Val = document.getElementById('size1-val');
const size2 = document.getElementById('size2');
const size2Val = document.getElementById('size2-val');
const bottom = document.getElementById('bottom');
const bottomVal = document.getElementById('bottom-val');
const statusMsg = document.getElementById('status-msg');
const resetBtn = document.getElementById('reset-btn');
const manifestVersion = (() => {
  try {
    return chrome?.runtime?.getManifest?.().version || '1.5.0';
  } catch (_) {
    return '1.5.0';
  }
})();

function clamp(num, min, max, fallback) {
  const n = Number(num);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

function mergePrefs(stored) {
  const s = stored && typeof stored === 'object' ? stored : {};
  const merged = { ...DEFAULT_PREFS, ...s };
  if (typeof s.fontSize === 'number' && s.primarySize === undefined) {
    merged.primarySize = s.fontSize;
    merged.secondarySize = s.fontSize;
  }
  merged.primarySize = clamp(merged.primarySize, 12, 60, DEFAULT_PREFS.primarySize);
  merged.secondarySize = clamp(merged.secondarySize, 12, 60, DEFAULT_PREFS.secondarySize);
  merged.bgOpacity = clamp(merged.bgOpacity, 0, 95, DEFAULT_PREFS.bgOpacity);
  merged.lineGap = clamp(merged.lineGap, 0, 16, DEFAULT_PREFS.lineGap);
  merged.bottomOffset = clamp(merged.bottomOffset, 20, 260, DEFAULT_PREFS.bottomOffset);
  merged.primaryColor = HEX_COLOR_RE.test(merged.primaryColor) ? merged.primaryColor : DEFAULT_PREFS.primaryColor;
  merged.secondaryColor = HEX_COLOR_RE.test(merged.secondaryColor) ? merged.secondaryColor : DEFAULT_PREFS.secondaryColor;
  merged.fontWeight = ALLOWED_WEIGHTS.has(String(merged.fontWeight)) ? String(merged.fontWeight) : DEFAULT_PREFS.fontWeight;
  merged.enabled = Boolean(merged.enabled);
  merged.textOutline = Boolean(merged.textOutline);
  merged.allowExternalFallback = s.allowExternalFallback !== false;
  return merged;
}

function applyLocale() {
  document.documentElement.lang = t('extName') && (navigator.language || 'en');
  enableSwitchLabel.title = t('enableTitle', 'Toggle on or off (Alt+D)');
  enabledToggle.setAttribute('aria-label', t('enableLabel', 'Enable dual subtitles'));
  document.getElementById('howto-section').setAttribute('aria-label', t('popupHowToLabel', 'How to use'));
  document.getElementById('quick-section').setAttribute('aria-label', t('popupQuickLabel', 'Quick adjustments'));
  document.getElementById('size1-label').textContent = t('popupFont1', 'Font 1');
  document.getElementById('size2-label').textContent = t('popupFont2', 'Font 2');
  document.getElementById('bottom-label').textContent = t('heightLabel', 'Height');
  resetBtn.textContent = undoPrefs ? t('undoBtn', 'Undo') : t('resetBtn', 'Reset style');
  statusMsg.textContent = t('popupSavedLocal', 'Prefs saved locally');

  // Render localized hint safely without innerHTML using explicit elements
  const hint = document.getElementById('popup-hint');
  hint.replaceChildren();
  const isPt = /^pt/i.test(chrome?.i18n?.getUILanguage?.() || navigator.language || 'en');
  if (isPt) {
    hint.append('Clique em ');
    const st = document.createElement('strong'); st.textContent = 'CC²'; hint.append(st);
    hint.append(' no player do YouTube para escolher idiomas e estilo. Pressione ');
    const k1 = document.createElement('kbd'); k1.textContent = 'Alt'; hint.append(k1);
    hint.append(' + ');
    const k2 = document.createElement('kbd'); k2.textContent = 'D'; hint.append(k2);
    hint.append(' para ligar ou desligar.');
  } else {
    hint.append('Click ');
    const st = document.createElement('strong'); st.textContent = 'CC²'; hint.append(st);
    hint.append(' in the YouTube player to pick languages and style. Press ');
    const k1 = document.createElement('kbd'); k1.textContent = 'Alt'; hint.append(k1);
    hint.append(' + ');
    const k2 = document.createElement('kbd'); k2.textContent = 'D'; hint.append(k2);
    hint.append(' to toggle fast.');
  }
}

function shortChoice(choice) {
  if (!choice || choice === 'none') return '—';
  const raw = String(choice).replace(/^(tlang:|lang:|vss:a\.|vss:\.|vss:)/, '');
  return raw.split('-')[0].toUpperCase();
}

function render() {
  enabledToggle.checked = Boolean(prefs.enabled);
  controlsWrap.classList.toggle('is-disabled', !prefs.enabled);
  pairSummary.textContent = `${shortChoice(prefs.primaryChoice)} + ${shortChoice(prefs.secondaryChoice)} • v${manifestVersion}`;
  size1.value = String(prefs.primarySize);
  size1Val.textContent = `${prefs.primarySize}px`;
  size2.value = String(prefs.secondarySize);
  size2Val.textContent = `${prefs.secondarySize}px`;
  bottom.value = String(prefs.bottomOffset);
  bottomVal.textContent = `${prefs.bottomOffset}px`;
}

function save() {
  try {
    chrome.storage.local.set({ [STORAGE_KEY]: prefs }, () => {
      void chrome.runtime.lastError;
    });
  } catch (_) {}
}

applyLocale();

chrome.storage.local.get([STORAGE_KEY], (res) => {
  if (chrome.runtime.lastError) {
    render();
    return;
  }
  if (res && res[STORAGE_KEY]) {
    prefs = mergePrefs(res[STORAGE_KEY]);
  }
  render();
});

if (chrome?.storage?.onChanged) {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes[STORAGE_KEY]) return;
    prefs = mergePrefs(changes[STORAGE_KEY].newValue);
    render();
  });
}

document.addEventListener('keydown', (e) => {
  if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  if (e.code !== 'KeyD') return;
  e.preventDefault();
  prefs.enabled = !prefs.enabled;
  render();
  save();
  statusMsg.textContent = prefs.enabled ? t('popupOn', 'On') : t('popupOff', 'Paused');
});

enabledToggle.addEventListener('change', () => {
  prefs.enabled = enabledToggle.checked;
  render();
  save();
  statusMsg.textContent = prefs.enabled ? t('popupOn', 'On') : t('popupOff', 'Paused');
});

size1.addEventListener('input', () => {
  prefs.primarySize = Number(size1.value);
  size1Val.textContent = `${prefs.primarySize}px`;
  save();
});

size2.addEventListener('input', () => {
  prefs.secondarySize = Number(size2.value);
  size2Val.textContent = `${prefs.secondarySize}px`;
  save();
});

bottom.addEventListener('input', () => {
  prefs.bottomOffset = Number(bottom.value);
  bottomVal.textContent = `${prefs.bottomOffset}px`;
  save();
});

resetBtn.addEventListener('click', () => {
  if (undoPrefs) {
    prefs = { ...undoPrefs };
    undoPrefs = null;
    clearTimeout(undoTimer);
    resetBtn.textContent = t('resetBtn', 'Reset style');
    statusMsg.textContent = t('statusUndoDone', 'Previous style restored.');
    render();
    save();
    return;
  }

  undoPrefs = { ...prefs };
  prefs = {
    ...DEFAULT_PREFS,
    enabled: prefs.enabled,
    primaryChoice: prefs.primaryChoice,
    secondaryChoice: prefs.secondaryChoice,
    allowExternalFallback: prefs.allowExternalFallback
  };
  render();
  save();
  statusMsg.textContent = t('statusResetDone', 'Default style applied.');
  resetBtn.textContent = t('undoBtn', 'Undo');
  clearTimeout(undoTimer);
  undoTimer = setTimeout(() => {
    undoPrefs = null;
    resetBtn.textContent = t('resetBtn', 'Reset style');
    statusMsg.textContent = t('popupSavedLocal', 'Prefs saved locally');
  }, 6000);
});
