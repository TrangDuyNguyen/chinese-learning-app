import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { api } from '../services/api';

const ProgressContext = createContext();

const EMPTY_PROGRESS = {
  milestones: {},
  studyPlan: {},
  streak: 0,
  lastActiveDate: null,
  writingStats: {
    completedChars: 0,
    correctStrokes: 0,
    mistakes: 0,
    chars: {},
  },
};

function getCacheKey(uid) {
  return uid ? `mandarin_progress_${uid}` : null;
}

function readCachedProgress(uid) {
  const key = getCacheKey(uid);
  if (!key) return null;
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeCachedProgress(uid, progress) {
  const key = getCacheKey(uid);
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(progress));
  } catch {
    // ignore storage quota errors
  }
}

export function ProgressProvider({ children }) {
  const { currentUser, isApproved, initialProgress } = useAuth();
  const uid = currentUser?.uid || null;

  const [progress, setProgress] = useState(EMPTY_PROGRESS);
  const [syncStatus, setSyncStatus] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'offline'

  // Hydrate progress whenever the authenticated user or server snapshot changes
  useEffect(() => {
    if (!uid || !isApproved) {
      setProgress(EMPTY_PROGRESS);
      setSyncStatus('idle');
      return;
    }

    if (initialProgress) {
      const merged = {
        ...EMPTY_PROGRESS,
        ...initialProgress,
        writingStats: {
          ...EMPTY_PROGRESS.writingStats,
          ...(initialProgress.writingStats || {}),
        },
      };
      setProgress(merged);
      writeCachedProgress(uid, merged);
      setSyncStatus('saved');
      return;
    }

    const cached = readCachedProgress(uid);
    if (cached) {
      setProgress({
        ...EMPTY_PROGRESS,
        ...cached,
        writingStats: {
          ...EMPTY_PROGRESS.writingStats,
          ...(cached.writingStats || {}),
        },
      });
    } else {
      setProgress(EMPTY_PROGRESS);
    }
  }, [uid, isApproved, initialProgress]);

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
          const merged = {
            ...EMPTY_PROGRESS,
            ...res.progress,
            writingStats: {
              ...EMPTY_PROGRESS.writingStats,
              ...(res.progress.writingStats || {}),
            },
          };
          setProgress(merged);
          writeCachedProgress(uid, merged);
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
        writeCachedProgress(uid, next);
        persistToBackend({ milestones: nextMilestones });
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
        writeCachedProgress(uid, next);
        persistToBackend({ studyPlan: nextStudyPlan });
        return next;
      });
    },
    [uid, persistToBackend]
  );

  const resetStudyWeek = useCallback(() => {
    setProgress((prev) => {
      const next = { ...prev, studyPlan: {} };
      writeCachedProgress(uid, next);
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

        const next = { ...prev, writingStats: nextWritingStats };
        writeCachedProgress(uid, next);
        persistToBackend({
          writingAttempt: { char, correctStrokes, mistakes, completed },
        });
        return next;
      });
    },
    [uid, persistToBackend]
  );

  const value = {
    progress,
    completedMilestones: progress.milestones,
    completedDays: progress.studyPlan,
    streak: progress.streak || 0,
    lastActiveDate: progress.lastActiveDate,
    writingStats: progress.writingStats || EMPTY_PROGRESS.writingStats,
    syncStatus,
    toggleMilestone,
    toggleStudyDay,
    resetStudyWeek,
    recordWritingAttempt,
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
