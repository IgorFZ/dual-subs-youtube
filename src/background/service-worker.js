'use strict';

let activeRequests = 0;
const MAX_CONCURRENT = 2;
const MAX_BATCH_ITEMS = 32;
const MAX_ITEM_CHARS = 500;
const MAX_TOTAL_CHARS = 4000;
const FETCH_TIMEOUT_MS = 8000;
const LANG_RE = /^(auto|[a-z]{2,3}(-[a-zA-Z0-9]{2,4})?)$/;

const queue = [];

function runNext() {
  if (activeRequests >= MAX_CONCURRENT || !queue.length) return;
  const task = queue.shift();
  activeRequests++;
  task()
    .catch(() => {})
    .finally(() => {
      activeRequests--;
      runNext();
    });
}

function enqueue(fn) {
  return new Promise((resolve, reject) => {
    queue.push(async () => {
      try {
        resolve(await fn());
      } catch (err) {
        reject(err);
      }
    });
    runNext();
  });
}

function isAllowedSender(sender) {
  if (!sender || sender.id !== chrome.runtime.id) return false;
  const urlStr = sender.tab?.url || sender.url || '';
  try {
    const u = new URL(urlStr);
    return u.protocol === 'https:' && u.hostname === 'www.youtube.com';
  } catch (_) {
    return false;
  }
}

function normalizeTranslateLang(code) {
  if (!code || typeof code !== 'string') return 'auto';
  const lower = code.toLowerCase();
  if (lower === 'zh-hans') return 'zh-CN';
  if (lower === 'zh-hant') return 'zh-TW';
  if (lower === 'iw') return 'he';
  return LANG_RE.test(code) ? code : 'auto';
}

async function translateRawText(text, sourceLang, targetLang) {
  const sl = normalizeTranslateLang(sourceLang);
  const tl = normalizeTranslateLang(targetLang);
  if (tl === 'auto') throw new Error('invalid_lang');

  const params = new URLSearchParams({
    client: 'gtx',
    sl,
    tl,
    dt: 't',
    q: text
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const url = `https://translate.googleapis.com/translate_a/single?${params.toString()}`;
    const res = await fetch(url, {
      method: 'GET',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: controller.signal
    });

    if (res.status === 429) {
      throw new Error('rate_limit');
    }
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const ct = res.headers.get('content-type') || '';
    const bodyText = await res.text();
    if (!ct.includes('json') && bodyText.trim().startsWith('<')) {
      throw new Error('rate_limit');
    }

    const data = JSON.parse(bodyText);
    if (!Array.isArray(data) || !Array.isArray(data[0])) {
      throw new Error('bad_response');
    }

    return data[0].map((part) => (Array.isArray(part) ? part[0] || '' : '')).join('');
  } finally {
    clearTimeout(timer);
  }
}

async function translateBatch(texts, sourceLang, targetLang) {
  if (!Array.isArray(texts) || !texts.length) return { ok: true, translations: [] };
  if (texts.length > MAX_BATCH_ITEMS) {
    throw new Error('batch_too_large');
  }

  const sanitized = texts.map((t) =>
    String(t || '')
      .replace(/\s*\n+\s*/g, ' ')
      .trim()
      .slice(0, MAX_ITEM_CHARS)
  );

  const joined = sanitized.join('\n');
  if (joined.length > MAX_TOTAL_CHARS) {
    throw new Error('payload_too_large');
  }

  if (joined.length <= 1800) {
    const translatedJoined = await enqueue(() => translateRawText(joined, sourceLang, targetLang));
    const lines = translatedJoined.split('\n');
    if (lines.length === sanitized.length) {
      return { ok: true, translations: lines.map((l) => l.trim()) };
    }
  }

  const results = new Array(sanitized.length).fill(null);
  let successCount = 0;
  let sawRateLimit = false;
  const chunkSize = 4;

  for (let i = 0; i < sanitized.length; i += chunkSize) {
    const slice = sanitized.slice(i, i + chunkSize);
    const translatedSlice = await Promise.all(
      slice.map((item) => {
        if (!item) return Promise.resolve('');
        return enqueue(() => translateRawText(item, sourceLang, targetLang)).catch((err) => {
          if (String(err?.message || '').includes('rate_limit')) sawRateLimit = true;
          return null;
        });
      })
    );
    for (let j = 0; j < translatedSlice.length; j++) {
      if (typeof translatedSlice[j] === 'string') {
        results[i + j] = translatedSlice[j].trim();
        successCount++;
      }
    }
    if (sawRateLimit && successCount === 0) break;
  }

  if (successCount === 0) {
    throw new Error(sawRateLimit ? 'rate_limit' : 'translate_failed');
  }

  return { ok: true, translations: results, partial: successCount < sanitized.length };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.type !== 'TRANSLATE_BATCH') return false;
  if (!isAllowedSender(sender)) {
    sendResponse({ ok: false, error: 'forbidden' });
    return false;
  }

  const sourceLang = typeof message.sourceLang === 'string' ? message.sourceLang : 'auto';
  const targetLang = typeof message.targetLang === 'string' ? message.targetLang : '';
  if (!LANG_RE.test(sourceLang) || !LANG_RE.test(targetLang) || targetLang === 'auto') {
    sendResponse({ ok: false, error: 'invalid_lang' });
    return false;
  }

  translateBatch(message.texts, sourceLang, targetLang)
    .then((result) => {
      sendResponse(result);
    })
    .catch((err) => {
      sendResponse({ ok: false, error: String(err?.message || 'translate_failed') });
    });

  return true;
});
