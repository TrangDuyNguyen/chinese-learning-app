import { requireAuth, sendJson, parseJsonBody } from './_lib/authMiddleware.js';
import { computeUpdatedStreak } from './_lib/srs.js';

const DEFAULT_PROGRESS = {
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

export default async function handler(req, res) {
  const ctx = await requireAuth(req, res, { requireApproved: true });
  if (!ctx) return;

  const { uid, db } = ctx;
  const ref = db.collection('progress').doc(uid);

  if (req.method === 'GET') {
    try {
      const snap = await ref.get();
      return sendJson(res, 200, {
        progress: snap.exists ? { ...DEFAULT_PROGRESS, ...snap.data() } : DEFAULT_PROGRESS,
      });
    } catch (err) {
      console.error('GET /api/progress error:', err);
      return sendJson(res, 500, { error: 'Không thể tải tiến độ học tập.' });
    }
  }

  if (req.method === 'PUT' || req.method === 'PATCH') {
    try {
      const body = await parseJsonBody(req);
      const snap = await ref.get();
      const current = snap.exists ? { ...DEFAULT_PROGRESS, ...snap.data() } : { ...DEFAULT_PROGRESS };

      const updates = {
        updatedAt: new Date().toISOString(),
      };

      if (body.milestones && typeof body.milestones === 'object' && !Array.isArray(body.milestones)) {
        const sanitized = {};
        for (const [k, v] of Object.entries(body.milestones)) {
          if (typeof k === 'string' && k.length <= 200) {
            sanitized[k] = Boolean(v);
          }
        }
        updates.milestones = sanitized;
      }

      if (body.studyPlan && typeof body.studyPlan === 'object' && !Array.isArray(body.studyPlan)) {
        const allowedDays = new Set(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']);
        const sanitized = {};
        for (const [k, v] of Object.entries(body.studyPlan)) {
          if (allowedDays.has(k)) {
            sanitized[k] = Boolean(v);
          }
        }
        updates.studyPlan = sanitized;
      }

      // Incremental writing attempt update from ChalkboardWriter
      if (body.writingAttempt && typeof body.writingAttempt === 'object') {
        const { char, correctStrokes = 0, mistakes = 0, completed = false } = body.writingAttempt;
        const prevStats = current.writingStats || DEFAULT_PROGRESS.writingStats;
        const prevChars = prevStats.chars || {};
        const charKey = typeof char === 'string' ? char.slice(0, 4) : '';

        const nextChars = { ...prevChars };
        if (charKey) {
          const prevChar = nextChars[charKey] || { completed: 0, mistakes: 0 };
          nextChars[charKey] = {
            completed: prevChar.completed + (completed ? 1 : 0),
            mistakes: prevChar.mistakes + Math.max(0, Number(mistakes) || 0),
            lastPracticedAt: new Date().toISOString(),
          };
        }

        updates.writingStats = {
          completedChars: (prevStats.completedChars || 0) + (completed ? 1 : 0),
          correctStrokes: (prevStats.correctStrokes || 0) + Math.max(0, Number(correctStrokes) || 0),
          mistakes: (prevStats.mistakes || 0) + Math.max(0, Number(mistakes) || 0),
          chars: nextChars,
        };
      }

      // Update daily streak if activity occurred
      if (body.touchStreak !== false) {
        const todayStr =
          typeof body.clientDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.clientDate)
            ? body.clientDate
            : undefined;
        const { streak, lastActiveDate } = computeUpdatedStreak(
          current.streak || 0,
          current.lastActiveDate,
          todayStr
        );
        updates.streak = streak;
        updates.lastActiveDate = lastActiveDate;
      }

      const merged = { ...current, ...updates };
      await ref.set(merged, { merge: true });

      return sendJson(res, 200, { progress: merged });
    } catch (err) {
      console.error('PUT /api/progress error:', err);
      return sendJson(res, 500, { error: 'Không thể lưu tiến độ học tập.' });
    }
  }

  return sendJson(res, 405, { error: 'Method Not Allowed' });
}
