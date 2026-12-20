import { auth } from '../firebase';

export class ApiError extends Error {
  constructor(message, status = 500, code = null, payload = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.payload = payload;
  }
}

export function getLocalDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function getAuthHeader() {
  const user = auth.currentUser;
  if (!user) {
    throw new ApiError('Chưa đăng nhập.', 401, 'UNAUTHENTICATED');
  }
  const token = await user.getIdToken();
  return { Authorization: `Bearer ${token}` };
}

export async function apiFetch(path, options = {}) {
  const authHeader = await getAuthHeader();
  const response = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...authHeader,
      ...(options.headers || {}),
    },
  });

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const payload = isJson ? await response.json().catch(() => ({})) : {};

  if (!response.ok) {
    throw new ApiError(
      payload.error || `Yêu cầu thất bại (${response.status})`,
      response.status,
      payload.code || null,
      payload
    );
  }

  return payload;
}

export const api = {
  getMe: () => apiFetch('/api/me'),

  getProgress: () => apiFetch('/api/progress'),
  saveProgress: (data) =>
    apiFetch('/api/progress', {
      method: 'PUT',
      body: JSON.stringify({ ...data, clientDate: getLocalDateString() }),
    }),

  getSrs: () => apiFetch('/api/srs'),
  submitSrsReview: (wordId, rating) =>
    apiFetch('/api/srs', {
      method: 'POST',
      body: JSON.stringify({
        action: 'review',
        wordId,
        rating,
        clientDate: getLocalDateString(),
      }),
    }),
  submitQuizResult: (score, total, level) =>
    apiFetch('/api/srs', {
      method: 'POST',
      body: JSON.stringify({
        action: 'quiz',
        score,
        total,
        level,
        clientDate: getLocalDateString(),
      }),
    }),

  // Phase 3: Personal Notebook (Bookmarks, Notes, Custom Decks)
  getNotebook: () => apiFetch('/api/notebook'),
  toggleBookmark: ({ wordId, word, note, forceSave = false }) =>
    apiFetch('/api/notebook', {
      method: 'POST',
      body: JSON.stringify({ action: 'toggleBookmark', wordId, word, note, forceSave }),
    }),
  updateBookmarkNote: ({ wordId, word, note }) =>
    apiFetch('/api/notebook', {
      method: 'POST',
      body: JSON.stringify({ action: 'updateNote', wordId, word, note }),
    }),
  saveCustomDeck: ({ id, name, description, wordIds }) =>
    apiFetch('/api/notebook', {
      method: 'POST',
      body: JSON.stringify({ action: 'saveDeck', id, name, description, wordIds }),
    }),
  deleteBookmark: (wordId) =>
    apiFetch(`/api/notebook?wordId=${encodeURIComponent(wordId)}`, {
      method: 'DELETE',
    }),
  deleteCustomDeck: (deckId) =>
    apiFetch(`/api/notebook?deckId=${encodeURIComponent(deckId)}`, {
      method: 'DELETE',
    }),

  // Phase 4: Edge Neural TTS + Storage Cache
  getTtsAudio: ({ text, voice = 'female', rate = 'normal' }) =>
    apiFetch('/api/tts', {
      method: 'POST',
      body: JSON.stringify({ text, voice, rate }),
    }),

  // Phase 5: AI Tutor (Gemini 2.5 Flash)
  getAiUsage: () => apiFetch('/api/ai'),
  checkGrammarSentence: ({ lessonTitle, formula, userSentence }) =>
    apiFetch('/api/ai', {
      method: 'POST',
      body: JSON.stringify({ mode: 'grammar-check', lessonTitle, formula, userSentence }),
    }),
  sendRoleplayMessage: ({ scenario, hskLevel, history, userMessage }) =>
    apiFetch('/api/ai', {
      method: 'POST',
      body: JSON.stringify({ mode: 'roleplay', scenario, hskLevel, history, userMessage }),
    }),

  // Admin
  adminListUsers: () => apiFetch('/api/admin/users'),
  adminAction: (payload) =>
    apiFetch('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
