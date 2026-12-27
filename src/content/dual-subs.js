(() => {
  'use strict';

  const REQ_TYPE = 'YT_DUAL_SUBS_REQUEST_TRACKS';
  const RES_TYPE = 'YT_DUAL_SUBS_TRACKS_DATA';
  const FETCH_REQ_TYPE = 'YT_DUAL_SUBS_FETCH_TEXT';
  const FETCH_RES_TYPE = 'YT_DUAL_SUBS_FETCH_TEXT_RESULT';
  const TOKEN_EVENT_TYPE = 'YT_DUAL_SUBS_TOKEN_CAPTURED';
  const TRIGGER_REQ_TYPE = 'YT_DUAL_SUBS_TRIGGER_NATIVE';
  const STORAGE_KEY = 'yt_dual_subs_prefs_v2';

  const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;
  const ALLOWED_WEIGHTS = new Set(['400', '500', '700']);
  const FALLBACK_COOLDOWN_MS = 60 * 1000;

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

  const FONT_FAMILIES = {
    roboto: '"YouTube Noto", Roboto, Arial, Helvetica, sans-serif',
    sans: '"Segoe UI", system-ui, -apple-system, sans-serif',
    arial: 'Arial, Helvetica, sans-serif',
    verdana: 'Verdana, Geneva, sans-serif',
    serif: 'Georgia, "Times New Roman", serif',
    mono: '"Fira Code", Consolas, "Courier New", monospace'
  };

  const PRIMARY_SWATCHES = [
    { color: '#ffffff', nameKey: 'swatchWhite', fallback: 'White' },
    { color: '#ffe69a', nameKey: 'swatchAmber', fallback: 'Soft amber' },
    { color: '#80e5ff', nameKey: 'swatchCyan', fallback: 'Light cyan' },
    { color: '#a7f3d0', nameKey: 'swatchMint', fallback: 'Mint green' }
  ];

  const SECONDARY_SWATCHES = [
    { color: '#ffe69a', nameKey: 'swatchAmber', fallback: 'Soft amber' },
    { color: '#ffffff', nameKey: 'swatchWhite', fallback: 'White' },
    { color: '#80e5ff', nameKey: 'swatchCyan', fallback: 'Light cyan' },
    { color: '#fbcfe8', nameKey: 'swatchPink', fallback: 'Soft pink' }
  ];

  const FALLBACK_TRANSLATION_LANGS = [
    { languageCode: 'pt', name: 'Português' },
    { languageCode: 'en', name: 'English' },
    { languageCode: 'es', name: 'Español' },
    { languageCode: 'fr', name: 'Français' },
    { languageCode: 'de', name: 'Deutsch' },
    { languageCode: 'it', name: 'Italiano' },
    { languageCode: 'sq', name: 'Shqip' },
    { languageCode: 'ja', name: '日本語' },
    { languageCode: 'ko', name: '한국어' },
    { languageCode: 'zh-Hans', name: '中文（简体）' },
    { languageCode: 'ru', name: 'Русский' }
  ];

  const ICON_CC2_SVG = `
    <svg viewBox="0 0 34 24" width="34" height="24" fill="none" aria-hidden="true">
      <rect x="1" y="3.5" width="24" height="17" rx="3" stroke="currentColor" stroke-width="2"/>
      <text x="13" y="15.8" text-anchor="middle" fill="currentColor" font-family="Roboto, Arial, sans-serif" font-size="10.2" font-weight="800">CC</text>
      <circle cx="27" cy="6.5" r="6" fill="#cc0022"/>
      <text x="27" y="9.8" text-anchor="middle" fill="#ffffff" font-family="Roboto, Arial, sans-serif" font-size="9" font-weight="800">2</text>
    </svg>
  `;

  const ICON_SWAP_SVG = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M7 4v16"/><path d="m3 8 4-4 4 4"/><path d="M17 20V4"/><path d="m13 16 4 4 4-4"/>
    </svg>
  `;

  const ICON_RESET_SVG = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>
    </svg>
  `;

  const HTML_ENTITIES = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' '
  };

  function isValidTimedtextUrl(rawUrl) {
    try {
      const u = new URL(rawUrl, window.location.origin);
      return (
        u.protocol === 'https:' &&
        u.origin === window.location.origin &&
        u.hostname === 'www.youtube.com' &&
        u.pathname === '/api/timedtext'
      );
    } catch (_) {
      return false;
    }
  }

  function decodeHtmlEntities(str) {
    return String(str || '').replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (match, entity) => {
      if (entity[0] === '#') {
        const isHex = entity[1] === 'x' || entity[1] === 'X';
        const code = parseInt(entity.slice(isHex ? 2 : 1), isHex ? 16 : 10);
        return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
      }
      const lower = entity.toLowerCase();
      return Object.prototype.hasOwnProperty.call(HTML_ENTITIES, lower) ? HTML_ENTITIES[lower] : match;
    });
  }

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
    merged.fontFamily = FONT_FAMILIES[merged.fontFamily] ? merged.fontFamily : DEFAULT_PREFS.fontFamily;
    merged.enabled = Boolean(merged.enabled);
    merged.textOutline = Boolean(merged.textOutline);
    merged.allowExternalFallback = s.allowExternalFallback !== false;
    return merged;
  }

  function isRuntimeAlive() {
    try {
      return Boolean(chrome?.runtime?.id);
    } catch (_) {
      return false;
    }
  }

  let prefs = { ...DEFAULT_PREFS };
  let undoStyleSnapshot = null;
  let undoTimer = null;

  let currentVideoId = null;
  let currentData = { videoId: null, tracks: [], translationLanguages: [], hasPot: false };
  let cueCache = new Map();
  let translationCache = new Map();

  function makeEmptySlot() {
    return { cues: [], fallback: null };
  }

  const slots = {
    primary: makeEmptySlot(),
    secondary: makeEmptySlot()
  };

  let activeVideoEl = null;
  let rafId = null;
  let lastPrimaryText = '';
  let lastSecondaryText = '';
  let loadSeq = 0;
  let navSeq = 0;
  let lastTokenRetryAt = 0;
  let tlangRateLimitedUntil = 0;
  let fallbackRateLimitedUntil = 0;
  let activeTab = 'subs';
  let statusActionFn = null;

  // DOM refs
  let overlayEl = null;
  let primaryLineEl = null;
  let secondaryLineEl = null;
  let controlBtnEl = null;
  let panelEl = null;
  let statusDotEl = null;
  let statusTextEl = null;
  let statusActionBtnEl = null;

  let enabledInputEl = null;
  let primarySelectEl = null;
  let secondarySelectEl = null;
  let primaryTagDotEl = null;
  let secondaryTagDotEl = null;
  let subsTipEl = null;
  let styleTipEl = null;
  let extFallbackEl = null;

  let size1LabelNameEl = null;
  let size2LabelNameEl = null;
  let color1LabelNameEl = null;
  let color2LabelNameEl = null;
  let prevLine1El = null;
  let prevLine2El = null;

  let fontFamilyEl = null;
  let fontWeightEl = null;
  let primarySizeEl = null;
  let primarySizeValEl = null;
  let secondarySizeEl = null;
  let secondarySizeValEl = null;
  let primaryColorEl = null;
  let secondaryColorEl = null;
  let bgOpacityEl = null;
  let bgOpacityValEl = null;
  let textOutlineEl = null;
  let lineGapEl = null;
  let lineGapValEl = null;
  let bottomEl = null;
  let bottomValEl = null;

  function loadPrefs() {
    return new Promise((resolve) => {
      if (!isRuntimeAlive() || !chrome?.storage?.local) {
        resolve();
        return;
      }
      try {
        chrome.storage.local.get([STORAGE_KEY], (res) => {
          if (chrome.runtime?.lastError) {
            resolve();
            return;
          }
          if (res && res[STORAGE_KEY]) {
            prefs = mergePrefs(res[STORAGE_KEY]);
          }
          resolve();
        });
      } catch (_) {
        resolve();
      }
    });
  }

  function savePrefs() {
    if (!isRuntimeAlive() || !chrome?.storage?.local) return;
    try {
      chrome.storage.local.set({ [STORAGE_KEY]: prefs }, () => {
        void chrome.runtime?.lastError;
      });
    } catch (_) {}
  }

  function shortChoiceCode(choice) {
    if (!choice || choice === 'none') return '—';
    const raw = String(choice).replace(/^(tlang:|lang:|vss:a\.|vss:\.|vss:)/, '');
    return raw.split('-')[0].toUpperCase();
  }

  function getVideoIdFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const v = params.get('v');
    if (v) return v;
    const match = window.location.pathname.match(/\/embed\/([^/?]+)/);
    return match ? match[1] : null;
  }

  function postSameOrigin(msg) {
    window.postMessage(msg, window.location.origin);
  }

  function requestTracksFromPage() {
    return new Promise((resolve) => {
      const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      let settled = false;

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        window.removeEventListener('message', onMessage);
        resolve(null);
      }, 2000);

      function onMessage(event) {
        if (
          event.source !== window ||
          event.origin !== window.location.origin ||
          !event.data ||
          event.data.type !== RES_TYPE ||
          event.data.requestId !== requestId
        ) {
          return;
        }
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        window.removeEventListener('message', onMessage);
        const payload = event.data.payload;
        if (payload && Array.isArray(payload.tracks)) {
          payload.tracks = payload.tracks.filter(
            (tr) => tr && typeof tr.baseUrl === 'string' && isValidTimedtextUrl(tr.baseUrl)
          );
        }
        resolve(payload || null);
      }

      window.addEventListener('message', onMessage);
      postSameOrigin({ type: REQ_TYPE, requestId });
    });
  }

  async function fetchTracksWithRetry(expectedVideoId, retries = 8) {
    for (let i = 0; i < retries; i++) {
      const data = await requestTracksFromPage();
      if (data && data.ready && (!expectedVideoId || data.videoId === expectedVideoId)) {
        return data;
      }
      await new Promise((r) => setTimeout(r, 350));
    }
    return {
      videoId: expectedVideoId,
      ready: false,
      tracks: [],
      translationLanguages: [],
      hasPot: false
    };
  }

  function findBestTrackByLang(tracks, langCode) {
    if (!tracks.length || !langCode) return null;
    const target = langCode.toLowerCase();

    const exactManual = tracks.find(
      (tr) => tr.languageCode.toLowerCase() === target && tr.kind !== 'asr'
    );
    if (exactManual) return exactManual;

    const exactAny = tracks.find((tr) => tr.languageCode.toLowerCase() === target);
    if (exactAny) return exactAny;

    const base = target.split('-')[0];
    const prefixManual = tracks.find(
      (tr) => tr.languageCode.toLowerCase().startsWith(base) && tr.kind !== 'asr'
    );
    if (prefixManual) return prefixManual;

    return tracks.find((tr) => tr.languageCode.toLowerCase().startsWith(base)) || null;
  }

  function pickSourceTrackForTranslation(tracks, preferredTrack) {
    if (preferredTrack && preferredTrack.isTranslatable && preferredTrack.baseUrl) {
      return preferredTrack;
    }
    return (
      tracks.find((tr) => tr.isTranslatable && tr.kind !== 'asr' && tr.baseUrl) ||
      tracks.find((tr) => tr.isTranslatable && tr.baseUrl) ||
      tracks.find((tr) => tr.kind !== 'asr' && tr.baseUrl) ||
      tracks[0] ||
      null
    );
  }

  function isTlangChoice(choice) {
    return typeof choice === 'string' && choice.startsWith('tlang:');
  }

  function resolveChoiceToUrl(choice, tracks, sourceHintTrack = null) {
    if (!choice || choice === 'none' || !tracks.length) return null;

    if (choice.startsWith('vss:')) {
      const vssId = choice.slice(4);
      const exactTrack = tracks.find((tr) => tr.vssId === vssId);
      if (exactTrack && isValidTimedtextUrl(exactTrack.baseUrl)) {
        return {
          url: exactTrack.baseUrl,
          track: exactTrack,
          cacheKey: `${currentVideoId}|vss:${vssId}`,
          isAutoTranslate: false
        };
      }
      const langMatch = vssId.replace(/^a\./, '').replace(/^\./, '');
      const fallbackTrack = findBestTrackByLang(tracks, langMatch);
      if (fallbackTrack && isValidTimedtextUrl(fallbackTrack.baseUrl)) {
        return {
          url: fallbackTrack.baseUrl,
          track: fallbackTrack,
          cacheKey: `${currentVideoId}|track:${fallbackTrack.vssId || fallbackTrack.languageCode}`,
          isAutoTranslate: false
        };
      }
      return null;
    }

    if (choice.startsWith('lang:')) {
      const langCode = choice.slice(5);
      const track = findBestTrackByLang(tracks, langCode);
      if (track && isValidTimedtextUrl(track.baseUrl)) {
        return {
          url: track.baseUrl,
          track,
          cacheKey: `${currentVideoId}|track:${track.vssId || track.languageCode}`,
          isAutoTranslate: false
        };
      }
      return null;
    }

    if (choice.startsWith('tlang:')) {
      const langCode = choice.slice(6);
      const lower = langCode.toLowerCase();

      const nativeExact =
        tracks.find((tr) => tr.languageCode.toLowerCase() === lower && tr.kind !== 'asr' && isValidTimedtextUrl(tr.baseUrl)) ||
        tracks.find((tr) => tr.languageCode.toLowerCase() === lower && isValidTimedtextUrl(tr.baseUrl));
      if (nativeExact) {
        return {
          url: nativeExact.baseUrl,
          track: nativeExact,
          cacheKey: `${currentVideoId}|track:${nativeExact.vssId || nativeExact.languageCode}`,
          isAutoTranslate: false
        };
      }

      const source = pickSourceTrackForTranslation(tracks, sourceHintTrack);
      if (!source || !isValidTimedtextUrl(source.baseUrl)) return null;

      if (source.languageCode.toLowerCase() === lower) {
        return {
          url: source.baseUrl,
          track: source,
          cacheKey: `${currentVideoId}|track:${source.vssId || source.languageCode}`,
          isAutoTranslate: false
        };
      }

      const u = new URL(source.baseUrl, window.location.origin);
      u.searchParams.set('tlang', langCode);
      return {
        url: u.toString(),
        track: source,
        cacheKey: `${currentVideoId}|${source.vssId || source.languageCode}->tlang:${langCode}`,
        isAutoTranslate: true,
        targetLang: langCode
      };
    }

    return null;
  }

  function normalizeCueOverlaps(cues) {
    cues.sort((a, b) => a.start - b.start);
    for (let i = 0; i < cues.length - 1; i++) {
      if (cues[i].end > cues[i + 1].start) {
        cues[i].end = Math.max(cues[i].start + 0.05, cues[i + 1].start);
      }
    }
    return cues;
  }

  function parseJson3Cues(data) {
    if (!data || !Array.isArray(data.events)) return [];
    const cues = [];
    for (const ev of data.events) {
      if (!Array.isArray(ev.segs)) continue;
      const text = ev.segs
        .map((s) => (typeof s?.utf8 === 'string' ? s.utf8 : ''))
        .join('')
        .replace(/\u200b/g, '')
        .replace(/\s*\n\s*/g, '\n')
        .trim();
      if (!text) continue;
      const startMs = Number(ev.tStartMs);
      const durMs = Number(ev.dDurationMs);
      if (!Number.isFinite(startMs)) continue;
      const start = Math.max(0, startMs / 1000);
      const dur = Number.isFinite(durMs) && durMs > 0 ? durMs / 1000 : 2.5;
      cues.push({ start, end: start + Math.max(dur, 0.25), text });
    }
    return normalizeCueOverlaps(cues);
  }

  function parseXmlCues(xmlText) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, 'text/xml');
    if (doc.querySelector('parsererror')) return [];
    const cues = [];

    const pNodes = doc.querySelectorAll('p[t]');
    if (pNodes.length) {
      pNodes.forEach((node) => {
        const text = decodeHtmlEntities(node.textContent || '')
          .replace(/\u200b/g, '')
          .trim();
        if (!text) return;
        const tVal = Number(node.getAttribute('t'));
        const dVal = Number(node.getAttribute('d'));
        if (!Number.isFinite(tVal)) return;
        const start = Math.max(0, tVal / 1000);
        const dur = Number.isFinite(dVal) && dVal > 0 ? dVal / 1000 : 2.5;
        cues.push({ start, end: start + Math.max(dur, 0.25), text });
      });
      return normalizeCueOverlaps(cues);
    }

    const textNodes = doc.querySelectorAll('text[start]');
    textNodes.forEach((node) => {
      const text = decodeHtmlEntities(node.textContent || '')
        .replace(/\u200b/g, '')
        .trim();
      if (!text) return;
      const sVal = Number(node.getAttribute('start'));
      const dVal = Number(node.getAttribute('dur'));
      if (!Number.isFinite(sVal)) return;
      const start = Math.max(0, sVal);
      const dur = Number.isFinite(dVal) && dVal > 0 ? dVal : 2.5;
      cues.push({ start, end: start + Math.max(dur, 0.25), text });
    });

    return normalizeCueOverlaps(cues);
  }

  function triggerNativeCaptionsFromPage(videoId, track) {
    return new Promise((resolve) => {
      const requestId = `trig_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      let settled = false;

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        window.removeEventListener('message', onMessage);
        resolve({ ok: false, hasPot: false });
      }, 4000);

      function onMessage(event) {
        if (
          event.source !== window ||
          event.origin !== window.location.origin ||
          !event.data ||
          event.data.type !== TRIGGER_REQ_TYPE + '_RESULT' ||
          event.data.requestId !== requestId
        ) {
          return;
        }
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        window.removeEventListener('message', onMessage);
        resolve(event.data);
      }

      window.addEventListener('message', onMessage);
      postSameOrigin({ type: TRIGGER_REQ_TYPE, requestId, videoId, track });
    });
  }

  function fetchTextFromPage(url, fmt = 'json3') {
    if (!isValidTimedtextUrl(url)) {
      return Promise.resolve({ ok: false, status: 400, text: '', error: 'invalid url' });
    }
    return new Promise((resolve) => {
      const requestId = `fetch_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      let settled = false;

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        window.removeEventListener('message', onMessage);
        resolve({ ok: false, status: 0, text: '', error: 'timeout' });
      }, 6000);

      function onMessage(event) {
        if (
          event.source !== window ||
          event.origin !== window.location.origin ||
          !event.data ||
          event.data.type !== FETCH_RES_TYPE ||
          event.data.requestId !== requestId
        ) {
          return;
        }
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        window.removeEventListener('message', onMessage);
        resolve(event.data);
      }

      window.addEventListener('message', onMessage);
      postSameOrigin({ type: FETCH_REQ_TYPE, requestId, url, fmt });
    });
  }

  async function fetchCues(resolved) {
    if (!resolved || !isValidTimedtextUrl(resolved.url)) return { cues: [], error: '' };
    if (cueCache.has(resolved.cacheKey)) {
      return { cues: cueCache.get(resolved.cacheKey), error: '' };
    }

    try {
      const res = await fetchTextFromPage(resolved.url, 'json3');

      if (res.ok && res.text && res.text.trim()) {
        const raw = res.text.trim();
        const cues = raw.startsWith('{')
          ? parseJson3Cues(JSON.parse(raw))
          : parseXmlCues(raw);
        if (cues.length) {
          cueCache.set(resolved.cacheKey, cues);
          return { cues, error: '' };
        }
      }

      if (res.status === 429) {
        return { cues: [], error: 'rate_limit', status: 429, hasPot: Boolean(res.hasPot) };
      }

      const resXml = await fetchTextFromPage(resolved.url, '');
      if (resXml.ok && resXml.text && resXml.text.trim()) {
        const rawXml = resXml.text.trim();
        const cues = rawXml.startsWith('{')
          ? parseJson3Cues(JSON.parse(rawXml))
          : parseXmlCues(rawXml);
        if (cues.length) {
          cueCache.set(resolved.cacheKey, cues);
          return { cues, error: '' };
        }
      }

      return {
        cues: [],
        error: resXml.error || res.error || 'empty',
        status: resXml.status || res.status || 0,
        hasPot: Boolean(resXml.hasPot || res.hasPot)
      };
    } catch (_) {
      return { cues: [], error: 'parse_error' };
    }
  }

  function findCueIndexAtTime(cues, time) {
    if (!cues.length) return -1;
    let lo = 0;
    let hi = cues.length - 1;
    let idx = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (cues[mid].start <= time) {
        idx = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    if (idx >= 0 && time <= cues[idx].end) {
      return idx;
    }
    return -1;
  }

  function getTranslationCache(sourceKey, targetLang) {
    const key = `${currentVideoId}|${sourceKey}|${targetLang.toLowerCase()}`;
    if (!translationCache.has(key)) {
      translationCache.set(key, new Map());
    }
    return translationCache.get(key);
  }

  function requestFallbackTranslateBatch(texts, sourceLang, targetLang) {
    return new Promise((resolve) => {
      if (!isRuntimeAlive() || !chrome?.runtime?.sendMessage) {
        resolve({ ok: false, error: 'runtime_unavailable' });
        return;
      }
      try {
        chrome.runtime.sendMessage(
          { type: 'TRANSLATE_BATCH', texts, sourceLang, targetLang },
          (res) => {
            if (chrome.runtime?.lastError) {
              resolve({ ok: false, error: 'reload_required' });
              return;
            }
            resolve(res || { ok: false, error: 'empty_response' });
          }
        );
      } catch (_) {
        resolve({ ok: false, error: 'reload_required' });
      }
    });
  }

  function ensureSlotWindowTranslated(slotName, centerIdx) {
    if (!prefs.allowExternalFallback) return;
    if (Date.now() < fallbackRateLimitedUntil) return;

    const slot = slots[slotName];
    const fb = slot?.fallback;
    if (!fb || !fb.sourceCues.length) return;

    const start = Math.max(0, centerIdx);
    const end = Math.min(fb.sourceCues.length, start + 16);

    const indices = [];
    for (let i = start; i < end; i++) {
      if (!fb.cache.has(i) && !fb.inFlight.has(i)) {
        indices.push(i);
      }
    }
    if (!indices.length) return;

    indices.forEach((i) => fb.inFlight.add(i));
    const texts = indices.map((i) => fb.sourceCues[i].text);
    const seqAtStart = fb.seq;

    requestFallbackTranslateBatch(texts, fb.sourceLang, fb.targetLang).then((res) => {
      if (seqAtStart !== loadSeq) return;
      indices.forEach((i) => fb.inFlight.delete(i));

      if (res && res.ok && Array.isArray(res.translations)) {
        for (let k = 0; k < indices.length; k++) {
          const val = res.translations[k];
          // Only cache valid non-empty strings so transient failures can be retried later
          if (typeof val === 'string' && val.trim().length > 0) {
            fb.cache.set(indices[k], val);
          }
        }
        lastPrimaryText = '__force__';
        lastSecondaryText = '__force__';
      } else {
        // Back off for 60s on failure/429/CAPTCHA so rAF never triggers a retry storm
        fallbackRateLimitedUntil = Date.now() + FALLBACK_COOLDOWN_MS;
        const msg = res?.error === 'rate_limit'
          ? t('statusRateLimited', 'Translation paused briefly (rate limit).')
          : t('statusTranslateFailed', 'Translation unavailable right now.');
        setStatus(msg, 'warn', t('retryBtn', 'Retry'), () => {
          fallbackRateLimitedUntil = 0;
          reloadActiveCues(true);
        });
      }
    });
  }

  function setStatus(text, tone = 'idle', actionLabel = '', onAction = null) {
    if (statusTextEl) statusTextEl.textContent = text;
    if (statusDotEl) {
      statusDotEl.classList.remove('is-ok', 'is-loading', 'is-warn');
      if (tone === 'ok') statusDotEl.classList.add('is-ok');
      else if (tone === 'loading') statusDotEl.classList.add('is-loading');
      else if (tone === 'warn') statusDotEl.classList.add('is-warn');
    }
    if (statusActionBtnEl) {
      statusActionFn = typeof onAction === 'function' ? onAction : null;
      if (actionLabel && statusActionFn) {
        statusActionBtnEl.textContent = actionLabel;
        statusActionBtnEl.hidden = false;
      } else {
        statusActionBtnEl.hidden = true;
      }
    }
  }

  function slotHasContent(slot) {
    return Boolean(slot && (slot.cues.length > 0 || (slot.fallback && slot.fallback.sourceCues.length > 0)));
  }

  function updateContextualLabelsAndTips() {
    const code1 = shortChoiceCode(prefs.primaryChoice);
    const code2 = shortChoiceCode(prefs.secondaryChoice);
    const sizeWord = t('sizePrefix', 'Size');
    const colorWord = t('colorPrefix', 'Color');

    if (size1LabelNameEl) size1LabelNameEl.textContent = `${sizeWord} (${code1})`;
    if (size2LabelNameEl) size2LabelNameEl.textContent = `${sizeWord} (${code2})`;
    if (color1LabelNameEl) color1LabelNameEl.textContent = `${colorWord} (${code1})`;
    if (color2LabelNameEl) color2LabelNameEl.textContent = `${colorWord} (${code2})`;

    if (subsTipEl) {
      const sameChoice =
        prefs.primaryChoice !== 'none' &&
        prefs.primaryChoice === prefs.secondaryChoice;
      if (sameChoice) {
        subsTipEl.textContent = t('tipSameLang', 'Both lines are set to the same language.');
        subsTipEl.classList.add('is-visible');
      } else {
        subsTipEl.classList.remove('is-visible');
      }
    }

    if (styleTipEl) {
      if (Number(prefs.bgOpacity) === 0 && !prefs.textOutline) {
        styleTipEl.textContent = t('tipLowContrast', 'With no background or outline, bright scenes may be hard to read.');
        styleTipEl.classList.add('is-visible');
      } else {
        styleTipEl.classList.remove('is-visible');
      }
    }
  }

  function updateSwatchSelection() {
    if (!panelEl) return;
    panelEl.querySelectorAll('.yt-ds-swatch').forEach((sw) => {
      const current =
        sw.dataset.target === 'primary'
          ? (prefs.primaryColor || '').toLowerCase()
          : (prefs.secondaryColor || '').toLowerCase();
      sw.setAttribute('aria-pressed', String(current === sw.dataset.color.toLowerCase()));
    });
  }

  function applyVisualStyles() {
    const player = document.getElementById('movie_player');
    const font = FONT_FAMILIES[prefs.fontFamily] || FONT_FAMILIES.roboto;
    const alpha = Math.max(0, Math.min(95, Number(prefs.bgOpacity) || 0)) / 100;
    const shadow = prefs.textOutline
      ? '-1.5px -1.5px 0 #000, 1.5px -1.5px 0 #000, -1.5px 1.5px 0 #000, 1.5px 1.5px 0 #000, 0 2px 4px rgba(0,0,0,0.85)'
      : '0 1px 2px rgba(0, 0, 0, 0.85)';

    if (overlayEl) {
      overlayEl.style.setProperty('--yt-ds-font', font);
      overlayEl.style.setProperty('--yt-ds-weight', String(prefs.fontWeight || '500'));
      overlayEl.style.setProperty('--yt-ds-size-1', `${prefs.primarySize}px`);
      overlayEl.style.setProperty('--yt-ds-size-2', `${prefs.secondarySize}px`);
      overlayEl.style.setProperty('--yt-ds-color-1', prefs.primaryColor || '#ffffff');
      overlayEl.style.setProperty('--yt-ds-color-2', prefs.secondaryColor || '#ffe69a');
      overlayEl.style.setProperty('--yt-ds-bg-alpha', String(alpha));
      overlayEl.style.setProperty('--yt-ds-shadow', shadow);
      overlayEl.style.setProperty('--yt-ds-gap', `${prefs.lineGap}px`);
      overlayEl.style.setProperty('--yt-ds-bottom', `${prefs.bottomOffset}px`);
    }

    if (panelEl) {
      const pPrev = Math.round(11 + ((prefs.primarySize - 12) / 48) * 11);
      const sPrev = Math.round(11 + ((prefs.secondarySize - 12) / 48) * 11);
      panelEl.style.setProperty('--yt-ds-font', font);
      panelEl.style.setProperty('--yt-ds-weight', String(prefs.fontWeight || '500'));
      panelEl.style.setProperty('--yt-ds-color-1', prefs.primaryColor || '#ffffff');
      panelEl.style.setProperty('--yt-ds-color-2', prefs.secondaryColor || '#ffe69a');
      panelEl.style.setProperty('--yt-ds-bg-alpha', String(alpha));
      panelEl.style.setProperty('--yt-ds-shadow', shadow);
      panelEl.style.setProperty('--yt-ds-prev-size-1', `${pPrev}px`);
      panelEl.style.setProperty('--yt-ds-prev-size-2', `${sPrev}px`);
      panelEl.style.setProperty('--yt-ds-prev-gap', `${Math.max(2, Math.round(prefs.lineGap * 0.65))}px`);

      panelEl.querySelectorAll('.yt-ds-tab-pane').forEach((pane) => {
        pane.classList.toggle('is-disabled', !prefs.enabled);
      });
    }

    if (primaryTagDotEl) primaryTagDotEl.style.background = prefs.primaryColor || '#ffffff';
    if (secondaryTagDotEl) secondaryTagDotEl.style.background = prefs.secondaryColor || '#ffe69a';

    updateSwatchSelection();
    updateContextualLabelsAndTips();

    if (player) {
      const hasAnyActive =
        prefs.enabled && (slotHasContent(slots.primary) || slotHasContent(slots.secondary));
      player.classList.toggle('yt-dual-subs-active', hasAnyActive);
    }

    if (controlBtnEl) {
      controlBtnEl.classList.toggle('is-enabled', Boolean(prefs.enabled));
    }
  }

  function getSlotTextAtTime(slotName, time) {
    const slot = slots[slotName];
    if (!slot) return '';

    if (slot.fallback && slot.fallback.sourceCues.length) {
      const srcIdx = findCueIndexAtTime(slot.fallback.sourceCues, time);
      if (srcIdx >= 0) {
        ensureSlotWindowTranslated(slotName, srcIdx);
        return slot.fallback.cache.get(srcIdx) || '';
      }
      return '';
    }

    if (slot.cues.length) {
      const idx = findCueIndexAtTime(slot.cues, time);
      return idx >= 0 ? slot.cues[idx].text : '';
    }
    return '';
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function ensureLoop() {
    if (rafId === null && currentVideoId && prefs.enabled) {
      rafId = requestAnimationFrame(updateSubtitleFrame);
    }
  }

  function updateSubtitleFrame() {
    rafId = null;
    if (!currentVideoId || !prefs.enabled) {
      if (lastPrimaryText || lastSecondaryText) {
        lastPrimaryText = '';
        lastSecondaryText = '';
        if (primaryLineEl) primaryLineEl.textContent = '';
        if (secondaryLineEl) secondaryLineEl.textContent = '';
      }
      return;
    }

    if (!activeVideoEl || !activeVideoEl.isConnected) {
      activeVideoEl = document.querySelector('#movie_player video');
    }

    if (activeVideoEl && overlayEl && primaryLineEl && secondaryLineEl) {
      const time = activeVideoEl.currentTime;
      const pText = getSlotTextAtTime('primary', time);
      const sText = getSlotTextAtTime('secondary', time);

      if (pText !== lastPrimaryText) {
        lastPrimaryText = pText;
        primaryLineEl.textContent = pText;
        if (prevLine1El && pText) prevLine1El.textContent = pText;
      }
      if (sText !== lastSecondaryText) {
        lastSecondaryText = sText;
        secondaryLineEl.textContent = sText;
        if (prevLine2El && sText) prevLine2El.textContent = sText;
      }
    }

    rafId = requestAnimationFrame(updateSubtitleFrame);
  }

  function shouldSkipTlang(resolved) {
    return Boolean(resolved && resolved.isAutoTranslate && Date.now() < tlangRateLimitedUntil);
  }

  function updateActiveStatusLabel() {
    const activeCount = (slotHasContent(slots.primary) ? 1 : 0) + (slotHasContent(slots.secondary) ? 1 : 0);
    const usedFallback = Boolean(slots.primary.fallback || slots.secondary.fallback);
    if (activeCount === 2) {
      setStatus(
        usedFallback
          ? t('statusTwoFallback', '2 subtitles active (direct translation)')
          : t('statusTwoActive', '2 subtitles active'),
        'ok'
      );
    } else if (activeCount === 1) {
      setStatus(
        usedFallback
          ? t('statusOneFallback', '1 subtitle active (direct translation)')
          : t('statusOneActive', '1 subtitle active'),
        'ok'
      );
    } else {
      setStatus(t('ready', 'Ready'), 'idle');
    }
  }

  async function reloadActiveCues(allowTriggerNative = true) {
    const seq = ++loadSeq;
    slots.primary = makeEmptySlot();
    slots.secondary = makeEmptySlot();

    if (!prefs.enabled) {
      stopLoop();
      applyVisualStyles();
      setStatus(t('statusDisabled', 'Off — turn on above'), 'idle');
      return;
    }

    const tracks = currentData.tracks || [];
    if (!tracks.length) {
      stopLoop();
      applyVisualStyles();
      setStatus(t('statusNoTracks', 'No subtitles available on this video.'), 'warn');
      return;
    }

    const resolvedPrimary = resolveChoiceToUrl(prefs.primaryChoice, tracks);
    const resolvedSecondary = resolveChoiceToUrl(
      prefs.secondaryChoice,
      tracks,
      resolvedPrimary?.track || null
    );

    if (!resolvedPrimary && !resolvedSecondary) {
      stopLoop();
      applyVisualStyles();
      setStatus(t('statusPickOne', 'Select at least one subtitle.'), 'idle');
      return;
    }

    setStatus(t('statusLoading', 'Loading subtitles...'), 'loading');

    if (allowTriggerNative && !currentData.hasPot) {
      const hintTrack = resolvedPrimary?.track || resolvedSecondary?.track || tracks[0];
      const trig = await triggerNativeCaptionsFromPage(currentVideoId, hintTrack);
      if (seq !== loadSeq) return;
      if (trig.hasPot) currentData.hasPot = true;
    }

    let [pRes, sRes] = await Promise.all([
      shouldSkipTlang(resolvedPrimary)
        ? Promise.resolve({ cues: [], error: 'rate_limit', status: 429, hasPot: currentData.hasPot })
        : fetchCues(resolvedPrimary),
      shouldSkipTlang(resolvedSecondary)
        ? Promise.resolve({ cues: [], error: 'rate_limit', status: 429, hasPot: currentData.hasPot })
        : fetchCues(resolvedSecondary)
    ]);

    if (seq !== loadSeq) return;

    if (pRes.status === 429 || sRes.status === 429) {
      tlangRateLimitedUntil = Date.now() + 5 * 60 * 1000;
    }

    if (
      allowTriggerNative &&
      !pRes.cues.length &&
      !sRes.cues.length &&
      !pRes.hasPot &&
      !sRes.hasPot &&
      pRes.status !== 429 &&
      sRes.status !== 429
    ) {
      setStatus(t('statusSyncing', 'Syncing with the player...'), 'loading');
      const trig = await triggerNativeCaptionsFromPage(
        currentVideoId,
        resolvedPrimary?.track || resolvedSecondary?.track || tracks[0]
      );
      if (seq !== loadSeq) return;
      if (trig.hasPot) {
        currentData.hasPot = true;
        [pRes, sRes] = await Promise.all([
          shouldSkipTlang(resolvedPrimary) ? Promise.resolve(pRes) : fetchCues(resolvedPrimary),
          shouldSkipTlang(resolvedSecondary) ? Promise.resolve(sRes) : fetchCues(resolvedSecondary)
        ]);
        if (seq !== loadSeq) return;
      }
    }

    slots.primary.cues = pRes.cues;
    slots.secondary.cues = sRes.cues;

    const needPrimaryFb = Boolean(prefs.allowExternalFallback && isTlangChoice(prefs.primaryChoice) && !slots.primary.cues.length);
    const needSecondaryFb = Boolean(prefs.allowExternalFallback && isTlangChoice(prefs.secondaryChoice) && !slots.secondary.cues.length);

    if (needPrimaryFb || needSecondaryFb) {
      let baseCues = null;
      let baseTrack = null;

      if (slots.primary.cues.length && resolvedPrimary?.track) {
        baseCues = slots.primary.cues;
        baseTrack = resolvedPrimary.track;
      } else if (slots.secondary.cues.length && resolvedSecondary?.track) {
        baseCues = slots.secondary.cues;
        baseTrack = resolvedSecondary.track;
      } else {
        const baseCandidate = pickSourceTrackForTranslation(
          tracks,
          resolvedPrimary?.track || resolvedSecondary?.track || null
        );
        if (baseCandidate && isValidTimedtextUrl(baseCandidate.baseUrl)) {
          const baseResolved = {
            url: baseCandidate.baseUrl,
            track: baseCandidate,
            cacheKey: `${currentVideoId}|track:${baseCandidate.vssId || baseCandidate.languageCode}`,
            isAutoTranslate: false
          };
          const baseRes = await fetchCues(baseResolved);
          if (seq !== loadSeq) return;
          if (baseRes.cues.length) {
            baseCues = baseRes.cues;
            baseTrack = baseCandidate;
          }
        }
      }

      if (baseCues && baseCues.length) {
        const sourceKey = baseTrack?.vssId || baseTrack?.languageCode || 'base';
        const sourceLang = baseTrack?.languageCode || 'auto';

        if (needPrimaryFb) {
          const targetLang = prefs.primaryChoice.slice(6);
          slots.primary.fallback = {
            sourceCues: baseCues,
            sourceLang,
            targetLang,
            cache: getTranslationCache(sourceKey, targetLang),
            inFlight: new Set(),
            seq
          };
        }

        if (needSecondaryFb) {
          const targetLang = prefs.secondaryChoice.slice(6);
          slots.secondary.fallback = {
            sourceCues: baseCues,
            sourceLang,
            targetLang,
            cache: getTranslationCache(sourceKey, targetLang),
            inFlight: new Set(),
            seq
          };
        }
      }
    }

    lastPrimaryText = '__force__';
    lastSecondaryText = '__force__';
    applyVisualStyles();
    ensureLoop();

    const startTime = activeVideoEl ? activeVideoEl.currentTime : 0;
    if (slots.primary.fallback) {
      const idx = Math.max(0, findCueIndexAtTime(slots.primary.fallback.sourceCues, startTime));
      ensureSlotWindowTranslated('primary', idx);
    }
    if (slots.secondary.fallback) {
      const idx = Math.max(0, findCueIndexAtTime(slots.secondary.fallback.sourceCues, startTime));
      ensureSlotWindowTranslated('secondary', idx);
    }

    const activeCount = (slotHasContent(slots.primary) ? 1 : 0) + (slotHasContent(slots.secondary) ? 1 : 0);
    const otherFailed =
      (prefs.primaryChoice !== 'none' && !slotHasContent(slots.primary)) ||
      (prefs.secondaryChoice !== 'none' && !slotHasContent(slots.secondary));

    if (activeCount === 2 || (activeCount === 1 && !otherFailed)) {
      updateActiveStatusLabel();
    } else if (activeCount === 1 && otherFailed) {
      setStatus(
        t('statusOneFailed', '1 active — second track failed'),
        'warn',
        t('retryBtn', 'Retry'),
        () => reloadActiveCues(true)
      );
    } else {
      const rawErr = pRes.error || sRes.error || '';
      const msg = rawErr === 'rate_limit'
        ? t('statusRateLimited', 'Translation paused briefly (rate limit).')
        : rawErr.includes('token') || rawErr === 'empty'
          ? t('statusNeedCC', 'Turn YouTube CC on once and click Retry.')
          : t('statusLoadFailed', 'Could not load subtitles right now.');
      setStatus(msg, 'warn', t('retryBtn', 'Retry'), () => reloadActiveCues(true));
    }
  }

  function populateSelectOptions(selectEl, selectedValue) {
    if (!selectEl) return;
    selectEl.replaceChildren();

    const noneOpt = document.createElement('option');
    noneOpt.value = 'none';
    noneOpt.textContent = t('optDisabled', 'Off');
    selectEl.appendChild(noneOpt);

    const tracks = currentData.tracks || [];
    if (tracks.length) {
      const tracksGroup = document.createElement('optgroup');
      tracksGroup.label = t('groupVideoTracks', "This video's subtitles");
      tracks.forEach((tr) => {
        const opt = document.createElement('option');
        opt.value = tr.vssId ? `vss:${tr.vssId}` : `lang:${tr.languageCode}`;
        const alreadyLabeledAuto = /autom|gerada|\(auto\)/i.test(tr.name);
        const autoSuffix = tr.kind === 'asr' && !alreadyLabeledAuto ? t('autoSuffix', ' (auto-generated)') : '';
        opt.textContent = `${tr.name}${autoSuffix}`;
        tracksGroup.appendChild(opt);
      });
      selectEl.appendChild(tracksGroup);

      const langs = currentData.translationLanguages?.length
        ? [...currentData.translationLanguages]
        : [...FALLBACK_TRANSLATION_LANGS];

      const browserBase = (navigator.language || 'en').split('-')[0].toLowerCase();
      const pinnedCodes = [browserBase, 'en', 'pt', 'es'];
      langs.sort((a, b) => {
        const ai = pinnedCodes.indexOf(a.languageCode.split('-')[0].toLowerCase());
        const bi = pinnedCodes.indexOf(b.languageCode.split('-')[0].toLowerCase());
        const aRank = ai === -1 ? 99 : ai;
        const bRank = bi === -1 ? 99 : bi;
        if (aRank !== bRank) return aRank - bRank;
        return a.name.localeCompare(b.name);
      });

      const tlangGroup = document.createElement('optgroup');
      tlangGroup.label = t('groupAutoTranslate', 'Auto-translate');
      langs.forEach((l) => {
        const opt = document.createElement('option');
        opt.value = `tlang:${l.languageCode}`;
        opt.textContent = l.name;
        tlangGroup.appendChild(opt);
      });
      selectEl.appendChild(tlangGroup);
    }

    const hasExact = Array.from(selectEl.options).some((o) => o.value === selectedValue);
    if (hasExact) {
      selectEl.value = selectedValue;
      return;
    }

    if (selectedValue && (selectedValue.startsWith('lang:') || selectedValue.startsWith('vss:'))) {
      const langMatch = selectedValue.startsWith('lang:')
        ? selectedValue.slice(5)
        : selectedValue.slice(4).replace(/^a\./, '').replace(/^\./, '');
      const matched = findBestTrackByLang(tracks, langMatch);
      if (matched) {
        const candidate = matched.vssId ? `vss:${matched.vssId}` : `lang:${matched.languageCode}`;
        if (Array.from(selectEl.options).some((o) => o.value === candidate)) {
          selectEl.value = candidate;
          return;
        }
      }
    }

    selectEl.value = 'none';
  }

  function refreshPanelUI() {
    if (!panelEl) return;
    enabledInputEl.checked = Boolean(prefs.enabled);
    populateSelectOptions(primarySelectEl, prefs.primaryChoice);
    populateSelectOptions(secondarySelectEl, prefs.secondaryChoice);

    fontFamilyEl.value = FONT_FAMILIES[prefs.fontFamily] ? prefs.fontFamily : 'roboto';
    fontWeightEl.value = String(prefs.fontWeight || '500');
    primarySizeEl.value = String(prefs.primarySize);
    primarySizeValEl.textContent = `${prefs.primarySize}px`;
    secondarySizeEl.value = String(prefs.secondarySize);
    secondarySizeValEl.textContent = `${prefs.secondarySize}px`;
    primaryColorEl.value = prefs.primaryColor || '#ffffff';
    secondaryColorEl.value = prefs.secondaryColor || '#ffe69a';
    bgOpacityEl.value = String(prefs.bgOpacity);
    bgOpacityValEl.textContent = `${prefs.bgOpacity}%`;
    textOutlineEl.checked = Boolean(prefs.textOutline);
    extFallbackEl.checked = Boolean(prefs.allowExternalFallback);
    lineGapEl.value = String(prefs.lineGap);
    lineGapValEl.textContent = `${prefs.lineGap}px`;
    bottomEl.value = String(prefs.bottomOffset);
    bottomValEl.textContent = `${prefs.bottomOffset}px`;

    applyVisualStyles();
  }

  function setPanelOpen(open, restoreFocus = false) {
    if (!panelEl || !controlBtnEl) return;
    panelEl.classList.toggle('is-open', open);
    controlBtnEl.setAttribute('aria-expanded', String(open));
    if (open) {
      enabledInputEl?.focus();
    } else if (restoreFocus) {
      controlBtnEl.focus();
    }
  }

  function setPanelTab(tabName) {
    activeTab = tabName;
    if (!panelEl) return;
    panelEl.classList.toggle('is-style-view', tabName === 'style');
    panelEl.querySelectorAll('.yt-ds-tab').forEach((btn) => {
      const selected = btn.dataset.tab === tabName;
      btn.classList.toggle('is-active', selected);
      btn.setAttribute('aria-selected', String(selected));
      btn.tabIndex = selected ? 0 : -1;
    });
    panelEl.querySelectorAll('.yt-ds-tab-pane').forEach((pane) => {
      const active = pane.dataset.pane === tabName;
      pane.classList.toggle('is-active', active);
      pane.hidden = !active;
    });
  }

  function buildSwatchesHtml(items, target) {
    return items
      .map((item) => {
        const label = t(item.nameKey, item.fallback);
        return `<button type="button" class="yt-ds-swatch" data-target="${target}" data-color="${item.color}" style="background:${item.color}" aria-label="${label}" aria-pressed="false" title="${label}"></button>`;
      })
      .join('');
  }

  function ensureUI() {
    const player = document.getElementById('movie_player');
    if (!player) return false;

    activeVideoEl = player.querySelector('video');

    if (!overlayEl || !player.contains(overlayEl)) {
      overlayEl = document.createElement('div');
      overlayEl.className = 'yt-dual-subs-overlay';

      primaryLineEl = document.createElement('div');
      primaryLineEl.className = 'yt-dual-subs-line yt-dual-subs-primary';

      secondaryLineEl = document.createElement('div');
      secondaryLineEl.className = 'yt-dual-subs-line yt-dual-subs-secondary';

      overlayEl.appendChild(primaryLineEl);
      overlayEl.appendChild(secondaryLineEl);
      player.appendChild(overlayEl);
    }

    const rightControls = player.querySelector('.ytp-right-controls');
    if (rightControls && (!controlBtnEl || !player.contains(controlBtnEl))) {
      controlBtnEl = document.createElement('button');
      controlBtnEl.type = 'button';
      controlBtnEl.className = 'ytp-button yt-dual-subs-btn';
      controlBtnEl.title = t('cc2Title', 'Dual Subs (click to configure)');
      controlBtnEl.setAttribute('aria-label', 'Dual Subs');
      controlBtnEl.setAttribute('aria-expanded', 'false');
      controlBtnEl.setAttribute('aria-controls', 'yt-ds-panel');

      const badge = document.createElement('span');
      badge.className = 'yt-dual-subs-badge';
      badge.innerHTML = ICON_CC2_SVG;
      controlBtnEl.appendChild(badge);

      controlBtnEl.addEventListener('click', (e) => {
        e.stopPropagation();
        const willOpen = panelEl && !panelEl.classList.contains('is-open');
        setPanelOpen(Boolean(willOpen), false);
      });

      const ccBtn = rightControls.querySelector('.ytp-subtitles-button');
      if (ccBtn && ccBtn.parentNode) {
        ccBtn.parentNode.insertBefore(controlBtnEl, ccBtn.nextSibling);
      } else {
        rightControls.prepend(controlBtnEl);
      }
    }

    if (!panelEl || !player.contains(panelEl)) {
      panelEl = document.createElement('div');
      panelEl.id = 'yt-ds-panel';
      panelEl.className = 'yt-dual-subs-panel';
      panelEl.setAttribute('role', 'dialog');
      panelEl.setAttribute('aria-label', t('dialogLabel', 'Dual Subs settings'));

      panelEl.addEventListener('click', (e) => e.stopPropagation());
      panelEl.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          setPanelOpen(false, true);
          return;
        }
        if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.code === 'KeyD') {
          return;
        }
        e.stopPropagation();
      });

      // Only hardcoded constants and chrome.i18n strings are interpolated here
      panelEl.innerHTML = `
        <div class="yt-ds-header">
          <div class="yt-ds-brand">
            <span class="yt-ds-brand-pill" aria-hidden="true">CC2</span>
            <h2 class="yt-ds-title">Dual Subs</h2>
          </div>
          <label class="yt-ds-switch" title="${t('enableTitle', 'Toggle on or off (Alt+D)')}">
            <input type="checkbox" id="yt-ds-enabled" aria-label="${t('enableLabel', 'Enable dual subtitles')}" />
            <span class="yt-ds-switch-track"></span>
          </label>
        </div>

        <div class="yt-ds-tabs" role="tablist" aria-label="${t('sectionsLabel', 'Sections')}">
          <button type="button" class="yt-ds-tab is-active" id="yt-ds-tab-subs" role="tab" aria-selected="true" aria-controls="yt-ds-pane-subs" data-tab="subs">${t('tabSubs', 'Subtitles')}</button>
          <button type="button" class="yt-ds-tab" id="yt-ds-tab-style" role="tab" aria-selected="false" aria-controls="yt-ds-pane-style" tabindex="-1" data-tab="style">${t('tabStyle', 'Style')}</button>
        </div>

        <div class="yt-ds-tab-pane is-active" id="yt-ds-pane-subs" role="tabpanel" aria-labelledby="yt-ds-tab-subs" data-pane="subs">
          <div class="yt-ds-field">
            <label class="yt-ds-label" for="yt-ds-primary">
              <span class="yt-ds-dot-tag"><span class="yt-ds-tag-dot yt-ds-dot-1"></span>${t('primaryLabel', 'Subtitle 1 (top)')}</span>
            </label>
            <select id="yt-ds-primary" class="yt-ds-select"></select>
          </div>

          <div class="yt-ds-field">
            <label class="yt-ds-label" for="yt-ds-secondary">
              <span class="yt-ds-dot-tag"><span class="yt-ds-tag-dot yt-ds-dot-2"></span>${t('secondaryLabel', 'Subtitle 2 (bottom)')}</span>
            </label>
            <select id="yt-ds-secondary" class="yt-ds-select"></select>
          </div>

          <label class="yt-ds-check-row is-subtle" for="yt-ds-ext-fallback">
            <span>${t('extFallbackLabel', 'External translation fallback')}</span>
            <input id="yt-ds-ext-fallback" type="checkbox" />
          </label>

          <div class="yt-ds-tip yt-ds-subs-tip" role="note"></div>

          <div class="yt-ds-actions">
            <button type="button" class="yt-ds-btn-secondary yt-ds-swap">${ICON_SWAP_SVG}<span>${t('swapBtn', 'Swap order')}</span></button>
            <span class="yt-ds-shortcut-hint">${t('shortcutHint', 'Alt+D toggles')}</span>
          </div>
        </div>

        <div class="yt-ds-tab-pane" id="yt-ds-pane-style" role="tabpanel" aria-labelledby="yt-ds-tab-style" data-pane="style" hidden>
          <div class="yt-ds-preview" aria-label="${t('previewLabel', 'Style preview')}">
            <span class="yt-ds-preview-line is-primary">${t('previewLine1', 'Hello, world!')}</span>
            <span class="yt-ds-preview-line is-secondary">${t('previewLine2', 'Dual subtitles ready.')}</span>
          </div>

          <div class="yt-ds-style-grid">
            <div class="yt-ds-style-col yt-ds-group is-col-top">
              <div class="yt-ds-group-title">${t('groupText', 'Text')}</div>
              <div class="yt-ds-row-2 yt-ds-field">
                <div>
                  <label class="yt-ds-label" for="yt-ds-font">${t('fontLabel', 'Font')}</label>
                  <select id="yt-ds-font" class="yt-ds-select">
                    <option value="roboto">Roboto</option>
                    <option value="sans">${t('fontSans', 'Sans-serif')}</option>
                    <option value="arial">Arial</option>
                    <option value="verdana">Verdana</option>
                    <option value="serif">${t('fontSerif', 'Georgia (serif)')}</option>
                    <option value="mono">${t('fontMono', 'Monospace')}</option>
                  </select>
                </div>
                <div>
                  <label class="yt-ds-label" for="yt-ds-weight">${t('weightLabel', 'Weight')}</label>
                  <select id="yt-ds-weight" class="yt-ds-select">
                    <option value="400">${t('weightNormal', 'Regular')}</option>
                    <option value="500">${t('weightMedium', 'Medium')}</option>
                    <option value="700">${t('weightBold', 'Bold')}</option>
                  </select>
                </div>
              </div>

              <div class="yt-ds-field">
                <label class="yt-ds-label" for="yt-ds-size1"><span class="yt-ds-size1-name">Size 1</span><span class="yt-ds-label-val yt-ds-size1-val"></span></label>
                <input id="yt-ds-size1" type="range" class="yt-ds-range" min="12" max="60" step="1" />
              </div>

              <div class="yt-ds-field">
                <label class="yt-ds-label" for="yt-ds-size2"><span class="yt-ds-size2-name">Size 2</span><span class="yt-ds-label-val yt-ds-size2-val"></span></label>
                <input id="yt-ds-size2" type="range" class="yt-ds-range" min="12" max="60" step="1" />
              </div>
            </div>

            <div class="yt-ds-style-col yt-ds-group is-col-top">
              <div class="yt-ds-group-title">${t('groupColors', 'Colors & readability')}</div>
              <div class="yt-ds-field">
                <label class="yt-ds-label" for="yt-ds-color1"><span class="yt-ds-color1-name">Color 1</span></label>
                <div class="yt-ds-color-row">
                  <input id="yt-ds-color1" type="color" class="yt-ds-color-input" />
                  ${buildSwatchesHtml(PRIMARY_SWATCHES, 'primary')}
                </div>
              </div>

              <div class="yt-ds-field">
                <label class="yt-ds-label" for="yt-ds-color2"><span class="yt-ds-color2-name">Color 2</span></label>
                <div class="yt-ds-color-row">
                  <input id="yt-ds-color2" type="color" class="yt-ds-color-input" />
                  ${buildSwatchesHtml(SECONDARY_SWATCHES, 'secondary')}
                </div>
              </div>

              <div class="yt-ds-field">
                <label class="yt-ds-label" for="yt-ds-bg"><span>${t('bgLabel', 'Background')}</span><span class="yt-ds-label-val yt-ds-bg-val"></span></label>
                <input id="yt-ds-bg" type="range" class="yt-ds-range" min="0" max="95" step="5" />
              </div>

              <div class="yt-ds-field">
                <label class="yt-ds-check-row" for="yt-ds-outline">
                  <span>${t('outlineLabel', 'Black text outline')}</span>
                  <input id="yt-ds-outline" type="checkbox" />
                </label>
              </div>
            </div>
          </div>

          <div class="yt-ds-tip yt-ds-style-tip" role="note"></div>

          <div class="yt-ds-group">
            <div class="yt-ds-group-title">${t('groupPosition', 'Position')}</div>
            <div class="yt-ds-pos-row">
              <div>
                <label class="yt-ds-label" for="yt-ds-bottom"><span>${t('heightLabel', 'Height')}</span><span class="yt-ds-label-val yt-ds-bottom-val"></span></label>
                <input id="yt-ds-bottom" type="range" class="yt-ds-range" min="20" max="260" step="2" />
              </div>
              <div>
                <label class="yt-ds-label" for="yt-ds-gap"><span>${t('gapLabel', 'Spacing')}</span><span class="yt-ds-label-val yt-ds-gap-val"></span></label>
                <input id="yt-ds-gap" type="range" class="yt-ds-range" min="0" max="16" step="1" />
              </div>
              <button type="button" class="yt-ds-btn-secondary yt-ds-reset" title="${t('resetBtn', 'Reset style')}">${ICON_RESET_SVG}<span>${t('resetBtnShort', 'Reset')}</span></button>
            </div>
          </div>
        </div>

        <div class="yt-ds-footer" role="status" aria-live="polite">
          <div class="yt-ds-status-main">
            <span class="yt-ds-status-dot" aria-hidden="true"></span>
            <span class="yt-ds-status-text">${t('ready', 'Ready')}</span>
          </div>
          <button type="button" class="yt-ds-btn-inline yt-ds-status-action" hidden></button>
        </div>
      `;

      enabledInputEl = panelEl.querySelector('#yt-ds-enabled');
      primarySelectEl = panelEl.querySelector('#yt-ds-primary');
      secondarySelectEl = panelEl.querySelector('#yt-ds-secondary');
      primaryTagDotEl = panelEl.querySelector('.yt-ds-dot-1');
      secondaryTagDotEl = panelEl.querySelector('.yt-ds-dot-2');
      subsTipEl = panelEl.querySelector('.yt-ds-subs-tip');
      styleTipEl = panelEl.querySelector('.yt-ds-style-tip');
      extFallbackEl = panelEl.querySelector('#yt-ds-ext-fallback');

      size1LabelNameEl = panelEl.querySelector('.yt-ds-size1-name');
      size2LabelNameEl = panelEl.querySelector('.yt-ds-size2-name');
      color1LabelNameEl = panelEl.querySelector('.yt-ds-color1-name');
      color2LabelNameEl = panelEl.querySelector('.yt-ds-color2-name');
      prevLine1El = panelEl.querySelector('.yt-ds-preview-line.is-primary');
      prevLine2El = panelEl.querySelector('.yt-ds-preview-line.is-secondary');

      fontFamilyEl = panelEl.querySelector('#yt-ds-font');
      fontWeightEl = panelEl.querySelector('#yt-ds-weight');
      primarySizeEl = panelEl.querySelector('#yt-ds-size1');
      primarySizeValEl = panelEl.querySelector('.yt-ds-size1-val');
      secondarySizeEl = panelEl.querySelector('#yt-ds-size2');
      secondarySizeValEl = panelEl.querySelector('.yt-ds-size2-val');
      primaryColorEl = panelEl.querySelector('#yt-ds-color1');
      secondaryColorEl = panelEl.querySelector('#yt-ds-color2');
      bgOpacityEl = panelEl.querySelector('#yt-ds-bg');
      bgOpacityValEl = panelEl.querySelector('.yt-ds-bg-val');
      textOutlineEl = panelEl.querySelector('#yt-ds-outline');
      lineGapEl = panelEl.querySelector('#yt-ds-gap');
      lineGapValEl = panelEl.querySelector('.yt-ds-gap-val');
      bottomEl = panelEl.querySelector('#yt-ds-bottom');
      bottomValEl = panelEl.querySelector('.yt-ds-bottom-val');

      statusDotEl = panelEl.querySelector('.yt-ds-status-dot');
      statusTextEl = panelEl.querySelector('.yt-ds-status-text');
      statusActionBtnEl = panelEl.querySelector('.yt-ds-status-action');

      statusActionBtnEl.addEventListener('click', () => {
        if (typeof statusActionFn === 'function') statusActionFn();
      });

      const tabButtons = Array.from(panelEl.querySelectorAll('.yt-ds-tab'));
      tabButtons.forEach((btn, idx) => {
        btn.addEventListener('click', () => setPanelTab(btn.dataset.tab));
        btn.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            const nextIdx = (idx + (e.key === 'ArrowRight' ? 1 : tabButtons.length - 1)) % tabButtons.length;
            setPanelTab(tabButtons[nextIdx].dataset.tab);
            tabButtons[nextIdx].focus();
          }
        });
      });

      enabledInputEl.addEventListener('change', () => {
        prefs.enabled = enabledInputEl.checked;
        savePrefs();
        reloadActiveCues();
      });

      primarySelectEl.addEventListener('change', () => {
        prefs.primaryChoice = primarySelectEl.value;
        savePrefs();
        reloadActiveCues();
      });

      secondarySelectEl.addEventListener('change', () => {
        prefs.secondaryChoice = secondarySelectEl.value;
        savePrefs();
        reloadActiveCues();
      });

      extFallbackEl.addEventListener('change', () => {
        prefs.allowExternalFallback = extFallbackEl.checked;
        savePrefs();
        reloadActiveCues(false);
      });

      panelEl.querySelector('.yt-ds-swap').addEventListener('click', () => {
        const tmp = primarySelectEl.value;
        prefs.primaryChoice = secondarySelectEl.value;
        prefs.secondaryChoice = tmp;
        savePrefs();
        refreshPanelUI();
        reloadActiveCues();
      });

      fontFamilyEl.addEventListener('change', () => {
        prefs.fontFamily = fontFamilyEl.value;
        applyVisualStyles();
        savePrefs();
      });

      fontWeightEl.addEventListener('change', () => {
        prefs.fontWeight = fontWeightEl.value;
        applyVisualStyles();
        savePrefs();
      });

      primarySizeEl.addEventListener('input', () => {
        prefs.primarySize = Number(primarySizeEl.value);
        primarySizeValEl.textContent = `${prefs.primarySize}px`;
        applyVisualStyles();
        savePrefs();
      });

      secondarySizeEl.addEventListener('input', () => {
        prefs.secondarySize = Number(secondarySizeEl.value);
        secondarySizeValEl.textContent = `${prefs.secondarySize}px`;
        applyVisualStyles();
        savePrefs();
      });

      primaryColorEl.addEventListener('input', () => {
        prefs.primaryColor = primaryColorEl.value;
        applyVisualStyles();
        savePrefs();
      });

      secondaryColorEl.addEventListener('input', () => {
        prefs.secondaryColor = secondaryColorEl.value;
        applyVisualStyles();
        savePrefs();
      });

      panelEl.querySelectorAll('.yt-ds-swatch').forEach((sw) => {
        sw.addEventListener('click', () => {
          const color = sw.dataset.color;
          if (sw.dataset.target === 'primary') {
            prefs.primaryColor = color;
            primaryColorEl.value = color;
          } else {
            prefs.secondaryColor = color;
            secondaryColorEl.value = color;
          }
          applyVisualStyles();
          savePrefs();
        });
      });

      bgOpacityEl.addEventListener('input', () => {
        prefs.bgOpacity = Number(bgOpacityEl.value);
        bgOpacityValEl.textContent = `${prefs.bgOpacity}%`;
        applyVisualStyles();
        savePrefs();
      });

      lineGapEl.addEventListener('input', () => {
        prefs.lineGap = Number(lineGapEl.value);
        lineGapValEl.textContent = `${prefs.lineGap}px`;
        applyVisualStyles();
        savePrefs();
      });

      bottomEl.addEventListener('input', () => {
        prefs.bottomOffset = Number(bottomEl.value);
        bottomValEl.textContent = `${prefs.bottomOffset}px`;
        applyVisualStyles();
        savePrefs();
      });

      textOutlineEl.addEventListener('change', () => {
        prefs.textOutline = textOutlineEl.checked;
        applyVisualStyles();
        savePrefs();
      });

      panelEl.querySelector('.yt-ds-reset').addEventListener('click', () => {
        undoStyleSnapshot = { ...prefs };
        prefs = {
          ...DEFAULT_PREFS,
          enabled: prefs.enabled,
          primaryChoice: prefs.primaryChoice,
          secondaryChoice: prefs.secondaryChoice,
          allowExternalFallback: prefs.allowExternalFallback
        };
        savePrefs();
        refreshPanelUI();

        const undoLabel = t('undoBtn', 'Undo');
        clearTimeout(undoTimer);
        setStatus(t('statusResetDone', 'Default style applied.'), 'idle', undoLabel, () => {
          if (!undoStyleSnapshot) return;
          prefs = { ...undoStyleSnapshot };
          undoStyleSnapshot = null;
          clearTimeout(undoTimer);
          savePrefs();
          refreshPanelUI();
          setStatus(t('statusUndoDone', 'Previous style restored.'), 'ok');
          setTimeout(() => {
            if (!undoStyleSnapshot) updateActiveStatusLabel();
          }, 2500);
        });

        undoTimer = setTimeout(() => {
          undoStyleSnapshot = null;
          if (statusActionBtnEl && statusActionBtnEl.textContent === undoLabel) {
            updateActiveStatusLabel();
          }
        }, 6000);
      });

      setPanelTab(activeTab);
      player.appendChild(panelEl);
    }

    return true;
  }

  document.addEventListener('click', () => {
    if (panelEl && panelEl.classList.contains('is-open')) {
      setPanelOpen(false, false);
    }
  });

  // Global Escape closes the panel even if focus moved outside it, and Alt+D uses e.code for macOS compatibility
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && panelEl && panelEl.classList.contains('is-open')) {
      e.preventDefault();
      setPanelOpen(false, true);
      return;
    }

    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.code !== 'KeyD') return;
    const tag = e.target?.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) return;

    e.preventDefault();
    prefs.enabled = !prefs.enabled;
    savePrefs();
    refreshPanelUI();
    reloadActiveCues();
  });

  async function handleNavigation() {
    const seq = ++navSeq;
    const vid = getVideoIdFromUrl();
    if (!vid) {
      currentVideoId = null;
      slots.primary = makeEmptySlot();
      slots.secondary = makeEmptySlot();
      stopLoop();
      applyVisualStyles();
      return;
    }

    if (vid === currentVideoId && currentData.tracks?.length) {
      ensureUI();
      refreshPanelUI();
      ensureLoop();
      return;
    }

    currentVideoId = vid;
    slots.primary = makeEmptySlot();
    slots.secondary = makeEmptySlot();
    lastPrimaryText = '';
    lastSecondaryText = '';
    cueCache.clear();
    translationCache.clear();

    for (let i = 0; i < 10; i++) {
      if (seq !== navSeq) return;
      if (ensureUI()) break;
      await new Promise((r) => setTimeout(r, 300));
    }
    if (seq !== navSeq) return;

    setStatus(t('statusReading', 'Reading video subtitles...'), 'loading');
    const fetched = await fetchTracksWithRetry(vid);
    if (seq !== navSeq) return;

    currentData = fetched;
    ensureUI();
    refreshPanelUI();
    await reloadActiveCues();
  }

  async function init() {
    await loadPrefs();

    if (isRuntimeAlive() && chrome?.storage?.onChanged) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local' || !changes[STORAGE_KEY]) return;
        const next = mergePrefs(changes[STORAGE_KEY].newValue);
        if (JSON.stringify(next) === JSON.stringify(prefs)) return;
        const needReload =
          next.enabled !== prefs.enabled ||
          next.primaryChoice !== prefs.primaryChoice ||
          next.secondaryChoice !== prefs.secondaryChoice ||
          next.allowExternalFallback !== prefs.allowExternalFallback;
        prefs = next;
        refreshPanelUI();
        if (needReload) reloadActiveCues();
      });
    }

    window.addEventListener('message', (event) => {
      if (event.source !== window || event.origin !== window.location.origin || !event.data) return;
      if (event.data.type !== TOKEN_EVENT_TYPE) return;
      if (!prefs.enabled || !currentVideoId) return;
      if (event.data.videoId && event.data.videoId !== currentVideoId) return;

      currentData.hasPot = true;
      const now = Date.now();
      const missingAny =
        (prefs.primaryChoice !== 'none' && !slotHasContent(slots.primary)) ||
        (prefs.secondaryChoice !== 'none' && !slotHasContent(slots.secondary));

      if (missingAny && now - lastTokenRetryAt > 2000) {
        lastTokenRetryAt = now;
        reloadActiveCues(false);
      }
    });

    window.addEventListener('yt-navigate-finish', () => {
      handleNavigation();
    });
    handleNavigation();
  }

  init();
})();
