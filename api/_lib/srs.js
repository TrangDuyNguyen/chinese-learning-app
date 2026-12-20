/**
 * SM-2 Spaced Repetition Algorithm
 * Ratings:
 *   1 = Again (Quên)
 *   2 = Hard  (Khó)
 *   3 = Good  (Tốt)
 *   4 = Easy  (Dễ)
 */
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MS_PER_MINUTE = 60 * 1000;

export const DEFAULT_PROGRESS = {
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

export function mergeDailyActivity(prevDaily = {}, todayStr = null, delta = {}) {
  const dateKey =
    typeof todayStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(todayStr)
      ? todayStr
      : new Date().toISOString().slice(0, 10);

  const safePrev = prevDaily && typeof prevDaily === 'object' && !Array.isArray(prevDaily) ? prevDaily : {};
  const existing = safePrev[dateKey] || { cards: 0, chars: 0, quizQuestions: 0 };

  const nextEntry = {
    cards: Math.max(0, (Number(existing.cards) || 0) + (Number(delta.cards) || 0)),
    chars: Math.max(0, (Number(existing.chars) || 0) + (Number(delta.chars) || 0)),
    quizQuestions: Math.max(0, (Number(existing.quizQuestions) || 0) + (Number(delta.quizQuestions) || 0)),
  };

  // Keep at most 60 recent days to avoid unbounded Firestore document growth
  const merged = { ...safePrev, [dateKey]: nextEntry };
  const keys = Object.keys(merged).sort();
  if (keys.length > 60) {
    for (const k of keys.slice(0, keys.length - 60)) {
      delete merged[k];
    }
  }
  return merged;
}

export function calculateNextReview(prevCard = null, rating, nowMs = Date.now()) {
  const validRating = [1, 2, 3, 4].includes(Number(rating)) ? Number(rating) : 3;

  let easeFactor = typeof prevCard?.easeFactor === 'number' ? prevCard.easeFactor : 2.5;
  let interval = typeof prevCard?.interval === 'number' ? prevCard.interval : 0;
  let repetitions = typeof prevCard?.repetitions === 'number' ? prevCard.repetitions : 0;
  let lapses = typeof prevCard?.lapses === 'number' ? prevCard.lapses : 0;

  let nextReviewMs;

  if (validRating === 1) {
    // Again: reset repetitions, review in 10 minutes
    repetitions = 0;
    interval = 0;
    lapses += 1;
    easeFactor = Math.max(1.3, easeFactor - 0.2);
    nextReviewMs = nowMs + 10 * MS_PER_MINUTE;
  } else {
    if (repetitions === 0) {
      interval = validRating === 2 ? 1 : validRating === 3 ? 1 : 4;
    } else if (repetitions === 1) {
      interval = validRating === 2 ? 3 : validRating === 3 ? 6 : 10;
    } else {
      const multiplier = validRating === 2 ? 1.2 : validRating === 4 ? easeFactor * 1.3 : easeFactor;
      interval = Math.max(1, Math.round(interval * multiplier));
    }

    repetitions += 1;

    // SM-2 ease factor update mapped from 1..4 to quality 2..5
    const q = validRating === 2 ? 3 : validRating === 3 ? 4 : 5;
    easeFactor = easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
    easeFactor = Math.max(1.3, Math.round(easeFactor * 100) / 100);

    nextReviewMs = nowMs + interval * MS_PER_DAY;
  }

  return {
    easeFactor,
    interval,
    repetitions,
    lapses,
    lastRating: validRating,
    lastReviewedAt: new Date(nowMs).toISOString(),
    nextReviewAt: new Date(nextReviewMs).toISOString(),
  };
}

/**
 * Computes updated daily study streak based on YYYY-MM-DD (UTC+7 / client date)
 */
export function computeUpdatedStreak(prevStreak = 0, lastActiveDate = null, todayStr = null) {
  const today = todayStr || new Date().toISOString().slice(0, 10);
  if (!lastActiveDate) {
    return { streak: 1, lastActiveDate: today };
  }
  if (lastActiveDate === today) {
    return { streak: Math.max(1, prevStreak), lastActiveDate: today };
  }

  const prevMs = Date.parse(`${lastActiveDate}T00:00:00Z`);
  const todayMs = Date.parse(`${today}T00:00:00Z`);
  const diffDays = Math.round((todayMs - prevMs) / MS_PER_DAY);

  if (diffDays === 1) {
    return { streak: prevStreak + 1, lastActiveDate: today };
  }
  if (diffDays > 1) {
    return { streak: 1, lastActiveDate: today };
  }
  // Clock skew / past date
  return { streak: Math.max(1, prevStreak), lastActiveDate };
}
