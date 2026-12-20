import { requireAuth, sendJson, parseJsonBody } from './_lib/authMiddleware.js';
import { calculateNextReview, computeUpdatedStreak, mergeDailyActivity } from './_lib/srs.js';

export default async function handler(req, res) {
  const ctx = await requireAuth(req, res, { requireApproved: true });
  if (!ctx) return;

  const { uid, db } = ctx;
  const srsRef = db.collection('srs').doc(uid);

  if (req.method === 'GET') {
    try {
      const snap = await srsRef.get();
      const data = snap.exists ? snap.data() : { cards: {}, quizHistory: [] };
      const cards = data.cards || {};
      const now = Date.now();

      const dueWordIds = Object.entries(cards)
        .filter(([, card]) => !card.nextReviewAt || Date.parse(card.nextReviewAt) <= now)
        .map(([wordId]) => wordId);

      return sendJson(res, 200, {
        cards,
        dueWordIds,
        quizHistory: (data.quizHistory || []).slice(0, 20),
      });
    } catch (err) {
      console.error('GET /api/srs error:', err);
      return sendJson(res, 500, { error: 'Không thể tải dữ liệu SRS.' });
    }
  }

  if (req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      const action = body.action || 'review';
      const snap = await srsRef.get();
      const data = snap.exists ? snap.data() : { cards: {}, quizHistory: [] };
      const todayStr =
        typeof body.clientDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.clientDate)
          ? body.clientDate
          : undefined;

      if (action === 'review') {
        const wordId = String(body.wordId || '').trim();
        const rating = Number(body.rating);
        if (!wordId || ![1, 2, 3, 4].includes(rating)) {
          return sendJson(res, 400, { error: 'wordId và rating (1..4) là bắt buộc.' });
        }

        const prevCard = data.cards?.[wordId] || null;
        const nextCard = calculateNextReview(prevCard, rating);

        const nextCards = {
          ...(data.cards || {}),
          [wordId]: nextCard,
        };

        await srsRef.set(
          {
            cards: nextCards,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );

        // Touch daily streak & dailyActivity.cards
        const progressRef = db.collection('progress').doc(uid);
        const progressSnap = await progressRef.get();
        const currProg = progressSnap.exists ? progressSnap.data() : {};
        const streakUpdate = computeUpdatedStreak(currProg.streak || 0, currProg.lastActiveDate, todayStr);
        const dailyActivity = mergeDailyActivity(currProg.dailyActivity || {}, todayStr, { cards: 1 });
        await progressRef.set({ ...streakUpdate, dailyActivity }, { merge: true });

        return sendJson(res, 200, {
          wordId,
          card: nextCard,
          cards: nextCards,
          streak: streakUpdate.streak,
          dailyActivity,
        });
      }

      if (action === 'quiz') {
        const score = Math.max(0, Number(body.score) || 0);
        const total = Math.max(1, Number(body.total) || 1);
        const level = String(body.level || 'ALL').slice(0, 20);

        const entry = {
          score,
          total,
          level,
          accuracy: Math.round((score / total) * 100),
          completedAt: new Date().toISOString(),
        };

        const quizHistory = [entry, ...(data.quizHistory || [])].slice(0, 20);
        await srsRef.set({ quizHistory, updatedAt: new Date().toISOString() }, { merge: true });

        // Touch daily streak & dailyActivity.quizQuestions
        const progressRef = db.collection('progress').doc(uid);
        const progressSnap = await progressRef.get();
        const currProg = progressSnap.exists ? progressSnap.data() : {};
        const streakUpdate = computeUpdatedStreak(currProg.streak || 0, currProg.lastActiveDate, todayStr);
        const dailyActivity = mergeDailyActivity(currProg.dailyActivity || {}, todayStr, { quizQuestions: total });
        await progressRef.set({ ...streakUpdate, dailyActivity }, { merge: true });

        return sendJson(res, 200, { entry, quizHistory, dailyActivity });
      }

      return sendJson(res, 400, { error: 'Hành động không hợp lệ.' });
    } catch (err) {
      console.error('POST /api/srs error:', err);
      return sendJson(res, 500, { error: 'Không thể cập nhật dữ liệu SRS.' });
    }
  }

  return sendJson(res, 405, { error: 'Method Not Allowed' });
}
