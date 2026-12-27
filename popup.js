'use strict';

const STORAGE_KEY = 'yt_dual_subs_prefs_v2';

const DEFAULT_PREFS = {
  enabled: true,
  primaryChoice: 'lang:en',
  secondaryChoice: 'tlang:pt',
  fontFamily: 'roboto',
  fontWeight: '500',
  primarySize: 30,
  secondarySize: 30,
  primaryColor: '#ffffff',
  secondaryColor: '#ffe69a',
  bgOpacity: 74,
  textOutline: false,
  lineGap: 6,
  bottomOffset: 100
};

let prefs = { ...DEFAULT_PREFS };
let undoPrefs = null;
let undoTimer = null;

const enabledToggle = document.getElementById('enabled-toggle');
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

function mergePrefs(stored) {
  const merged = { ...DEFAULT_PREFS, ...(stored || {}) };
  if (stored && typeof stored.fontSize === 'number' && stored.primarySize === undefined) {
    merged.primarySize = stored.fontSize;
    merged.secondarySize = stored.fontSize;
  }
  return merged;
}

function shortChoice(choice) {
  if (!choice || choice === 'none') return '—';
  const raw = choice.replace(/^(tlang:|lang:|vss:a\.|vss:\.|vss:)/, '');
  return raw.split('-')[0].toUpperCase();
}

function render() {
  enabledToggle.checked = Boolean(prefs.enabled);
  controlsWrap.classList.toggle('is-disabled', !prefs.enabled);
  pairSummary.textContent = `${shortChoice(prefs.primaryChoice)} + ${shortChoice(prefs.secondaryChoice)} • v1.4.1`;
  size1.value = String(prefs.primarySize);
  size1Val.textContent = `${prefs.primarySize}px`;
  size2.value = String(prefs.secondarySize);
  size2Val.textContent = `${prefs.secondarySize}px`;
  bottom.value = String(prefs.bottomOffset);
  bottomVal.textContent = `${prefs.bottomOffset}px`;
}

function save() {
  chrome.storage.local.set({ [STORAGE_KEY]: prefs });
}

chrome.storage.local.get([STORAGE_KEY], (res) => {
  if (res && res[STORAGE_KEY]) {
    prefs = mergePrefs(res[STORAGE_KEY]);
  }
  render();
});

enabledToggle.addEventListener('change', () => {
  prefs.enabled = enabledToggle.checked;
  render();
  save();
  statusMsg.textContent = prefs.enabled ? 'Ativado' : 'Pausado';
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
    resetBtn.textContent = 'Restaurar estilo';
    statusMsg.textContent = 'Estilo restaurado';
    render();
    save();
    return;
  }

  undoPrefs = { ...prefs };
  prefs = {
    ...DEFAULT_PREFS,
    enabled: prefs.enabled,
    primaryChoice: prefs.primaryChoice,
    secondaryChoice: prefs.secondaryChoice
  };
  render();
  save();
  statusMsg.textContent = 'Padrão aplicado';
  resetBtn.textContent = 'Desfazer';
  clearTimeout(undoTimer);
  undoTimer = setTimeout(() => {
    undoPrefs = null;
    resetBtn.textContent = 'Restaurar estilo';
    statusMsg.textContent = 'Salvo localmente';
  }, 6000);
});
