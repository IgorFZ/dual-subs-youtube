'use strict';

// Simple sequential-friendly queue limit so two simultaneous translated tracks
// don't burst Google Translate at the exact same millisecond.
let activeRequests = 0;
const MAX_CONCURRENT = 2;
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

function normalizeTranslateLang(code) {
  if (!code) return 'auto';
  const lower = code.toLowerCase();
  if (lower === 'zh-hans') return 'zh-CN';
  if (lower === 'zh-hant') return 'zh-TW';
  if (lower === 'iw') return 'he';
  return code;
}

async function translateRawText(text, sourceLang, targetLang) {
  const sl = normalizeTranslateLang(sourceLang);
  const tl = normalizeTranslateLang(targetLang);
  const params = new URLSearchParams({
    client: 'gtx',
    sl,
    tl,
    dt: 't',
    q: text
  });

  const url = `https://translate.googleapis.com/translate_a/single?${params.toString()}`;
  const res = await fetch(url, { method: 'GET' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  const data = await res.json();
  if (!Array.isArray(data) || !Array.isArray(data[0])) {
    throw new Error('Formato inesperado');
  }

  return data[0].map((part) => (Array.isArray(part) ? part[0] || '' : '')).join('');
}

async function translateBatch(texts, sourceLang, targetLang) {
  if (!Array.isArray(texts) || !texts.length) return [];

  const sanitized = texts.map((t) => String(t || '').replace(/\s*\n+\s*/g, ' ').trim());
  const joined = sanitized.join('\n');

  if (joined.length <= 1800) {
    const translatedJoined = await enqueue(() => translateRawText(joined, sourceLang, targetLang));
    const lines = translatedJoined.split('\n');
    if (lines.length === sanitized.length) {
      return lines.map((l) => l.trim());
    }
  }

  // Fallback: translate item-by-item in small chunks to guarantee 1:1 cue alignment
  const results = new Array(sanitized.length).fill('');
  const chunkSize = 4;
  for (let i = 0; i < sanitized.length; i += chunkSize) {
    const slice = sanitized.slice(i, i + chunkSize);
    const translatedSlice = await Promise.all(
      slice.map((item) =>
        item
          ? enqueue(() => translateRawText(item, sourceLang, targetLang)).catch(() => '')
          : Promise.resolve('')
      )
    );
    for (let j = 0; j < translatedSlice.length; j++) {
      results[i + j] = translatedSlice[j].trim();
    }
  }
  return results;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || message.type !== 'TRANSLATE_BATCH') return false;

  translateBatch(message.texts, message.sourceLang || 'auto', message.targetLang || 'pt')
    .then((translations) => {
      sendResponse({ ok: true, translations });
    })
    .catch((err) => {
      sendResponse({ ok: false, error: String(err?.message || err || 'Erro ao traduzir') });
    });

  return true;
});
