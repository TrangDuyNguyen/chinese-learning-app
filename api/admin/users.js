import { requireAuth, sendJson, parseJsonBody } from '../_lib/authMiddleware.js';

export default async function handler(req, res) {
  const ctx = await requireAuth(req, res, { requireApproved: true, requireAdmin: true });
  if (!ctx) return;

  const { uid: adminUid, db } = ctx;

  if (req.method === 'GET') {
    try {
      const snap = await db.collection('users').orderBy('createdAt', 'desc').get();
      const users = [];
      snap.forEach((docSnap) => {
        users.push({ uid: docSnap.id, ...docSnap.data() });
      });
      return sendJson(res, 200, { users });
    } catch (err) {
      // Fallback without orderBy if older docs lack createdAt
      try {
        const snap = await db.collection('users').get();
        const users = [];
        snap.forEach((docSnap) => {
          users.push({ uid: docSnap.id, ...docSnap.data() });
        });
        return sendJson(res, 200, { users });
      } catch (innerErr) {
        console.error('GET /api/admin/users error:', innerErr);
        return sendJson(res, 500, { error: 'Không thể tải danh sách người dùng.' });
      }
    }
  }

  if (req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      const { action, targetUid, email } = body;
      const now = new Date().toISOString();

      if (action === 'approve' && targetUid) {
        await db.collection('users').doc(targetUid).update({
          status: 'approved',
          approvedAt: now,
        });
        return sendJson(res, 200, { success: true });
      }

      if (action === 'reject' && targetUid) {
        if (targetUid === adminUid) {
          return sendJson(res, 400, { error: 'Không thể tự từ chối tài khoản của chính mình.' });
        }
        await db.collection('users').doc(targetUid).update({
          status: 'rejected',
        });
        return sendJson(res, 200, { success: true });
      }

      if (action === 'toggleAdmin' && targetUid) {
        if (targetUid === adminUid) {
          return sendJson(res, 400, { error: 'Không thể tự thay đổi quyền Admin của chính mình.' });
        }
        const targetRef = db.collection('users').doc(targetUid);
        const targetSnap = await targetRef.get();
        if (!targetSnap.exists) {
          return sendJson(res, 404, { error: 'Không tìm thấy tài khoản.' });
        }
        const currentRole = targetSnap.data().role;
        const newRole = currentRole === 'admin' ? 'user' : 'admin';
        await targetRef.update({
          role: newRole,
          status: 'approved',
          approvedAt: targetSnap.data().approvedAt || now,
        });
        return sendJson(res, 200, { success: true, role: newRole });
      }

      if (action === 'delete' && targetUid) {
        if (targetUid === adminUid) {
          return sendJson(res, 400, { error: 'Không thể tự xóa tài khoản của chính mình.' });
        }
        await db.collection('users').doc(targetUid).delete();
        return sendJson(res, 200, { success: true });
      }

      if (action === 'approveAllPending') {
        const pendingSnap = await db.collection('users').where('status', '==', 'pending').get();
        const batch = db.batch();
        pendingSnap.forEach((docSnap) => {
          batch.update(docSnap.ref, { status: 'approved', approvedAt: now });
        });
        await batch.commit();
        return sendJson(res, 200, { success: true, count: pendingSnap.size });
      }

      if (action === 'addAdmin' && email) {
        const normEmail = String(email).trim().toLowerCase();
        if (!normEmail || !normEmail.includes('@')) {
          return sendJson(res, 400, { error: 'Email không hợp lệ.' });
        }

        // If user already exists, promote them immediately
        const existingSnap = await db.collection('users').where('email', '==', normEmail).limit(1).get();
        if (!existingSnap.empty) {
          await existingSnap.docs[0].ref.update({
            role: 'admin',
            status: 'approved',
            approvedAt: now,
          });
          return sendJson(res, 200, { success: true, mode: 'promoted' });
        }

        // Otherwise store pre-authorized admin invite
        await db.collection('admin_invites').doc(normEmail).set({
          email: normEmail,
          invitedBy: adminUid,
          createdAt: now,
        });
        return sendJson(res, 200, { success: true, mode: 'invited' });
      }

      return sendJson(res, 400, { error: 'Hành động quản trị không hợp lệ.' });
    } catch (err) {
      console.error('POST /api/admin/users error:', err);
      return sendJson(res, 500, { error: 'Thao tác quản trị thất bại.' });
    }
  }

  return sendJson(res, 405, { error: 'Method Not Allowed' });
}
