import { requireAuth, sendJson, parseJsonBody } from './_lib/authMiddleware.js';

const DEFAULT_NOTEBOOK = {
  bookmarks: {},
  customDecks: [],
};

function sanitizeWordSnapshot(word = {}) {
  const wordId = String(word.wordId || word.id || '').trim().slice(0, 60);
  if (!wordId) return null;
  return {
    wordId,
    char: String(word.char || '').trim().slice(0, 40),
    traditional: String(word.traditional || word.char || '').trim().slice(0, 40),
    pinyin: String(word.pinyin || '').trim().slice(0, 100),
    hvd: String(word.hvd || '').trim().slice(0, 120),
    meaning: String(word.meaning || '').trim().slice(0, 240),
    type: String(word.type || '').trim().slice(0, 60),
    category: String(word.category || '').trim().slice(0, 60),
    level: String(word.level || 'HSK 1').trim().slice(0, 20),
    example: word.example && typeof word.example === 'object'
      ? {
          zh: String(word.example.zh || '').trim().slice(0, 200),
          pinyin: String(word.example.pinyin || '').trim().slice(0, 240),
          vi: String(word.example.vi || '').trim().slice(0, 240),
        }
      : null,
  };
}

export default async function handler(req, res) {
  const ctx = await requireAuth(req, res, { requireApproved: true });
  if (!ctx) return;

  const { uid, db } = ctx;
  const ref = db.collection('notebooks').doc(uid);

  if (req.method === 'GET') {
    try {
      const snap = await ref.get();
      const data = snap.exists ? { ...DEFAULT_NOTEBOOK, ...snap.data() } : { ...DEFAULT_NOTEBOOK };
      return sendJson(res, 200, {
        bookmarks: data.bookmarks || {},
        customDecks: Array.isArray(data.customDecks) ? data.customDecks : [],
      });
    } catch (err) {
      console.error('GET /api/notebook error:', err);
      return sendJson(res, 500, { error: 'Không thể tải Sổ tay cá nhân.' });
    }
  }

  if (req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      const action = String(body.action || 'toggleBookmark').trim();
      const snap = await ref.get();
      const current = snap.exists ? { ...DEFAULT_NOTEBOOK, ...snap.data() } : { ...DEFAULT_NOTEBOOK };
      const bookmarks = { ...(current.bookmarks || {}) };
      const customDecks = Array.isArray(current.customDecks) ? [...current.customDecks] : [];
      const now = new Date().toISOString();

      if (action === 'toggleBookmark') {
        const wordId = String(body.wordId || body.word?.id || '').trim().slice(0, 60);
        if (!wordId) {
          return sendJson(res, 400, { error: 'Thiếu wordId.' });
        }

        let bookmarked = false;
        if (bookmarks[wordId] && body.forceSave !== true) {
          delete bookmarks[wordId];
          bookmarked = false;
        } else {
          if (Object.keys(bookmarks).length >= 1000 && !bookmarks[wordId]) {
            return sendJson(res, 400, { error: 'Sổ tay tối đa 1.000 từ đánh dấu.' });
          }
          const snapWord = sanitizeWordSnapshot(body.word || { wordId });
          const prev = bookmarks[wordId] || {};
          bookmarks[wordId] = {
            ...prev,
            ...(snapWord || { wordId }),
            note: typeof body.note === 'string' ? body.note.trim().slice(0, 500) : prev.note || '',
            savedAt: prev.savedAt || now,
            updatedAt: now,
          };
          bookmarked = true;
        }

        // Important: replace whole doc (not deep merge) so deleted bookmark keys are actually removed
        await ref.set({ bookmarks, customDecks, updatedAt: now });
        return sendJson(res, 200, { bookmarked, bookmarks, customDecks });
      }

      if (action === 'updateNote') {
        const wordId = String(body.wordId || body.word?.id || '').trim().slice(0, 60);
        if (!wordId) {
          return sendJson(res, 400, { error: 'Thiếu wordId.' });
        }
        const note = String(body.note || '').trim().slice(0, 500);
        const prev = bookmarks[wordId];
        const snapWord = sanitizeWordSnapshot(body.word || prev || { wordId });
        bookmarks[wordId] = {
          ...(prev || {}),
          ...(snapWord || { wordId }),
          note,
          savedAt: prev?.savedAt || now,
          updatedAt: now,
        };

        await ref.set({ bookmarks, customDecks, updatedAt: now });
        return sendJson(res, 200, { bookmark: bookmarks[wordId], bookmarks, customDecks });
      }

      if (action === 'saveDeck') {
        const name = String(body.name || '').trim().slice(0, 80);
        if (!name) {
          return sendJson(res, 400, { error: 'Tên bộ thẻ không được để trống.' });
        }
        const description = String(body.description || '').trim().slice(0, 240);
        const rawIds = Array.isArray(body.wordIds) ? body.wordIds : [];
        const wordIds = [...new Set(rawIds.map((id) => String(id || '').trim().slice(0, 60)).filter(Boolean))].slice(0, 300);
        if (wordIds.length === 0) {
          return sendJson(res, 400, { error: 'Bộ thẻ cần có ít nhất 1 từ vựng.' });
        }

        const deckId = String(body.id || '').trim().slice(0, 60) || `deck-${Date.now()}`;
        const existingIdx = customDecks.findIndex((d) => d.id === deckId);

        if (existingIdx >= 0) {
          customDecks[existingIdx] = {
            ...customDecks[existingIdx],
            name,
            description,
            wordIds,
            updatedAt: now,
          };
        } else {
          if (customDecks.length >= 30) {
            return sendJson(res, 400, { error: 'Tối đa 30 bộ thẻ cá nhân.' });
          }
          customDecks.unshift({
            id: deckId,
            name,
            description,
            wordIds,
            createdAt: now,
            updatedAt: now,
          });
        }

        await ref.set({ bookmarks, customDecks, updatedAt: now });
        return sendJson(res, 200, { deckId, bookmarks, customDecks });
      }

      return sendJson(res, 400, { error: 'Hành động không hợp lệ.' });
    } catch (err) {
      console.error('POST /api/notebook error:', err);
      return sendJson(res, 500, { error: 'Không thể lưu dữ liệu Sổ tay.' });
    }
  }

  if (req.method === 'DELETE') {
    try {
      const url = new URL(req.url || '/api/notebook', 'http://localhost');
      const body = await parseJsonBody(req);
      const wordId = String(url.searchParams.get('wordId') || body.wordId || '').trim();
      const deckId = String(url.searchParams.get('deckId') || body.deckId || '').trim();

      if (!wordId && !deckId) {
        return sendJson(res, 400, { error: 'Cần cung cấp wordId hoặc deckId để xóa.' });
      }

      const snap = await ref.get();
      const current = snap.exists ? { ...DEFAULT_NOTEBOOK, ...snap.data() } : { ...DEFAULT_NOTEBOOK };
      const bookmarks = { ...(current.bookmarks || {}) };
      let customDecks = Array.isArray(current.customDecks) ? [...current.customDecks] : [];
      const now = new Date().toISOString();

      if (wordId) {
        delete bookmarks[wordId];
      }
      if (deckId) {
        customDecks = customDecks.filter((d) => d.id !== deckId);
      }

      await ref.set({ bookmarks, customDecks, updatedAt: now });
      return sendJson(res, 200, { bookmarks, customDecks });
    } catch (err) {
      console.error('DELETE /api/notebook error:', err);
      return sendJson(res, 500, { error: 'Không thể xóa mục khỏi Sổ tay.' });
    }
  }

  return sendJson(res, 405, { error: 'Method Not Allowed' });
}
