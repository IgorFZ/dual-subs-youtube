(() => {
  'use strict';

  const REQ_TYPE = 'YT_DUAL_SUBS_REQUEST_TRACKS';
  const RES_TYPE = 'YT_DUAL_SUBS_TRACKS_DATA';
  const FETCH_REQ_TYPE = 'YT_DUAL_SUBS_FETCH_TEXT';
  const FETCH_RES_TYPE = 'YT_DUAL_SUBS_FETCH_TEXT_RESULT';
  const TOKEN_EVENT_TYPE = 'YT_DUAL_SUBS_TOKEN_CAPTURED';
  const TRIGGER_REQ_TYPE = 'YT_DUAL_SUBS_TRIGGER_NATIVE';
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

  const FONT_FAMILIES = {
    roboto: '"YouTube Noto", Roboto, Arial, Helvetica, sans-serif',
    sans: '"Segoe UI", system-ui, -apple-system, sans-serif',
    arial: 'Arial, Helvetica, sans-serif',
    verdana: 'Verdana, Geneva, sans-serif',
    serif: 'Georgia, "Times New Roman", serif',
    mono: '"Fira Code", Consolas, "Courier New", monospace'
  };

  const PRIMARY_SWATCHES = [
    { color: '#ffffff', name: 'Branco' },
    { color: '#ffe69a', name: 'Amarelo suave' },
    { color: '#80e5ff', name: 'Ciano claro' },
    { color: '#a7f3d0', name: 'Verde menta' }
  ];

  const SECONDARY_SWATCHES = [
    { color: '#ffe69a', name: 'Amarelo suave' },
    { color: '#ffffff', name: 'Branco' },
    { color: '#80e5ff', name: 'Ciano claro' },
    { color: '#fbcfe8', name: 'Rosa claro' }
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

  // Consistent stroke inline SVG icons (zero Unicode glyph fallbacks)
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
  let lastTokenRetryAt = 0;
  let tlangRateLimitedUntil = 0;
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

  function mergePrefs(stored) {
    const merged = { ...DEFAULT_PREFS, ...(stored || {}) };
    if (stored && typeof stored.fontSize === 'number' && stored.primarySize === undefined) {
      merged.primarySize = stored.fontSize;
      merged.secondarySize = stored.fontSize;
    }
    return merged;
  }

  function loadPrefs() {
    return new Promise((resolve) => {
      if (!chrome?.storage?.local) {
        resolve();
        return;
      }
      chrome.storage.local.get([STORAGE_KEY], (res) => {
        if (res && res[STORAGE_KEY]) {
          prefs = mergePrefs(res[STORAGE_KEY]);
        }
        resolve();
      });
    });
  }

  function savePrefs() {
    if (!chrome?.storage?.local) return;
    chrome.storage.local.set({ [STORAGE_KEY]: prefs });
  }

  function shortChoiceCode(choice) {
    if (!choice || choice === 'none') return '—';
    const raw = choice.replace(/^(tlang:|lang:|vss:a\.|vss:\.|vss:)/, '');
    return raw.split('-')[0].toUpperCase();
  }

  function getVideoIdFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const v = params.get('v');
    if (v) return v;
    const match = window.location.pathname.match(/\/(?:shorts|embed)\/([^/?]+)/);
    return match ? match[1] : null;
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
        resolve(event.data.payload || null);
      }

      window.addEventListener('message', onMessage);
      window.postMessage({ type: REQ_TYPE, requestId }, '*');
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
      (t) => t.languageCode.toLowerCase() === target && t.kind !== 'asr'
    );
    if (exactManual) return exactManual;

    const exactAny = tracks.find((t) => t.languageCode.toLowerCase() === target);
    if (exactAny) return exactAny;

    const base = target.split('-')[0];
    const prefixManual = tracks.find(
      (t) => t.languageCode.toLowerCase().startsWith(base) && t.kind !== 'asr'
    );
    if (prefixManual) return prefixManual;

    return tracks.find((t) => t.languageCode.toLowerCase().startsWith(base)) || null;
  }

  function pickSourceTrackForTranslation(tracks, preferredTrack) {
    if (preferredTrack && preferredTrack.isTranslatable && preferredTrack.baseUrl) {
      return preferredTrack;
    }
    return (
      tracks.find((t) => t.isTranslatable && t.kind !== 'asr' && t.baseUrl) ||
      tracks.find((t) => t.isTranslatable && t.baseUrl) ||
      tracks.find((t) => t.kind !== 'asr' && t.baseUrl) ||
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
      const exactTrack = tracks.find((t) => t.vssId === vssId);
      if (exactTrack && exactTrack.baseUrl) {
        return {
          url: exactTrack.baseUrl,
          track: exactTrack,
          cacheKey: `${currentVideoId}|vss:${vssId}`,
          isAutoTranslate: false
        };
      }
      const langMatch = vssId.replace(/^a\./, '').replace(/^\./, '');
      const fallbackTrack = findBestTrackByLang(tracks, langMatch);
      if (fallbackTrack && fallbackTrack.baseUrl) {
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
      if (track && track.baseUrl) {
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
        tracks.find((t) => t.languageCode.toLowerCase() === lower && t.kind !== 'asr' && t.baseUrl) ||
        tracks.find((t) => t.languageCode.toLowerCase() === lower && t.baseUrl);
      if (nativeExact) {
        return {
          url: nativeExact.baseUrl,
          track: nativeExact,
          cacheKey: `${currentVideoId}|track:${nativeExact.vssId || nativeExact.languageCode}`,
          isAutoTranslate: false
        };
      }

      const source = pickSourceTrackForTranslation(tracks, sourceHintTrack);
      if (!source || !source.baseUrl) return null;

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

  function decodeHtmlEntities(str) {
    const txt = document.createElement('textarea');
    txt.innerHTML = str;
    return txt.value;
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
        .map((s) => s.utf8 || '')
        .join('')
        .replace(/\u200b/g, '')
        .replace(/\s*\n\s*/g, '\n')
        .trim();
      if (!text) continue;
      const start = (ev.tStartMs || 0) / 1000;
      const dur = (ev.dDurationMs || 2500) / 1000;
      cues.push({ start, end: start + Math.max(dur, 0.25), text });
    }
    return normalizeCueOverlaps(cues);
  }

  function parseXmlCues(xmlText) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, 'text/xml');
    const cues = [];

    const pNodes = doc.querySelectorAll('p[t]');
    if (pNodes.length) {
      pNodes.forEach((node) => {
        const text = decodeHtmlEntities(node.textContent || '')
          .replace(/\u200b/g, '')
          .trim();
        if (!text) return;
        const start = Number(node.getAttribute('t') || 0) / 1000;
        const dur = Number(node.getAttribute('d') || 2500) / 1000;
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
      const start = Number(node.getAttribute('start') || 0);
      const dur = Number(node.getAttribute('dur') || 2.5);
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
      window.postMessage({ type: TRIGGER_REQ_TYPE, requestId, videoId, track }, '*');
    });
  }

  function fetchTextFromPage(url, fmt = 'json3') {
    return new Promise((resolve) => {
      const requestId = `fetch_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      let settled = false;

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        window.removeEventListener('message', onMessage);
        resolve({ ok: false, status: 0, text: '', error: 'tempo esgotado' });
      }, 6000);

      function onMessage(event) {
        if (
          event.source !== window ||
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
      window.postMessage({ type: FETCH_REQ_TYPE, requestId, url, fmt }, '*');
    });
  }

  async function fetchCues(resolved) {
    if (!resolved) return { cues: [], error: '' };
    if (cueCache.has(resolved.cacheKey)) {
      return { cues: cueCache.get(resolved.cacheKey), error: '' };
    }

    try {
      const targetUrl = new URL(resolved.url, window.location.origin).toString();
      const res = await fetchTextFromPage(targetUrl, 'json3');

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
        return {
          cues: [],
          error: 'limite temporário do YouTube',
          status: 429,
          hasPot: Boolean(res.hasPot)
        };
      }

      const resXml = await fetchTextFromPage(targetUrl, '');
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
        error: resXml.error || res.error || 'legenda indisponível',
        status: resXml.status || res.status || 0,
        hasPot: Boolean(resXml.hasPot || res.hasPot)
      };
    } catch (err) {
      console.debug('[YT Dual Subs] erro ao carregar legenda:', err);
      return { cues: [], error: 'falha ao ler a legenda' };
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
      if (!chrome?.runtime?.sendMessage) {
        resolve({ ok: false, error: 'extensão indisponível' });
        return;
      }
      chrome.runtime.sendMessage(
        { type: 'TRANSLATE_BATCH', texts, sourceLang, targetLang },
        (res) => {
          if (chrome.runtime.lastError) {
            resolve({ ok: false, error: 'recarregue a página' });
            return;
          }
          resolve(res || { ok: false, error: 'sem resposta' });
        }
      );
    });
  }

  function ensureSlotWindowTranslated(slotName, centerIdx) {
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
          if (typeof val === 'string') {
            fb.cache.set(indices[k], val);
          }
        }
        lastPrimaryText = '__force__';
        lastSecondaryText = '__force__';
      } else {
        setStatus(
          `Não foi possível traduzir (${res?.error || 'tente novamente'}).`,
          'warn',
          'Tentar',
          () => reloadActiveCues(true)
        );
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

    if (size1LabelNameEl) size1LabelNameEl.textContent = `Tamanho (${code1})`;
    if (size2LabelNameEl) size2LabelNameEl.textContent = `Tamanho (${code2})`;
    if (color1LabelNameEl) color1LabelNameEl.textContent = `Cor (${code1})`;
    if (color2LabelNameEl) color2LabelNameEl.textContent = `Cor (${code2})`;

    if (subsTipEl) {
      const sameChoice =
        prefs.primaryChoice !== 'none' &&
        prefs.primaryChoice === prefs.secondaryChoice;
      if (sameChoice) {
        subsTipEl.textContent = 'As duas linhas estão com o mesmo idioma.';
        subsTipEl.classList.add('is-visible');
      } else {
        subsTipEl.classList.remove('is-visible');
      }
    }

    if (styleTipEl) {
      if (Number(prefs.bgOpacity) === 0 && !prefs.textOutline) {
        styleTipEl.textContent = 'Sem fundo e sem contorno, a leitura pode ficar difícil em cenas claras.';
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
      // Scale live preview proportionally so 12–60px fits comfortably in the compact card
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

  function updateSubtitleFrame() {
    if (!activeVideoEl || !activeVideoEl.isConnected) {
      activeVideoEl = document.querySelector('#movie_player video');
    }

    if (activeVideoEl && overlayEl && prefs.enabled) {
      const t = activeVideoEl.currentTime;
      const pText = getSlotTextAtTime('primary', t);
      const sText = getSlotTextAtTime('secondary', t);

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
    } else if (lastPrimaryText || lastSecondaryText) {
      lastPrimaryText = '';
      lastSecondaryText = '';
      if (primaryLineEl) primaryLineEl.textContent = '';
      if (secondaryLineEl) secondaryLineEl.textContent = '';
    }

    rafId = requestAnimationFrame(updateSubtitleFrame);
  }

  function shouldSkipTlang(resolved) {
    return Boolean(resolved && resolved.isAutoTranslate && Date.now() < tlangRateLimitedUntil);
  }

  async function reloadActiveCues(allowTriggerNative = true) {
    const seq = ++loadSeq;
    slots.primary = makeEmptySlot();
    slots.secondary = makeEmptySlot();

    if (!prefs.enabled) {
      applyVisualStyles();
      setStatus('Desativado — ative no botão acima', 'idle');
      return;
    }

    const tracks = currentData.tracks || [];
    if (!tracks.length) {
      applyVisualStyles();
      setStatus('Este vídeo não tem legendas disponíveis.', 'warn');
      return;
    }

    const resolvedPrimary = resolveChoiceToUrl(prefs.primaryChoice, tracks);
    const resolvedSecondary = resolveChoiceToUrl(
      prefs.secondaryChoice,
      tracks,
      resolvedPrimary?.track || null
    );

    if (!resolvedPrimary && !resolvedSecondary) {
      applyVisualStyles();
      setStatus('Escolha ao menos uma legenda.', 'idle');
      return;
    }

    setStatus('Carregando legendas...', 'loading');

    if (allowTriggerNative && !currentData.hasPot) {
      const hintTrack = resolvedPrimary?.track || resolvedSecondary?.track || tracks[0];
      const trig = await triggerNativeCaptionsFromPage(currentVideoId, hintTrack);
      if (seq !== loadSeq) return;
      if (trig.hasPot) currentData.hasPot = true;
    }

    let [pRes, sRes] = await Promise.all([
      shouldSkipTlang(resolvedPrimary)
        ? Promise.resolve({ cues: [], error: 'limite do YouTube', status: 429, hasPot: currentData.hasPot })
        : fetchCues(resolvedPrimary),
      shouldSkipTlang(resolvedSecondary)
        ? Promise.resolve({ cues: [], error: 'limite do YouTube', status: 429, hasPot: currentData.hasPot })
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
      setStatus('Sincronizando com o player...', 'loading');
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

    // Independent per-slot fallback: supports 1 or both lines as auto-translated
    const needPrimaryFb = Boolean(isTlangChoice(prefs.primaryChoice) && !slots.primary.cues.length);
    const needSecondaryFb = Boolean(isTlangChoice(prefs.secondaryChoice) && !slots.secondary.cues.length);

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
        if (baseCandidate && baseCandidate.baseUrl) {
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
    const usedFallback = Boolean(slots.primary.fallback || slots.secondary.fallback);

    if (activeCount === 2) {
      setStatus(
        usedFallback ? '2 legendas ativas (tradução direta)' : '2 legendas ativas',
        'ok'
      );
    } else if (activeCount === 1) {
      const otherFailed =
        (prefs.primaryChoice !== 'none' && !slotHasContent(slots.primary)) ||
        (prefs.secondaryChoice !== 'none' && !slotHasContent(slots.secondary));
      if (otherFailed) {
        const failErr = !slotHasContent(slots.primary) ? pRes.error : sRes.error;
        setStatus(
          failErr ? `1 ativa — a outra falhou (${failErr})` : '1 legenda ativa',
          'warn',
          'Tentar',
          () => reloadActiveCues(true)
        );
      } else {
        setStatus(usedFallback ? '1 legenda ativa (tradução direta)' : '1 legenda ativa', 'ok');
      }
    } else {
      const rawErr = pRes.error || sRes.error || '';
      const friendly = rawErr.toLowerCase().includes('token') || rawErr.toLowerCase().includes('vazia')
        ? 'Ative o botão CC do YouTube uma vez e tente novamente.'
        : 'Não foi possível carregar as legendas agora.';
      setStatus(friendly, 'warn', 'Tentar', () => reloadActiveCues(true));
      console.warn('[YT Dual Subs] falha ao carregar:', { pRes, sRes });
    }
  }

  function populateSelectOptions(selectEl, selectedValue) {
    if (!selectEl) return;
    selectEl.innerHTML = '';

    const noneOpt = document.createElement('option');
    noneOpt.value = 'none';
    noneOpt.textContent = 'Desativada';
    selectEl.appendChild(noneOpt);

    const tracks = currentData.tracks || [];
    if (tracks.length) {
      const tracksGroup = document.createElement('optgroup');
      tracksGroup.label = 'Legendas deste vídeo';
      tracks.forEach((t) => {
        const opt = document.createElement('option');
        opt.value = t.vssId ? `vss:${t.vssId}` : `lang:${t.languageCode}`;
        const alreadyLabeledAuto = /autom|gerada|\(auto\)/i.test(t.name);
        const autoSuffix = t.kind === 'asr' && !alreadyLabeledAuto ? ' (gerada pelo YouTube)' : '';
        opt.textContent = `${t.name}${autoSuffix}`;
        tracksGroup.appendChild(opt);
      });
      selectEl.appendChild(tracksGroup);
    }

    const langs = (currentData.translationLanguages?.length
      ? [...currentData.translationLanguages]
      : [...FALLBACK_TRANSLATION_LANGS]);

    // Pin browser language & common learning pair (pt, en, es) at top of translation list
    const browserBase = (navigator.language || 'pt').split('-')[0].toLowerCase();
    const pinnedCodes = [browserBase, 'pt', 'en', 'es'];
    langs.sort((a, b) => {
      const ai = pinnedCodes.indexOf(a.languageCode.split('-')[0].toLowerCase());
      const bi = pinnedCodes.indexOf(b.languageCode.split('-')[0].toLowerCase());
      const aRank = ai === -1 ? 99 : ai;
      const bRank = bi === -1 ? 99 : bi;
      if (aRank !== bRank) return aRank - bRank;
      return a.name.localeCompare(b.name);
    });

    const tlangGroup = document.createElement('optgroup');
    tlangGroup.label = 'Traduzir automaticamente';
    langs.forEach((l) => {
      const opt = document.createElement('option');
      opt.value = `tlang:${l.languageCode}`;
      opt.textContent = l.name;
      tlangGroup.appendChild(opt);
    });
    selectEl.appendChild(tlangGroup);

    const hasExact = Array.from(selectEl.options).some((o) => o.value === selectedValue);
    if (hasExact) {
      selectEl.value = selectedValue;
      return;
    }

    if (selectedValue && selectedValue.startsWith('lang:')) {
      const matched = findBestTrackByLang(tracks, selectedValue.slice(5));
      if (matched) {
        const candidate = matched.vssId ? `vss:${matched.vssId}` : `lang:${matched.languageCode}`;
        if (Array.from(selectEl.options).some((o) => o.value === candidate)) {
          selectEl.value = candidate;
          return;
        }
      }
    }

    if (selectedValue && selectedValue.startsWith('vss:')) {
      const langMatch = selectedValue.slice(4).replace(/^a\./, '').replace(/^\./, '');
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
      .map(
        (item) =>
          `<button type="button" class="yt-ds-swatch" data-target="${target}" data-color="${item.color}" style="background:${item.color}" aria-label="${item.name}" aria-pressed="false" title="${item.name}"></button>`
      )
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
      controlBtnEl.title = 'Dual Subs (clique para configurar)';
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
      panelEl.setAttribute('aria-label', 'Configurações do Dual Subs');

      panelEl.addEventListener('click', (e) => e.stopPropagation());
      panelEl.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          setPanelOpen(false, true);
          return;
        }
        // Let Alt+D bubble so the global toggle shortcut keeps working inside the dialog
        if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.key.toLowerCase() === 'd') {
          return;
        }
        // Prevent YouTube player hotkeys (space, k, f, arrows, numbers, c) while interacting with panel
        e.stopPropagation();
      });

      panelEl.innerHTML = `
        <div class="yt-ds-header">
          <div class="yt-ds-brand">
            <span class="yt-ds-brand-pill" aria-hidden="true">CC2</span>
            <h2 class="yt-ds-title">Dual Subs</h2>
          </div>
          <label class="yt-ds-switch" title="Ligar ou desligar (Alt+D)">
            <input type="checkbox" id="yt-ds-enabled" aria-label="Ativar legendas duplas" />
            <span class="yt-ds-switch-track"></span>
          </label>
        </div>

        <div class="yt-ds-tabs" role="tablist" aria-label="Seções">
          <button type="button" class="yt-ds-tab is-active" id="yt-ds-tab-subs" role="tab" aria-selected="true" aria-controls="yt-ds-pane-subs" data-tab="subs">Legendas</button>
          <button type="button" class="yt-ds-tab" id="yt-ds-tab-style" role="tab" aria-selected="false" aria-controls="yt-ds-pane-style" tabindex="-1" data-tab="style">Estilo</button>
        </div>

        <div class="yt-ds-tab-pane is-active" id="yt-ds-pane-subs" role="tabpanel" aria-labelledby="yt-ds-tab-subs" data-pane="subs">
          <div class="yt-ds-field">
            <label class="yt-ds-label" for="yt-ds-primary">
              <span class="yt-ds-dot-tag"><span class="yt-ds-tag-dot yt-ds-dot-1"></span>Legenda 1 (cima)</span>
            </label>
            <select id="yt-ds-primary" class="yt-ds-select"></select>
          </div>

          <div class="yt-ds-field">
            <label class="yt-ds-label" for="yt-ds-secondary">
              <span class="yt-ds-dot-tag"><span class="yt-ds-tag-dot yt-ds-dot-2"></span>Legenda 2 (baixo)</span>
            </label>
            <select id="yt-ds-secondary" class="yt-ds-select"></select>
          </div>

          <div class="yt-ds-tip yt-ds-subs-tip" role="note"></div>

          <div class="yt-ds-actions">
            <button type="button" class="yt-ds-btn-secondary yt-ds-swap">${ICON_SWAP_SVG}<span>Trocar ordem</span></button>
            <span class="yt-ds-shortcut-hint">Alt+D liga/desliga</span>
          </div>
        </div>

        <div class="yt-ds-tab-pane" id="yt-ds-pane-style" role="tabpanel" aria-labelledby="yt-ds-tab-style" data-pane="style" hidden>
          <div class="yt-ds-preview" aria-label="Prévia do estilo">
            <span class="yt-ds-preview-line is-primary">Hello, world!</span>
            <span class="yt-ds-preview-line is-secondary">Olá, mundo!</span>
          </div>

          <div class="yt-ds-style-grid">
            <div class="yt-ds-style-col yt-ds-group is-col-top">
              <div class="yt-ds-group-title">Texto</div>
              <div class="yt-ds-row-2 yt-ds-field">
                <div>
                  <label class="yt-ds-label" for="yt-ds-font">Fonte</label>
                  <select id="yt-ds-font" class="yt-ds-select">
                    <option value="roboto">Roboto</option>
                    <option value="sans">Sem serifa</option>
                    <option value="arial">Arial</option>
                    <option value="verdana">Verdana</option>
                    <option value="serif">Georgia</option>
                    <option value="mono">Monoespaçada</option>
                  </select>
                </div>
                <div>
                  <label class="yt-ds-label" for="yt-ds-weight">Peso</label>
                  <select id="yt-ds-weight" class="yt-ds-select">
                    <option value="400">Normal</option>
                    <option value="500">Médio</option>
                    <option value="700">Negrito</option>
                  </select>
                </div>
              </div>

              <div class="yt-ds-field">
                <label class="yt-ds-label" for="yt-ds-size1"><span class="yt-ds-size1-name">Tamanho 1</span><span class="yt-ds-label-val yt-ds-size1-val"></span></label>
                <input id="yt-ds-size1" type="range" class="yt-ds-range" min="12" max="60" step="1" />
              </div>

              <div class="yt-ds-field">
                <label class="yt-ds-label" for="yt-ds-size2"><span class="yt-ds-size2-name">Tamanho 2</span><span class="yt-ds-label-val yt-ds-size2-val"></span></label>
                <input id="yt-ds-size2" type="range" class="yt-ds-range" min="12" max="60" step="1" />
              </div>
            </div>

            <div class="yt-ds-style-col yt-ds-group is-col-top">
              <div class="yt-ds-group-title">Cores e leitura</div>
              <div class="yt-ds-field">
                <label class="yt-ds-label" for="yt-ds-color1"><span class="yt-ds-color1-name">Cor 1</span></label>
                <div class="yt-ds-color-row">
                  <input id="yt-ds-color1" type="color" class="yt-ds-color-input" />
                  ${buildSwatchesHtml(PRIMARY_SWATCHES, 'primary')}
                </div>
              </div>

              <div class="yt-ds-field">
                <label class="yt-ds-label" for="yt-ds-color2"><span class="yt-ds-color2-name">Cor 2</span></label>
                <div class="yt-ds-color-row">
                  <input id="yt-ds-color2" type="color" class="yt-ds-color-input" />
                  ${buildSwatchesHtml(SECONDARY_SWATCHES, 'secondary')}
                </div>
              </div>

              <div class="yt-ds-field">
                <label class="yt-ds-label" for="yt-ds-bg"><span>Fundo</span><span class="yt-ds-label-val yt-ds-bg-val"></span></label>
                <input id="yt-ds-bg" type="range" class="yt-ds-range" min="0" max="95" step="5" />
              </div>

              <div class="yt-ds-field">
                <label class="yt-ds-check-row" for="yt-ds-outline">
                  <span>Contorno preto</span>
                  <input id="yt-ds-outline" type="checkbox" />
                </label>
              </div>
            </div>
          </div>

          <div class="yt-ds-tip yt-ds-style-tip" role="note"></div>

          <div class="yt-ds-group">
            <div class="yt-ds-group-title">Posição</div>
            <div class="yt-ds-pos-row">
              <div>
                <label class="yt-ds-label" for="yt-ds-bottom"><span>Altura</span><span class="yt-ds-label-val yt-ds-bottom-val"></span></label>
                <input id="yt-ds-bottom" type="range" class="yt-ds-range" min="20" max="260" step="2" />
              </div>
              <div>
                <label class="yt-ds-label" for="yt-ds-gap"><span>Espaço</span><span class="yt-ds-label-val yt-ds-gap-val"></span></label>
                <input id="yt-ds-gap" type="range" class="yt-ds-range" min="0" max="16" step="1" />
              </div>
              <button type="button" class="yt-ds-btn-secondary yt-ds-reset" title="Restaurar estilo padrão">${ICON_RESET_SVG}<span>Restaurar</span></button>
            </div>
          </div>
        </div>

        <div class="yt-ds-footer" role="status" aria-live="polite">
          <div class="yt-ds-status-main">
            <span class="yt-ds-status-dot" aria-hidden="true"></span>
            <span class="yt-ds-status-text">Pronto</span>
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
          secondaryChoice: prefs.secondaryChoice
        };
        savePrefs();
        refreshPanelUI();

        clearTimeout(undoTimer);
        setStatus('Estilo restaurado para o padrão.', 'idle', 'Desfazer', () => {
          if (!undoStyleSnapshot) return;
          prefs = { ...undoStyleSnapshot };
          undoStyleSnapshot = null;
          clearTimeout(undoTimer);
          savePrefs();
          refreshPanelUI();
          setStatus('Estilo anterior restaurado.', 'ok');
        });

        undoTimer = setTimeout(() => {
          undoStyleSnapshot = null;
          if (statusActionBtnEl && statusActionBtnEl.textContent === 'Desfazer') {
            const activeCount = (slotHasContent(slots.primary) ? 1 : 0) + (slotHasContent(slots.secondary) ? 1 : 0);
            if (activeCount === 2) setStatus('2 legendas ativas', 'ok');
            else if (activeCount === 1) setStatus('1 legenda ativa', 'ok');
            else setStatus('Pronto', 'idle');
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

  // Keyboard shortcut: Alt+D toggles dual subtitles on/off
  document.addEventListener('keydown', (e) => {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key.toLowerCase() !== 'd') return;
    const tag = e.target?.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) return;

    e.preventDefault();
    prefs.enabled = !prefs.enabled;
    savePrefs();
    refreshPanelUI();
    reloadActiveCues();
  });

  async function handleNavigation() {
    const vid = getVideoIdFromUrl();
    if (!vid) {
      currentVideoId = null;
      slots.primary = makeEmptySlot();
      slots.secondary = makeEmptySlot();
      applyVisualStyles();
      return;
    }

    if (vid === currentVideoId && currentData.tracks?.length) {
      ensureUI();
      refreshPanelUI();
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
      if (ensureUI()) break;
      await new Promise((r) => setTimeout(r, 300));
    }

    setStatus('Lendo legendas do vídeo...', 'loading');
    currentData = await fetchTracksWithRetry(vid);
    ensureUI();
    refreshPanelUI();
    await reloadActiveCues();
  }

  async function init() {
    await loadPrefs();

    if (chrome?.storage?.onChanged) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local' || !changes[STORAGE_KEY]) return;
        const next = mergePrefs(changes[STORAGE_KEY].newValue);
        if (JSON.stringify(next) === JSON.stringify(prefs)) return;
        const needReload =
          next.enabled !== prefs.enabled ||
          next.primaryChoice !== prefs.primaryChoice ||
          next.secondaryChoice !== prefs.secondaryChoice;
        prefs = next;
        refreshPanelUI();
        if (needReload) reloadActiveCues();
      });
    }

    window.addEventListener('message', (event) => {
      if (event.source !== window || !event.data) return;
      if (event.data.type !== TOKEN_EVENT_TYPE) return;
      if (!prefs.enabled || !currentVideoId) return;
      if (event.data.videoId && event.data.videoId !== currentVideoId) return;

      currentData.hasPot = true;
      const now = Date.now();
      const missingAny =
        (prefs.primaryChoice !== 'none' && !slotHasContent(slots.primary)) ||
        (prefs.secondaryChoice !== 'none' && !slotHasContent(slots.secondary));

      if (missingAny && now - lastTokenRetryAt > 1500) {
        lastTokenRetryAt = now;
        reloadActiveCues(false);
      }
    });

    window.addEventListener('yt-navigate-finish', () => {
      handleNavigation();
    });
    handleNavigation();

    if (!rafId) {
      rafId = requestAnimationFrame(updateSubtitleFrame);
    }
  }

  init();
})();
