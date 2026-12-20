import assert from 'node:assert/strict';
import { mock } from 'node:test';

// --- Minimal in-memory Firestore & Storage mock for unit/integration testing ---
const collections = new Map();
const storageFiles = new Map();

function getCol(name) {
  if (!collections.has(name)) collections.set(name, new Map());
  return collections.get(name);
}

const mockDb = {
  collection(colName) {
    const col = getCol(colName);
    return {
      doc(docId) {
        return {
          async get() {
            const exists = col.has(docId);
            return {
              exists,
              data: () => (exists ? structuredClone(col.get(docId)) : undefined),
            };
          },
          async set(data, opts = {}) {
            if (opts.merge && col.has(docId)) {
              col.set(docId, { ...structuredClone(col.get(docId)), ...structuredClone(data) });
            } else {
              col.set(docId, structuredClone(data));
            }
          },
          async delete() {
            col.delete(docId);
          },
        };
      },
      where(field, op, val) {
        return {
          count() {
            return {
              async get() {
                let c = 0;
                for (const doc of col.values()) {
                  if (op === '==' && doc[field] === val) c += 1;
                }
                return { data: () => ({ count: c }) };
              },
            };
          },
        };
      },
    };
  },
};

const mockStorage = {
  bucket(bucketName) {
    return {
      name: bucketName,
      file(objectPath) {
        const key = `${bucketName}/${objectPath}`;
        return {
          async exists() {
            return [storageFiles.has(key)];
          },
          async getMetadata() {
            const entry = storageFiles.get(key);
            return [entry?.metadata || {}];
          },
          async save(buffer, options = {}) {
            storageFiles.set(key, {
              buffer: Buffer.from(buffer),
              metadata: options.metadata || {},
            });
          },
        };
      },
    };
  },
};

const TOKENS = {
  'student-token': { uid: 'u-student-1', email: 'student@example.com', name: 'Học Viên A' },
  'admin-token': { uid: 'u-admin-1', email: 'admin@mandarin.app', name: 'Admin Teacher' },
};

process.env.ADMIN_EMAILS = 'admin@mandarin.app';
process.env.AUTO_APPROVE_USERS = 'true';
process.env.GEMINI_API_KEY = 'test-gemini-key';

mock.module('../api/_lib/firebaseAdmin.js', {
  namedExports: {
    getFirebaseAdmin() {
      return {
        app: {},
        db: mockDb,
        storage: mockStorage,
        storageBucketName: 'test-bucket.firebasestorage.app',
        auth: {
          async verifyIdToken(token) {
            if (!TOKENS[token]) throw new Error('Invalid token');
            return TOKENS[token];
          },
        },
      };
    },
  },
});

