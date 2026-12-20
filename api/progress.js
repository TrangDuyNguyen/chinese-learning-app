import { requireAuth, sendJson, parseJsonBody } from './_lib/authMiddleware.js';
import { computeUpdatedStreak, DEFAULT_PROGRESS, mergeDailyActivity } from './_lib/srs.js';

function sanitizeBooleanMap(input, maxKeyLen = 120, maxEntries = 500) {
  const sanitized = {};
  let count = 0;
  for (const [k, v] of Object.entries(input)) {
    if (count >= maxEntries) break;
    if (typeof k === 'string' && k.length > 0 && k.length <= maxKeyLen) {
      sanitized[k] = Boolean(v);
      count += 1;
    }
  }
  return sanitized;
}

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

      const todayStr =
        typeof body.clientDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.clientDate)
          ? body.clientDate
          : undefined;

      const updates = {
        updatedAt: new Date().toISOString(),
      };

      if (body.milestones && typeof body.milestones === 'object' && !Array.isArray(body.milestones)) {
        updates.milestones = sanitizeBooleanMap(body.milestones, 200, 200);
      }

      if (body.pinyinMastered && typeof body.pinyinMastered === 'object' && !Array.isArray(body.pinyinMastered)) {
        updates.pinyinMastered = sanitizeBooleanMap(body.pinyinMastered, 60, 500);
      }

      if (body.grammarMastered && typeof body.grammarMastered === 'object' && !Array.isArray(body.grammarMastered)) {
        updates.grammarMastered = sanitizeBooleanMap(body.grammarMastered, 60, 100);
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

      let nextDaily = current.dailyActivity || {};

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

        if (completed) {
          nextDaily = mergeDailyActivity(nextDaily, todayStr, { chars: 1 });
          updates.dailyActivity = nextDaily;
        }
      }

      if (body.activityDelta && typeof body.activityDelta === 'object') {
        nextDaily = mergeDailyActivity(nextDaily, todayStr, body.activityDelta);
        updates.dailyActivity = nextDaily;
      }

      // Update daily streak if activity occurred
      if (body.touchStreak !== false) {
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
