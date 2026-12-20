import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { api, getLocalDateString } from '../services/api';

const ProgressContext = createContext();

const EMPTY_PROGRESS = {
  milestones: {},
  studyPlan: {},
  pinyinMastered: {},
  grammarMastered: {},
  dailyActivity: {},
  streak: 0,
  lastActiveDate: null,
  writingStats: {
    completedChars: 0,
    correctStrokes: 0,
    mistakes: 0,
    chars: {},
  },
};

const EMPTY_NOTEBOOK = {
  bookmarks: {},
  customDecks: [],
};

function getProgressCacheKey(uid) {
  return uid ? `mandarin_progress_${uid}` : null;
}

function getNotebookCacheKey(uid) {
  return uid ? `mandarin_notebook_${uid}` : null;
}

function readJsonCache(key) {
  if (!key) return null;
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJsonCache(key, data) {
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

function normalizeProgress(raw) {
  if (!raw) return EMPTY_PROGRESS;
  return {
    ...EMPTY_PROGRESS,
    ...raw,
    milestones: raw.milestones || {},
    studyPlan: raw.studyPlan || {},
    pinyinMastered: raw.pinyinMastered || {},
    grammarMastered: raw.grammarMastered || {},
    dailyActivity: raw.dailyActivity || {},
    writingStats: {
      ...EMPTY_PROGRESS.writingStats,
      ...(raw.writingStats || {}),
      chars: raw.writingStats?.chars || {},
    },
  };
}

function bumpLocalDaily(prevDaily = {}, delta = {}) {
  const today = getLocalDateString();
  const curr = prevDaily[today] || { cards: 0, chars: 0, quizQuestions: 0 };
  return {
    ...prevDaily,
    [today]: {
      cards: Math.max(0, (curr.cards || 0) + (delta.cards || 0)),
      chars: Math.max(0, (curr.chars || 0) + (delta.chars || 0)),
      quizQuestions: Math.max(0, (curr.quizQuestions || 0) + (delta.quizQuestions || 0)),
    },
  };
}

export function ProgressProvider({ children }) {
  const { currentUser, isApproved, initialProgress } = useAuth();
  const uid = currentUser?.uid || null;

  const [progress, setProgress] = useState(EMPTY_PROGRESS);
  const [notebook, setNotebook] = useState(EMPTY_NOTEBOOK);
  const [syncStatus, setSyncStatus] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'offline'

  // Hydrate progress on login / initial snapshot
  useEffect(() => {
    if (!uid || !isApproved) {
      setProgress(EMPTY_PROGRESS);
      setNotebook(EMPTY_NOTEBOOK);
      setSyncStatus('idle');
      return;
    }

    if (initialProgress) {
      const merged = normalizeProgress(initialProgress);
      setProgress(merged);
      writeJsonCache(getProgressCacheKey(uid), merged);
      setSyncStatus('saved');
    } else {
      const cached = readJsonCache(getProgressCacheKey(uid));
      setProgress(normalizeProgress(cached));
    }

    // Hydrate notebook from local cache immediately, then fetch from /api/notebook
    const cachedNb = readJsonCache(getNotebookCacheKey(uid));
    if (cachedNb) {
      setNotebook({
        bookmarks: cachedNb.bookmarks || {},
        customDecks: Array.isArray(cachedNb.customDecks) ? cachedNb.customDecks : [],
      });
    }

    if (!currentUser?.isLocalDevFallback) {
      api
        .getNotebook()
        .then((res) => {
          const nextNb = {
            bookmarks: res?.bookmarks || {},
            customDecks: Array.isArray(res?.customDecks) ? res.customDecks : [],
          };
          setNotebook(nextNb);
          writeJsonCache(getNotebookCacheKey(uid), nextNb);
        })
        .catch((err) => console.warn('Could not load notebook from backend:', err));
    }
  }, [uid, isApproved, initialProgress, currentUser?.isLocalDevFallback]);

  const persistToBackend = useCallback(
    async (payload) => {
      if (!uid || !isApproved) return;
      if (currentUser?.isLocalDevFallback) {
        setSyncStatus('offline');
        return;
      }

      setSyncStatus('saving');
      try {
        const res = await api.saveProgress(payload);
        if (res?.progress) {
          const merged = normalizeProgress(res.progress);
          setProgress(merged);
          writeJsonCache(getProgressCacheKey(uid), merged);
        }
        setSyncStatus('saved');
      } catch (err) {
        console.warn('Progress sync failed (kept in local cache):', err);
        setSyncStatus('offline');
      }
    },
    [uid, isApproved, currentUser?.isLocalDevFallback]
  );

  const toggleMilestone = useCallback(
    (milestoneName) => {
      setProgress((prev) => {
        const nextMilestones = {
          ...prev.milestones,
          [milestoneName]: !prev.milestones[milestoneName],
        };
        const next = { ...prev, milestones: nextMilestones };
        writeJsonCache(getProgressCacheKey(uid), next);
        persistToBackend({ milestones: nextMilestones });
        return next;
      });
    },
    [uid, persistToBackend]
  );

  const togglePinyinMastered = useCallback(
    (pinyinKey) => {
      setProgress((prev) => {
        const nextPinyin = {
          ...prev.pinyinMastered,
          [pinyinKey]: !prev.pinyinMastered[pinyinKey],
        };
        const next = { ...prev, pinyinMastered: nextPinyin };
        writeJsonCache(getProgressCacheKey(uid), next);
        persistToBackend({ pinyinMastered: nextPinyin });
        return next;
      });
    },
    [uid, persistToBackend]
  );

  const toggleGrammarMastered = useCallback(
    (lessonId) => {
      setProgress((prev) => {
        const nextGrammar = {
          ...prev.grammarMastered,
          [lessonId]: !prev.grammarMastered[lessonId],
        };
        const next = { ...prev, grammarMastered: nextGrammar };
        writeJsonCache(getProgressCacheKey(uid), next);
        persistToBackend({ grammarMastered: nextGrammar });
        return next;
      });
    },
    [uid, persistToBackend]
  );

  const toggleStudyDay = useCallback(
    (dayKey) => {
      setProgress((prev) => {
        const nextStudyPlan = {
          ...prev.studyPlan,
          [dayKey]: !prev.studyPlan[dayKey],
        };
        const next = { ...prev, studyPlan: nextStudyPlan };
        writeJsonCache(getProgressCacheKey(uid), next);
        persistToBackend({ studyPlan: nextStudyPlan });
        return next;
      });
    },
    [uid, persistToBackend]
  );

  const resetStudyWeek = useCallback(() => {
    setProgress((prev) => {
      const next = { ...prev, studyPlan: {} };
      writeJsonCache(getProgressCacheKey(uid), next);
      persistToBackend({ studyPlan: {}, touchStreak: false });
      return next;
    });
  }, [uid, persistToBackend]);

  const recordWritingAttempt = useCallback(
    ({ char, correctStrokes = 0, mistakes = 0, completed = false }) => {
      setProgress((prev) => {
        const prevStats = prev.writingStats || EMPTY_PROGRESS.writingStats;
        const prevChars = prevStats.chars || {};
        const prevChar = prevChars[char] || { completed: 0, mistakes: 0 };

        const nextWritingStats = {
          completedChars: (prevStats.completedChars || 0) + (completed ? 1 : 0),
          correctStrokes: (prevStats.correctStrokes || 0) + correctStrokes,
          mistakes: (prevStats.mistakes || 0) + mistakes,
          chars: {
            ...prevChars,
            [char]: {
              completed: prevChar.completed + (completed ? 1 : 0),
              mistakes: prevChar.mistakes + mistakes,
              lastPracticedAt: new Date().toISOString(),
            },
          },
        };

        const nextDaily = completed ? bumpLocalDaily(prev.dailyActivity, { chars: 1 }) : prev.dailyActivity;
        const next = { ...prev, writingStats: nextWritingStats, dailyActivity: nextDaily };
        writeJsonCache(getProgressCacheKey(uid), next);
        persistToBackend({
          writingAttempt: { char, correctStrokes, mistakes, completed },
        });
        return next;
      });
    },
    [uid, persistToBackend]
  );

  // Sync daily activity & streak returned from /api/srs (or optimistic local delta)
  const syncSrsActivity = useCallback(
    ({ dailyActivity = null, streak = null, localDelta = null } = {}) => {
      setProgress((prev) => {
        const next = {
          ...prev,
          streak: typeof streak === 'number' ? streak : Math.max(1, prev.streak || 0),
          dailyActivity: dailyActivity || (localDelta ? bumpLocalDaily(prev.dailyActivity, localDelta) : prev.dailyActivity),
        };
        writeJsonCache(getProgressCacheKey(uid), next);
        return next;
      });
    },
    [uid]
  );

  // --- Notebook Actions (Bookmarks, Notes, Custom Decks) ---
  const toggleWordBookmark = useCallback(
    async (word, note = undefined) => {
      if (!word) return;
      const wordId = String(word.wordId || word.id || '').trim();
      if (!wordId) return;

      const now = new Date().toISOString();
      let optimisticNext;
      setNotebook((prev) => {
        const nextBookmarks = { ...(prev.bookmarks || {}) };
        if (nextBookmarks[wordId]) {
          delete nextBookmarks[wordId];
        } else {
          nextBookmarks[wordId] = {
            wordId,
            char: word.char || '',
            traditional: word.traditional || word.char || '',
            pinyin: word.pinyin || '',
            hvd: word.hvd || '',
            meaning: word.meaning || '',
            type: word.type || '',
            category: word.category || '',
            level: word.level || 'HSK 1',
            example: word.example || null,
            note: typeof note === 'string' ? note : '',
            savedAt: now,
            updatedAt: now,
          };
        }
        optimisticNext = { ...prev, bookmarks: nextBookmarks };
        writeJsonCache(getNotebookCacheKey(uid), optimisticNext);
        return optimisticNext;
      });

      if (!currentUser?.isLocalDevFallback) {
        try {
          const res = await api.toggleBookmark({ wordId, word, note });
          if (res?.bookmarks) {
            const synced = {
              bookmarks: res.bookmarks,
              customDecks: Array.isArray(res.customDecks) ? res.customDecks : optimisticNext.customDecks,
            };
            setNotebook(synced);
            writeJsonCache(getNotebookCacheKey(uid), synced);
          }
        } catch (err) {
          console.warn('Bookmark sync failed (kept locally):', err);
        }
      }
    },
    [uid, currentUser?.isLocalDevFallback]
  );

  const saveWordNote = useCallback(
    async (word, noteText) => {
      if (!word) return;
      const wordId = String(word.wordId || word.id || '').trim();
      if (!wordId) return;

      const cleanNote = String(noteText || '').trim();
      const now = new Date().toISOString();
      let optimisticNext;
      setNotebook((prev) => {
        const existing = prev.bookmarks?.[wordId] || {};
        const nextBookmarks = {
          ...(prev.bookmarks || {}),
          [wordId]: {
            ...existing,
            wordId,
            char: word.char || existing.char || '',
            traditional: word.traditional || existing.traditional || word.char || '',
            pinyin: word.pinyin || existing.pinyin || '',
            hvd: word.hvd || existing.hvd || '',
            meaning: word.meaning || existing.meaning || '',
            type: word.type || existing.type || '',
            category: word.category || existing.category || '',
            level: word.level || existing.level || 'HSK 1',
            example: word.example || existing.example || null,
            note: cleanNote,
            savedAt: existing.savedAt || now,
            updatedAt: now,
          },
        };
        optimisticNext = { ...prev, bookmarks: nextBookmarks };
        writeJsonCache(getNotebookCacheKey(uid), optimisticNext);
        return optimisticNext;
      });

      if (!currentUser?.isLocalDevFallback) {
        try {
          const res = await api.updateBookmarkNote({ wordId, word, note: cleanNote });
          if (res?.bookmarks) {
            const synced = {
              bookmarks: res.bookmarks,
              customDecks: Array.isArray(res.customDecks) ? res.customDecks : optimisticNext.customDecks,
            };
            setNotebook(synced);
            writeJsonCache(getNotebookCacheKey(uid), synced);
          }
        } catch (err) {
          console.warn('Note sync failed (kept locally):', err);
        }
      }
    },
    [uid, currentUser?.isLocalDevFallback]
  );

  const removeWordBookmark = useCallback(
    async (wordId) => {
      const id = String(wordId || '').trim();
      if (!id) return;
      setNotebook((prev) => {
        const nextBookmarks = { ...(prev.bookmarks || {}) };
        delete nextBookmarks[id];
        const next = { ...prev, bookmarks: nextBookmarks };
        writeJsonCache(getNotebookCacheKey(uid), next);
        return next;
      });

      if (!currentUser?.isLocalDevFallback) {
        try {
          const res = await api.deleteBookmark(id);
          if (res?.bookmarks) {
            setNotebook((prev) => {
              const synced = {
                bookmarks: res.bookmarks,
                customDecks: Array.isArray(res.customDecks) ? res.customDecks : prev.customDecks,
              };
              writeJsonCache(getNotebookCacheKey(uid), synced);
              return synced;
            });
          }
        } catch (err) {
          console.warn('Delete bookmark sync failed:', err);
        }
      }
    },
    [uid, currentUser?.isLocalDevFallback]
  );

  const saveCustomDeck = useCallback(
    async ({ id, name, description = '', wordIds = [] }) => {
      const cleanName = String(name || '').trim();
      const cleanIds = [...new Set(wordIds.map((w) => String(w).trim()).filter(Boolean))];
      if (!cleanName || cleanIds.length === 0) return null;

      const deckId = id || `deck-${Date.now()}`;
      const now = new Date().toISOString();

      setNotebook((prev) => {
        const decks = Array.isArray(prev.customDecks) ? [...prev.customDecks] : [];
        const idx = decks.findIndex((d) => d.id === deckId);
        if (idx >= 0) {
          decks[idx] = { ...decks[idx], name: cleanName, description, wordIds: cleanIds, updatedAt: now };
        } else {
          decks.unshift({ id: deckId, name: cleanName, description, wordIds: cleanIds, createdAt: now, updatedAt: now });
        }
        const next = { ...prev, customDecks: decks };
        writeJsonCache(getNotebookCacheKey(uid), next);
        return next;
      });

      if (!currentUser?.isLocalDevFallback) {
        try {
          const res = await api.saveCustomDeck({ id: deckId, name: cleanName, description, wordIds: cleanIds });
          if (res?.customDecks) {
            setNotebook((prev) => {
              const synced = { ...prev, customDecks: res.customDecks };
              writeJsonCache(getNotebookCacheKey(uid), synced);
              return synced;
            });
          }
        } catch (err) {
          console.warn('Save custom deck sync failed:', err);
        }
      }
      return deckId;
    },
    [uid, currentUser?.isLocalDevFallback]
  );

  const deleteCustomDeck = useCallback(
    async (deckId) => {
      const id = String(deckId || '').trim();
      if (!id) return;
      setNotebook((prev) => {
        const next = {
          ...prev,
          customDecks: (prev.customDecks || []).filter((d) => d.id !== id),
        };
        writeJsonCache(getNotebookCacheKey(uid), next);
        return next;
      });

      if (!currentUser?.isLocalDevFallback) {
        try {
          const res = await api.deleteCustomDeck(id);
          if (res?.customDecks) {
            setNotebook((prev) => {
              const synced = { ...prev, customDecks: res.customDecks };
              writeJsonCache(getNotebookCacheKey(uid), synced);
              return synced;
            });
          }
        } catch (err) {
          console.warn('Delete custom deck sync failed:', err);
        }
      }
    },
    [uid, currentUser?.isLocalDevFallback]
  );

  const value = {
    progress,
    completedMilestones: progress.milestones,
    completedDays: progress.studyPlan,
    pinyinMastered: progress.pinyinMastered || {},
    grammarMastered: progress.grammarMastered || {},
    dailyActivity: progress.dailyActivity || {},
    streak: progress.streak || 0,
    lastActiveDate: progress.lastActiveDate,
    writingStats: progress.writingStats || EMPTY_PROGRESS.writingStats,
    notebook,
    bookmarks: notebook.bookmarks || {},
    customDecks: notebook.customDecks || [],
    syncStatus,
    toggleMilestone,
    togglePinyinMastered,
    toggleGrammarMastered,
    toggleStudyDay,
    resetStudyWeek,
    recordWritingAttempt,
    syncSrsActivity,
    toggleWordBookmark,
    saveWordNote,
    removeWordBookmark,
    saveCustomDeck,
    deleteCustomDeck,
  };

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress() {
  const ctx = useContext(ProgressContext);
  if (!ctx) {
    throw new Error('useProgress must be used within a ProgressProvider');
  }
  return ctx;
}
