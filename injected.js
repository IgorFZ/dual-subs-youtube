(() => {
  'use strict';

  if (window.__ytDualSubsInjected) return;
  window.__ytDualSubsInjected = true;

  const REQ_TYPE = 'YT_DUAL_SUBS_REQUEST_TRACKS';
  const RES_TYPE = 'YT_DUAL_SUBS_TRACKS_DATA';
  const FETCH_REQ_TYPE = 'YT_DUAL_SUBS_FETCH_TEXT';
  const FETCH_RES_TYPE = 'YT_DUAL_SUBS_FETCH_TEXT_RESULT';
  const TOKEN_EVENT_TYPE = 'YT_DUAL_SUBS_TOKEN_CAPTURED';
  const TRIGGER_REQ_TYPE = 'YT_DUAL_SUBS_TRIGGER_NATIVE';

  const TIMEDTEXT_PATH = '/api/timedtext';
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

  // Keep references to unpatched browser APIs to avoid recursive interception
  const originalFetch = window.fetch.bind(window);
  const originalXhrOpen = XMLHttpRequest.prototype.open;
  const originalXhrSend = XMLHttpRequest.prototype.send;

  // Map<videoId, { url, params, timestamp }>
  const capturedByVideo = new Map();
  // Map<signatureKey, { text, status, url, timestamp }>
  const capturedResponses = new Map();

  function buildTrackKey(urlStr) {
    try {
      const u = new URL(urlStr, window.location.origin);
      if (!u.pathname.includes(TIMEDTEXT_PATH)) return null;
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
    try {
      const u = new URL(urlStr, window.location.origin);
      if (!u.pathname.includes(TIMEDTEXT_PATH)) return;
      const v = u.searchParams.get('v');
      if (!v) return;

      const hasPot = Boolean(u.searchParams.get('pot'));
      const prev = capturedByVideo.get(v);

      // Prefer a URL that contains a valid PO token (`pot`)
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
        window.postMessage(
          { type: TOKEN_EVENT_TYPE, videoId: v, hasPot: true },
          '*'
        );
      }
    } catch (_) {
      // Ignore malformed URLs
    }
  }

  function recordCapturedResponse(urlStr, text, status) {
    if (!text || !text.trim()) return;
    const key = buildTrackKey(urlStr);
    if (!key) return;
    capturedResponses.set(key, {
      text,
      status: status || 200,
      url: urlStr,
      timestamp: Date.now()
    });
    // Trim cache lightly
    if (capturedResponses.size > 40) {
      const oldestKey = capturedResponses.keys().next().value;
      if (oldestKey) capturedResponses.delete(oldestKey);
    }
  }

  function scanPerformanceEntries(videoId) {
    try {
      const entries = performance.getEntriesByType('resource');
      for (let i = entries.length - 1; i >= 0; i--) {
        const name = entries[i]?.name || '';
        if (!name.includes(TIMEDTEXT_PATH)) continue;
        if (videoId && !name.includes(`v=${videoId}`)) continue;
        recordCapturedUrl(name, false);
        const cap = capturedByVideo.get(videoId);
        if (cap && cap.hasPot) break;
      }
    } catch (_) {
      // Ignore if Performance API unavailable
    }
  }

  // Hook window.fetch early (document_start)
  window.fetch = async function (...args) {
    let urlString = '';
    try {
      const resource = args[0];
      if (typeof resource === 'string') urlString = resource;
      else if (resource instanceof URL) urlString = resource.toString();
      else if (resource && typeof resource.url === 'string') urlString = resource.url;

      if (urlString && urlString.includes(TIMEDTEXT_PATH)) {
        recordCapturedUrl(urlString, true);
      }
    } catch (_) {}

    const response = await originalFetch(...args);

    try {
      if (urlString && urlString.includes(TIMEDTEXT_PATH) && response.ok) {
        const clone = response.clone();
        clone.text().then((txt) => {
          recordCapturedResponse(urlString, txt, response.status);
          recordCapturedUrl(urlString, true);
        }).catch(() => {});
      }
    } catch (_) {}

    return response;
  };

  // Hook XMLHttpRequest early (YouTube player mostly uses XHR for timedtext)
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    try {
      const urlString = typeof url === 'string' ? url : String(url || '');
      this.__ytDsUrl = urlString;
      if (urlString.includes(TIMEDTEXT_PATH)) {
        recordCapturedUrl(urlString, true);
      }
    } catch (_) {}
    return originalXhrOpen.call(this, method, url, ...rest);
  };

  XMLHttpRequest.prototype.send = function (...args) {
    try {
      const urlString = this.__ytDsUrl || '';
      if (urlString.includes(TIMEDTEXT_PATH)) {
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
    const match = window.location.pathname.match(/\/(?:shorts|embed)\/([^/?]+)/);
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

    // Avoid returning stale playerResponse data right after SPA navigation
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

    const tracks = rawTracks.map((t) => ({
      baseUrl: t.baseUrl || '',
      languageCode: t.languageCode || '',
      vssId: t.vssId || '',
      kind: t.kind || '',
      nameParam: '',
      isTranslatable: Boolean(t.isTranslatable),
      name:
        t.name?.simpleText ||
        (Array.isArray(t.name?.runs) ? t.name.runs.map((r) => r.text).join('') : '') ||
        t.languageCode ||
        'Legenda'
    }));

    const translationLanguages = rawLangs.map((l) => ({
      languageCode: l.languageCode || '',
      name:
        l.languageName?.simpleText ||
        (Array.isArray(l.languageName?.runs) ? l.languageName.runs.map((r) => r.text).join('') : '') ||
        l.languageCode ||
        ''
    })).filter((l) => l.languageCode && l.name);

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
    const candidates = [];
    const target = new URL(rawUrl, window.location.origin);
    const v = target.searchParams.get('v') || getVideoIdFromUrl();
    const targetLang = (target.searchParams.get('lang') || '').toLowerCase();
    const targetKind = (target.searchParams.get('kind') || '').toLowerCase();
    const targetName = target.searchParams.get('name') || '';
    const targetTlang = target.searchParams.get('tlang') || '';

    if (v) scanPerformanceEntries(v);
    const cap = v ? capturedByVideo.get(v) : null;

    // 1. Best case: same source track as captured native URL (preserves signature + pot + client params)
    if (cap && cap.url) {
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

    // 2. Track's baseUrl enriched with captured PO token & client context params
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

    // 3. Raw baseUrl as fallback (works on videos without exp=xpe / pot enforcement)
    const plain = new URL(target.toString());
    if (fmt) plain.searchParams.set('fmt', fmt);
    else plain.searchParams.delete('fmt');
    candidates.push(plain.toString());

    return [...new Set(candidates)];
  }

  async function triggerNativeCaptions(videoId, preferredTrack) {
    if (videoId) scanPerformanceEntries(videoId);
    const existing = videoId ? capturedByVideo.get(videoId) : null;
    if (existing && existing.hasPot) {
      return { ok: true, hasPot: true };
    }

    const player = document.getElementById('movie_player');
    if (!player) return { ok: false, hasPot: false };

    try {
      if (typeof player.loadModule === 'function') {
        player.loadModule('captions');
      }

      if (typeof player.setOption === 'function') {
        // Read current native track (empty object if CC is off)
        let currentTrack = null;
        try {
          currentTrack = player.getOption('captions', 'track');
        } catch (_) {}

        const matchesCurrent =
          currentTrack &&
          currentTrack.languageCode &&
          (!preferredTrack ||
            (currentTrack.languageCode === preferredTrack.languageCode &&
              (currentTrack.kind || '') === (preferredTrack.kind || '')));

        const desired = matchesCurrent
          ? currentTrack
          : preferredTrack
            ? {
                languageCode: preferredTrack.languageCode,
                ...(preferredTrack.kind ? { kind: preferredTrack.kind } : {})
              }
            : currentTrack && currentTrack.languageCode
              ? currentTrack
              : null;

        if (desired) {
          // Force player to re-issue /api/timedtext so our hook captures the PO token
          player.setOption('captions', 'track', {});
          await new Promise((r) => setTimeout(r, 80));
          player.setOption('captions', 'track', desired);
        } else if (typeof player.toggleSubtitles === 'function') {
          player.toggleSubtitles();
          await new Promise((r) => setTimeout(r, 120));
        }
      }
    } catch (_) {}

    // Wait up to 2.5s for the intercepted /api/timedtext request with pot
    for (let i = 0; i < 10; i++) {
      if (videoId) scanPerformanceEntries(videoId);
      const cap = videoId ? capturedByVideo.get(videoId) : null;
      if (cap && cap.hasPot) return { ok: true, hasPot: true };
      await new Promise((r) => setTimeout(r, 250));
    }

    return { ok: false, hasPot: false };
  }

  async function handleFetchText(rawUrl, fmt) {
    const key = buildTrackKey(rawUrl);

    // Return already-captured native player response immediately (zero extra network call)
    if (key && capturedResponses.has(key)) {
      const hit = capturedResponses.get(key);
      // Prefer json3 if caller asked for it or accept cached text (content.js parses both json3 and XML)
      if (hit.text && hit.text.trim()) {
        return { ok: true, status: hit.status, text: hit.text, source: 'cache' };
      }
    }

    const candidates = buildAuthenticatedCandidates(rawUrl, fmt);
    let lastStatus = 0;
    let lastError = '';

    for (const candidateUrl of candidates) {
      try {
        const res = await originalFetch(candidateUrl, { credentials: 'include' });
        lastStatus = res.status;
        if (res.ok) {
          const text = await res.text();
          if (text && text.trim()) {
            recordCapturedResponse(rawUrl, text, res.status);
            return { ok: true, status: res.status, text, source: 'fetch' };
          }
        } else if (res.status === 429) {
          return { ok: false, status: 429, text: '', error: 'HTTP 429 (rate limit)' };
        }
      } catch (err) {
        lastError = String(err || 'fetch error');
      }
    }

    const v = (() => {
      try { return new URL(rawUrl, window.location.origin).searchParams.get('v'); } catch (_) { return null; }
    })();
    const cap = v ? capturedByVideo.get(v) : null;

    return {
      ok: false,
      status: lastStatus,
      text: '',
      hasPot: Boolean(cap && cap.hasPot),
      error: lastError || (lastStatus === 200 ? 'Resposta vazia (sem token PO)' : `HTTP ${lastStatus}`)
    };
  }

  window.addEventListener('message', async (event) => {
    if (event.source !== window || !event.data) return;

    if (event.data.type === REQ_TYPE) {
      const payload = extractCaptionData();
      window.postMessage(
        {
          type: RES_TYPE,
          requestId: event.data.requestId,
          payload
        },
        '*'
      );
      return;
    }

    if (event.data.type === TRIGGER_REQ_TYPE) {
      const result = await triggerNativeCaptions(event.data.videoId, event.data.track || null);
      window.postMessage(
        {
          type: TRIGGER_REQ_TYPE + '_RESULT',
          requestId: event.data.requestId,
          ...result
        },
        '*'
      );
      return;
    }

    if (event.data.type === FETCH_REQ_TYPE && event.data.url) {
      const result = await handleFetchText(event.data.url, event.data.fmt ?? 'json3');
      window.postMessage(
        {
          type: FETCH_RES_TYPE,
          requestId: event.data.requestId,
          ...result
        },
        '*'
      );
    }
  });
})();
