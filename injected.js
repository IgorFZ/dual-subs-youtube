(() => {
  'use strict';

  const REQ_TYPE = 'YT_DUAL_SUBS_REQUEST_TRACKS';
  const RES_TYPE = 'YT_DUAL_SUBS_TRACKS_DATA';
  const FETCH_REQ_TYPE = 'YT_DUAL_SUBS_FETCH_TEXT';
  const FETCH_RES_TYPE = 'YT_DUAL_SUBS_FETCH_TEXT_RESULT';
  const TOKEN_EVENT_TYPE = 'YT_DUAL_SUBS_TOKEN_CAPTURED';
  const TRIGGER_REQ_TYPE = 'YT_DUAL_SUBS_TRIGGER_NATIVE';

  const ALLOWED_FMTS = new Set(['', 'json3', 'srv3', 'vtt']);
  const AUTH_PARAM_KEYS = [
    'pot',
    'potc',
    'c',
    'cver',
    'cplayer',
    'cbr',
    'cbrver',
    'cos',
    'cosver',
    'cplatform',
    'cbrand',
    'xorb',
    'xobt',
    'xovt',
    'hl'
  ];

  // Avoid leaking a mutable global flag that page scripts could pre-set
  const INSTALL_SYMBOL = Symbol.for('yt.dual.subs.injected.v1');
  if (window[INSTALL_SYMBOL]) return;
  try {
    Object.defineProperty(window, INSTALL_SYMBOL, { value: true, enumerable: false, configurable: false });
  } catch (_) {
    return;
  }

  const originalFetch = window.fetch.bind(window);
  const originalXhrOpen = XMLHttpRequest.prototype.open;
  const originalXhrSend = XMLHttpRequest.prototype.send;
  const xhrUrls = new WeakMap();

  const capturedByVideo = new Map();
  const capturedResponses = new Map();
  const lastTriggerByVideo = new Map();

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

  function postSameOrigin(message) {
    window.postMessage(message, window.location.origin);
  }

  function buildTrackKey(urlStr) {
    if (!isValidTimedtextUrl(urlStr)) return null;
    try {
      const u = new URL(urlStr, window.location.origin);
      const v = u.searchParams.get('v') || '';
      if (!v) return null;
      const lang = (u.searchParams.get('lang') || '').toLowerCase();
      const kind = (u.searchParams.get('kind') || '').toLowerCase();
      const tlang = (u.searchParams.get('tlang') || '').toLowerCase();
      const name = u.searchParams.get('name') || '';
      return `${v}|${lang}|${kind}|${name}|${tlang}`;
    } catch (_) {
      return null;
    }
  }

  function recordCapturedUrl(urlStr, notify = true) {
    if (!isValidTimedtextUrl(urlStr)) return;
    try {
      const u = new URL(urlStr, window.location.origin);
      const v = u.searchParams.get('v');
      if (!v) return;

      const hasPot = Boolean(u.searchParams.get('pot'));
      const prev = capturedByVideo.get(v);
      if (prev && prev.hasPot && !hasPot) return;

      const authParams = {};
      for (const k of AUTH_PARAM_KEYS) {
        const val = u.searchParams.get(k);
        if (val !== null) authParams[k] = val;
      }

      const isNewToken = hasPot && (!prev || !prev.hasPot || prev.authParams.pot !== authParams.pot);

      capturedByVideo.set(v, {
        url: u.toString(),
        lang: (u.searchParams.get('lang') || '').toLowerCase(),
        kind: (u.searchParams.get('kind') || '').toLowerCase(),
        name: u.searchParams.get('name') || '',
        hasPot,
        authParams,
        timestamp: Date.now()
      });

      if (notify && isNewToken) {
        postSameOrigin({ type: TOKEN_EVENT_TYPE, videoId: v, hasPot: true });
      }
    } catch (_) {}
  }

  function recordCapturedResponse(urlStr, text, status) {
    if (!text || !text.trim() || !isValidTimedtextUrl(urlStr)) return;
    const key = buildTrackKey(urlStr);
    if (!key) return;
    capturedResponses.set(key, {
      text,
      status: status || 200,
      url: urlStr,
      timestamp: Date.now()
    });
    if (capturedResponses.size > 40) {
      const oldestKey = capturedResponses.keys().next().value;
      if (oldestKey) capturedResponses.delete(oldestKey);
    }
  }

  function scanPerformanceEntries(videoId) {
    if (!videoId) return;
    try {
      const entries = performance.getEntriesByType('resource');
      for (let i = entries.length - 1; i >= 0; i--) {
        const name = entries[i]?.name || '';
        if (!isValidTimedtextUrl(name)) continue;
        const u = new URL(name, window.location.origin);
        if (u.searchParams.get('v') !== videoId) continue;
        recordCapturedUrl(name, false);
        const cap = capturedByVideo.get(videoId);
        if (cap && cap.hasPot) break;
      }
    } catch (_) {}
  }

  window.fetch = async function (...args) {
    let urlString = '';
    try {
      const resource = args[0];
      if (typeof resource === 'string') urlString = resource;
      else if (resource instanceof URL) urlString = resource.toString();
      else if (resource && typeof resource.url === 'string') urlString = resource.url;

      if (urlString && isValidTimedtextUrl(urlString)) {
        recordCapturedUrl(urlString, true);
      }
    } catch (_) {}

    const response = await originalFetch(...args);

    try {
      if (urlString && isValidTimedtextUrl(urlString) && response.ok) {
        const clone = response.clone();
        clone.text().then((txt) => {
          recordCapturedResponse(urlString, txt, response.status);
          recordCapturedUrl(urlString, true);
        }).catch(() => {});
      }
    } catch (_) {}

    return response;
  };

  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    try {
      const urlString = typeof url === 'string' ? url : String(url || '');
      if (isValidTimedtextUrl(urlString)) {
        xhrUrls.set(this, urlString);
        recordCapturedUrl(urlString, true);
      } else {
        xhrUrls.delete(this);
      }
    } catch (_) {}
    return originalXhrOpen.call(this, method, url, ...rest);
  };

  XMLHttpRequest.prototype.send = function (...args) {
    try {
      const urlString = xhrUrls.get(this);
      if (urlString) {
        this.addEventListener('load', () => {
          try {
            if (this.status >= 200 && this.status < 300) {
              if (!this.responseType || this.responseType === 'text') {
                recordCapturedResponse(urlString, this.responseText, this.status);
              }
              recordCapturedUrl(urlString, true);
            }
          } catch (_) {}
        }, { once: true });
      }
    } catch (_) {}
    return originalXhrSend.apply(this, args);
  };

  function getVideoIdFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const v = params.get('v');
    if (v) return v;
    const match = window.location.pathname.match(/\/embed\/([^/?]+)/);
    return match ? match[1] : null;
  }

  function extractCaptionData() {
    const urlVideoId = getVideoIdFromUrl();
    const player = document.getElementById('movie_player');
    let playerResponse = null;

    if (player && typeof player.getPlayerResponse === 'function') {
      try {
        playerResponse = player.getPlayerResponse();
      } catch (_) {
        playerResponse = null;
      }
    }

    if (!playerResponse && window.ytInitialPlayerResponse) {
      playerResponse = window.ytInitialPlayerResponse;
    }

    const respVideoId = playerResponse?.videoDetails?.videoId || null;

    if (urlVideoId && respVideoId && urlVideoId !== respVideoId) {
      return {
        videoId: urlVideoId,
        ready: false,
        tracks: [],
        translationLanguages: [],
        hasPot: false
      };
    }

    const finalVid = respVideoId || urlVideoId;
    if (finalVid) scanPerformanceEntries(finalVid);

    const renderer = playerResponse?.captions?.playerCaptionsTracklistRenderer;
    const rawTracks = Array.isArray(renderer?.captionTracks) ? renderer.captionTracks : [];
    const rawLangs = Array.isArray(renderer?.translationLanguages) ? renderer.translationLanguages : [];

    const tracks = rawTracks
      .filter((t) => typeof t?.baseUrl === 'string' && isValidTimedtextUrl(t.baseUrl))
      .map((t) => ({
        baseUrl: t.baseUrl,
        languageCode: typeof t.languageCode === 'string' ? t.languageCode : '',
        vssId: typeof t.vssId === 'string' ? t.vssId : '',
        kind: typeof t.kind === 'string' ? t.kind : '',
        isTranslatable: Boolean(t.isTranslatable),
        name:
          t.name?.simpleText ||
          (Array.isArray(t.name?.runs) ? t.name.runs.map((r) => r.text || '').join('') : '') ||
          t.languageCode ||
          'Subtitles'
      }));

    const translationLanguages = rawLangs
      .map((l) => ({
        languageCode: typeof l.languageCode === 'string' ? l.languageCode : '',
        name:
          l.languageName?.simpleText ||
          (Array.isArray(l.languageName?.runs) ? l.languageName.runs.map((r) => r.text || '').join('') : '') ||
          l.languageCode ||
          ''
      }))
      .filter((l) => l.languageCode && l.name);

    const cap = finalVid ? capturedByVideo.get(finalVid) : null;

    return {
      videoId: finalVid,
      ready: true,
      tracks,
      translationLanguages,
      hasPot: Boolean(cap && cap.hasPot)
    };
  }

  function buildAuthenticatedCandidates(rawUrl, fmt) {
    if (!isValidTimedtextUrl(rawUrl)) return [];
    const candidates = [];
    const target = new URL(rawUrl, window.location.origin);
    const v = target.searchParams.get('v') || getVideoIdFromUrl();
    const targetLang = (target.searchParams.get('lang') || '').toLowerCase();
    const targetKind = (target.searchParams.get('kind') || '').toLowerCase();
    const targetName = target.searchParams.get('name') || '';
    const targetTlang = target.searchParams.get('tlang') || '';

    if (v) scanPerformanceEntries(v);
    const cap = v ? capturedByVideo.get(v) : null;

    if (cap && cap.url && isValidTimedtextUrl(cap.url)) {
      const sameSource =
        cap.lang === targetLang &&
        cap.kind === targetKind &&
        cap.name === targetName;

      if (sameSource) {
        const cloned = new URL(cap.url, window.location.origin);
        if (targetTlang) cloned.searchParams.set('tlang', targetTlang);
        else cloned.searchParams.delete('tlang');
        if (fmt) cloned.searchParams.set('fmt', fmt);
        else cloned.searchParams.delete('fmt');
        candidates.push(cloned.toString());
      }
    }

    if (cap && cap.authParams && Object.keys(cap.authParams).length) {
      const enriched = new URL(target.toString());
      for (const [k, val] of Object.entries(cap.authParams)) {
        if (!enriched.searchParams.has(k) || k === 'pot' || k === 'potc') {
          enriched.searchParams.set(k, val);
        }
      }
      if (fmt) enriched.searchParams.set('fmt', fmt);
      else enriched.searchParams.delete('fmt');
      candidates.push(enriched.toString());
    }

    const plain = new URL(target.toString());
    if (fmt) plain.searchParams.set('fmt', fmt);
    else plain.searchParams.delete('fmt');
    candidates.push(plain.toString());

    return [...new Set(candidates)].filter(isValidTimedtextUrl);
  }

  async function triggerNativeCaptions(videoId, preferredTrack) {
    if (typeof videoId !== 'string' || !videoId) return { ok: false, hasPot: false };
    scanPerformanceEntries(videoId);
    const existing = capturedByVideo.get(videoId);
    if (existing && existing.hasPot) {
      return { ok: true, hasPot: true };
    }

    // Rate-limit programmatic toggling to prevent spam from page scripts
    const now = Date.now();
    const prev = lastTriggerByVideo.get(videoId) || 0;
    if (now - prev < 4000) {
      return { ok: false, hasPot: false };
    }
    lastTriggerByVideo.set(videoId, now);

    const player = document.getElementById('movie_player');
    if (!player) return { ok: false, hasPot: false };

    try {
      if (typeof player.loadModule === 'function') {
        player.loadModule('captions');
      }

      if (typeof player.setOption === 'function') {
        let currentTrack = null;
        try {
          currentTrack = player.getOption('captions', 'track');
        } catch (_) {}

        const hasValidCurrent = Boolean(currentTrack && currentTrack.languageCode);
        if (hasValidCurrent) {
          player.setOption('captions', 'track', {});
          await new Promise((r) => setTimeout(r, 80));
          player.setOption('captions', 'track', currentTrack);
        } else if (preferredTrack && typeof preferredTrack.languageCode === 'string') {
          player.setOption('captions', 'track', {
            languageCode: preferredTrack.languageCode,
            ...(preferredTrack.kind ? { kind: preferredTrack.kind } : {})
          });
        }
      }
    } catch (_) {}

    for (let i = 0; i < 10; i++) {
      scanPerformanceEntries(videoId);
      const cap = capturedByVideo.get(videoId);
      if (cap && cap.hasPot) return { ok: true, hasPot: true };
      await new Promise((r) => setTimeout(r, 250));
    }

    return { ok: false, hasPot: false };
  }

  async function handleFetchText(rawUrl, rawFmt) {
    if (typeof rawUrl !== 'string' || !isValidTimedtextUrl(rawUrl)) {
      return { ok: false, status: 400, text: '', error: 'Invalid URL' };
    }

    const fmt = typeof rawFmt === 'string' && ALLOWED_FMTS.has(rawFmt) ? rawFmt : 'json3';
    const key = buildTrackKey(rawUrl);

    if (key && capturedResponses.has(key)) {
      const hit = capturedResponses.get(key);
      if (hit.text && hit.text.trim()) {
        return { ok: true, status: hit.status, text: hit.text, source: 'cache' };
      }
    }

    let candidates = [];
    try {
      candidates = buildAuthenticatedCandidates(rawUrl, fmt);
    } catch (_) {
      return { ok: false, status: 400, text: '', error: 'Invalid URL' };
    }

    let lastStatus = 0;
    let lastError = '';

    for (const candidateUrl of candidates) {
      try {
        const res = await originalFetch(candidateUrl, { credentials: 'same-origin' });
        lastStatus = res.status;
        if (res.ok) {
          const text = await res.text();
          if (text && text.trim()) {
            recordCapturedResponse(rawUrl, text, res.status);
            return { ok: true, status: res.status, text, source: 'fetch' };
          }
        } else if (res.status === 429) {
          return { ok: false, status: 429, text: '', error: 'HTTP 429' };
        }
      } catch (err) {
        lastError = String(err || 'fetch error');
      }
    }

    let cap = null;
    try {
      const v = new URL(rawUrl, window.location.origin).searchParams.get('v');
      cap = v ? capturedByVideo.get(v) : null;
    } catch (_) {}

    return {
      ok: false,
      status: lastStatus,
      text: '',
      hasPot: Boolean(cap && cap.hasPot),
      error: lastError || (lastStatus === 200 ? 'empty token' : `HTTP ${lastStatus}`)
    };
  }

  window.addEventListener('message', async (event) => {
    if (event.source !== window || event.origin !== window.location.origin || !event.data) return;

    if (event.data.type === REQ_TYPE) {
      const payload = extractCaptionData();
      postSameOrigin({
        type: RES_TYPE,
        requestId: event.data.requestId,
        payload
      });
      return;
    }

    if (event.data.type === TRIGGER_REQ_TYPE) {
      const result = await triggerNativeCaptions(event.data.videoId, event.data.track || null);
      postSameOrigin({
        type: TRIGGER_REQ_TYPE + '_RESULT',
        requestId: event.data.requestId,
        ...result
      });
      return;
    }

    if (event.data.type === FETCH_REQ_TYPE && typeof event.data.url === 'string') {
      const result = await handleFetchText(event.data.url, event.data.fmt ?? 'json3');
      postSameOrigin({
        type: FETCH_RES_TYPE,
        requestId: event.data.requestId,
        ...result
      });
    }
  });
})();