// Intercept Gemini REST fetch calls while allowing other network traffic (like Edge TTS WebSocket)
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, opts) => {
  const urlStr = String(url);
  if (urlStr.includes('generativelanguage.googleapis.com')) {
    const body = JSON.parse(opts.body);
    const promptText = body.contents?.[0]?.parts?.[0]?.text || '';
    const isRoleplay = promptText.includes('Tình huống hội thoại:');
    const mockJson = isRoleplay
      ? {
          replyZh: '好的，请稍等，马上给您上菜！',
          replyPinyin: 'Hǎo de, qǐng shāoděng, mǎshàng gěi nín shàngcài!',
          replyVi: 'Vâng, xin đợi một chút, sẽ lên món ngay cho quý khách!',
          feedbackVi: 'Câu gọi món rất tự nhiên và đúng cấu trúc!',
          hintForUser: '谢谢，请问可以刷卡吗？ (Cảm ơn, cho hỏi có quẹt thẻ được không?)',
        }
      : {
          isCorrect: true,
          score: 95,
          feedbackVi: 'Đặt trạng ngữ chỉ thời gian và địa điểm trước động từ hoàn toàn chính xác!',
          correctedZh: '我明天在家看书。',
          correctedPinyin: 'Wǒ míngtiān zài jiā kàn shū.',
          naturalSuggestion: '我明天打算在家看书。 (Wǒ míngtiān dǎsuàn zài jiā kàn shū.)',
        };
    return new Response(
      JSON.stringify({
        candidates: [{ content: { parts: [{ text: JSON.stringify(mockJson) }] } }],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }
  return realFetch(url, opts);
};

// Import real API handlers after mock registration
const { default: notebookHandler } = await import('../api/notebook.js');
const { default: progressHandler } = await import('../api/progress.js');
const { default: srsHandler } = await import('../api/srs.js');
const { default: ttsHandler } = await import('../api/tts.js');
const { default: aiHandler } = await import('../api/ai.js');

async function callApi(handler, { method = 'GET', url = '/api/test', token = null, body = undefined } = {}) {
  const headers = {};
  if (token) headers.authorization = `Bearer ${token}`;
  const req = { method, url, headers, body };
  let statusCode = 200;
  let rawBody = '';
  const resHeaders = {};
  const res = {
    set statusCode(c) {
      statusCode = c;
    },
    get statusCode() {
      return statusCode;
    },
    setHeader(k, v) {
      resHeaders[k.toLowerCase()] = v;
    },
    end(payload) {
      rawBody = payload;
    },
  };
  await handler(req, res);
  return {
    status: statusCode,
    data: rawBody ? JSON.parse(rawBody) : null,
  };
}

async function runAllTests() {
  console.log('--- RUNNING BACKEND API TESTS (GĐ 3, 4, 5) ---');

  // 1. Auth 401 checks on all new endpoints
  for (const [name, fn] of [
    ['notebook', notebookHandler],
    ['progress', progressHandler],
    ['srs', srsHandler],
    ['tts', ttsHandler],
    ['ai', aiHandler],
  ]) {
    const r = await callApi(fn, { method: 'GET' });
    assert.equal(r.status, 401, `Expected 401 on unauthenticated /api/${name}, got ${r.status}`);
  }
  console.log('  ✓ All endpoints (/api/notebook, /api/progress, /api/srs, /api/tts, /api/ai) enforce 401 when token missing.');

  // 2. Phase 3: /api/notebook CRUD
  let nb = await callApi(notebookHandler, { method: 'GET', token: 'student-token' });
  assert.equal(nb.status, 200);
  assert.deepEqual(nb.data.bookmarks, {});

  nb = await callApi(notebookHandler, {
    method: 'POST',
    token: 'student-token',
    body: {
      action: 'toggleBookmark',
      wordId: 'hsk1-01',
      word: { id: 'hsk1-01', char: '你好', pinyin: 'nǐ hǎo', hvd: 'Nhĩ Hảo', meaning: 'Xin chào', level: 'HSK 1' },
      note: 'Nhĩ = bạn, Hảo = tốt',
    },
  });
  assert.equal(nb.status, 200);
  assert.equal(nb.data.bookmarked, true);
  assert.equal(nb.data.bookmarks['hsk1-01'].note, 'Nhĩ = bạn, Hảo = tốt');

  nb = await callApi(notebookHandler, {
    method: 'POST',
    token: 'student-token',
    body: { action: 'updateNote', wordId: 'hsk1-01', note: 'Mẹo mới: Chào hỏi cơ bản' },
  });
  assert.equal(nb.status, 200);
  assert.equal(nb.data.bookmarks['hsk1-01'].note, 'Mẹo mới: Chào hỏi cơ bản');

  nb = await callApi(notebookHandler, {
    method: 'POST',
    token: 'student-token',
    body: { action: 'saveDeck', id: 'deck-travel', name: 'Du lịch Bắc Kinh', wordIds: ['hsk1-01', 'hsk1-02'] },
  });
  assert.equal(nb.status, 200);
  assert.equal(nb.data.customDecks.length, 1);

  nb = await callApi(notebookHandler, {
    method: 'DELETE',
    url: '/api/notebook?wordId=hsk1-01',
    token: 'student-token',
  });
  assert.equal(nb.status, 200);
  assert.equal(nb.data.bookmarks['hsk1-01'], undefined, 'Deleted bookmark must be removed from map');
  console.log('  ✓ /api/notebook CRUD (bookmark, Hán-Việt note, custom deck, delete) passed.');

  // 3. Phase 3: /api/progress + /api/srs dailyActivity & pinyin/grammar mastered
  const today = '2026-12-20';
  let pr = await callApi(progressHandler, {
    method: 'PUT',
    token: 'student-token',
    body: {
      clientDate: today,
      pinyinMastered: { 'init-zh': true, 'tone-3': true },
      grammarMastered: { 'grammar-01': true },
      writingAttempt: { char: '好', correctStrokes: 6, mistakes: 2, completed: true },
    },
  });
  assert.equal(pr.status, 200);
  assert.equal(pr.data.progress.pinyinMastered['init-zh'], true);
  assert.equal(pr.data.progress.grammarMastered['grammar-01'], true);
  assert.equal(pr.data.progress.dailyActivity[today].chars, 1);

  const sr = await callApi(srsHandler, {
    method: 'POST',
    token: 'student-token',
    body: { action: 'review', wordId: 'hsk1-01', rating: 3, clientDate: today },
  });
  assert.equal(sr.status, 200);
  assert.equal(sr.data.dailyActivity[today].cards, 1);
  assert.equal(sr.data.dailyActivity[today].chars, 1);
  console.log('  ✓ /api/progress & /api/srs sync pinyinMastered, grammarMastered, writingStats, and 14-day dailyActivity.');

  // 4. Phase 4: /api/tts validation + live Edge TTS + Storage cache hit
  const ttsEmpty = await callApi(ttsHandler, {
    method: 'POST',
    token: 'student-token',
    body: { text: '   ' },
  });
  assert.equal(ttsEmpty.status, 400);

  const ttsTooLong = await callApi(ttsHandler, {
    method: 'POST',
    token: 'student-token',
    body: { text: '汉'.repeat(121) },
  });
  assert.equal(ttsTooLong.status, 400);

  const ttsFirst = await callApi(ttsHandler, {
    method: 'POST',
    token: 'student-token',
    body: { text: '你好，北京！', voice: 'female', rate: 'normal' },
  });
  assert.equal(ttsFirst.status, 200);
  assert.equal(ttsFirst.data.cached, false);
  assert.ok(ttsFirst.data.url.includes('firebasestorage.googleapis.com'));

  const ttsSecond = await callApi(ttsHandler, {
    method: 'POST',
    token: 'student-token',
    body: { text: '你好，北京！', voice: 'female', rate: 'normal' },
  });
  assert.equal(ttsSecond.status, 200);
  assert.equal(ttsSecond.data.cached, true, 'Second TTS call must hit Firebase Storage cache');
  assert.equal(ttsSecond.data.url, ttsFirst.data.url);
  console.log('  ✓ /api/tts validation (400), live Edge Neural TTS synthesis, and Firebase Storage cache hit passed.');

  // 5. Phase 5: /api/ai grammar-check, roleplay, 20/day student rate limit (429), and Admin bypass
  const aiBad = await callApi(aiHandler, {
    method: 'POST',
    token: 'student-token',
    body: { mode: 'grammar-check', userSentence: '' },
  });
  assert.equal(aiBad.status, 400);

  // Student makes 20 valid requests (1..20)
  for (let i = 1; i <= 20; i++) {
    const res = await callApi(aiHandler, {
      method: 'POST',
      token: 'student-token',
      body:
        i % 2 === 1
          ? { mode: 'grammar-check', lessonTitle: 'Trật tự từ', userSentence: '我明天在家看书。' }
          : { mode: 'roleplay', scenario: 'Nhà hàng', hskLevel: 'HSK 1', userMessage: '我想吃烤鸭。' },
    });
    assert.equal(res.status, 200, `Student request #${i} should succeed`);
    assert.equal(res.data.usage.remaining, 20 - i);
  }

  // 21st student request MUST return 429
  const aiOverLimit = await callApi(aiHandler, {
    method: 'POST',
    token: 'student-token',
    body: { mode: 'grammar-check', userSentence: '我今天去学校。' },
  });
  assert.equal(aiOverLimit.status, 429, '21st student request must return 429');
  assert.equal(aiOverLimit.data.code, 'RATE_LIMITED');

  // Admin makes 25 requests — all bypass rate limit!
  for (let i = 1; i <= 25; i++) {
    const adminRes = await callApi(aiHandler, {
      method: 'POST',
      token: 'admin-token',
      body: { mode: 'grammar-check', userSentence: '请把门关上。' },
    });
    assert.equal(adminRes.status, 200);
    assert.equal(adminRes.data.usage.isUnlimited, true);
  }
  console.log('  ✓ /api/ai grammar-check, roleplay, 20/day student rate limit (429), and Admin unlimited bypass passed.');

  console.log('\n✅ ALL BACKEND API TESTS PASSED!\n');
}

runAllTests().catch((err) => {
  console.error('\n❌ API test failed:', err);
  process.exit(1);
});
