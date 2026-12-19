import { requireAuth, sendJson } from './_lib/authMiddleware.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { error: 'Method Not Allowed' });
  }

  // Allow pending/rejected users to read their own status so AuthGate shows the right screen
  const ctx = await requireAuth(req, res, { requireApproved: false });
  if (!ctx) return;

  const { uid, user, db } = ctx;

  // Only load learning progress & admin pending count if user is approved
  if (user.status !== 'approved' && user.role !== 'admin') {
    return sendJson(res, 200, { user, progress: null, pendingCount: 0 });
  }

  try {
    const [progressSnap, pendingSnap] = await Promise.all([
      db.collection('progress').doc(uid).get(),
      user.role === 'admin'
        ? db.collection('users').where('status', '==', 'pending').count().get()
        : Promise.resolve(null),
    ]);

    const progress = progressSnap.exists
      ? progressSnap.data()
      : {
          milestones: {},
          studyPlan: {},
          streak: 0,
          lastActiveDate: null,
          writingStats: { completedChars: 0, correctStrokes: 0, mistakes: 0, chars: {} },
        };

    const pendingCount = pendingSnap ? pendingSnap.data().count : 0;

    return sendJson(res, 200, { user, progress, pendingCount });
  } catch (err) {
    console.error('GET /api/me error:', err);
    return sendJson(res, 500, { error: 'Không thể tải thông tin tài khoản.' });
  }
}
