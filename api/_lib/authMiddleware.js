import { getFirebaseAdmin } from './firebaseAdmin.js';

function getServerAdminEmails() {
  const raw = [process.env.ADMIN_EMAILS, process.env.ADMIN_EMAIL].filter(Boolean).join(',');
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

function isAutoApproveEnabled() {
  return String(process.env.AUTO_APPROVE_USERS || 'false').toLowerCase() === 'true';
}

export function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

export async function parseJsonBody(req) {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  if (typeof req.on !== 'function') {
    return {};
  }
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        req.destroy();
        resolve({});
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

/**
 * Verifies Firebase ID token, syncs user profile in Firestore `users/{uid}`,
 * and enforces optional `requireApproved` and `requireAdmin` gates.
 */
export async function requireAuth(req, res, { requireApproved = true, requireAdmin = false } = {}) {
  const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    sendJson(res, 401, { error: 'Thiếu token xác thực (Authorization Bearer).' });
    return null;
  }

  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    sendJson(res, 401, { error: 'Token xác thực không hợp lệ.' });
    return null;
  }

  let auth;
  let db;
  let storage;
  let storageBucketName;
  try {
    const admin = getFirebaseAdmin();
    auth = admin.auth;
    db = admin.db;
    storage = admin.storage;
    storageBucketName = admin.storageBucketName;
  } catch (err) {
    sendJson(res, 503, {
      error: 'Backend chưa được cấu hình Firebase Admin SDK.',
      code: 'BACKEND_NOT_CONFIGURED',
    });
    return null;
  }

  let decoded;
  try {
    decoded = await auth.verifyIdToken(idToken);
  } catch (err) {
    sendJson(res, 401, { error: 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ.' });
    return null;
  }

  const uid = decoded.uid;
  const email = (decoded.email || '').trim().toLowerCase();
  if (!email) {
    sendJson(res, 403, { error: 'Tài khoản không có email hợp lệ.' });
    return null;
  }

  const now = new Date().toISOString();
  const serverAdminEmails = getServerAdminEmails();
  const isEnvAdmin = serverAdminEmails.includes(email);

  const userRef = db.collection('users').doc(uid);
  const userSnap = await userRef.get();

  let userData;

  if (userSnap.exists) {
    const existing = userSnap.data();
    const shouldBeAdmin = isEnvAdmin || existing.role === 'admin';
    userData = {
      ...existing,
      uid,
      email,
      name: decoded.name || existing.name || email.split('@')[0],
      picture:
        decoded.picture ||
        existing.picture ||
        `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(email)}`,
      role: shouldBeAdmin ? 'admin' : 'user',
      status: shouldBeAdmin ? 'approved' : existing.status || 'pending',
      lastLoginAt: now,
    };
    await userRef.set(userData, { merge: true });
  } else {
    // Check if email was pre-invited as admin
    const inviteRef = db.collection('admin_invites').doc(email);
    const inviteSnap = await inviteRef.get();
    const isInvitedAdmin = inviteSnap.exists;
    const isAdminUser = isEnvAdmin || isInvitedAdmin;
    const initialStatus = isAdminUser || isAutoApproveEnabled() ? 'approved' : 'pending';

    userData = {
      uid,
      id: uid,
      email,
      name: decoded.name || email.split('@')[0],
      picture:
        decoded.picture ||
        `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(email)}`,
      role: isAdminUser ? 'admin' : 'user',
      status: initialStatus,
      createdAt: now,
      approvedAt: initialStatus === 'approved' ? now : null,
      lastLoginAt: now,
    };
    await userRef.set(userData);
    if (isInvitedAdmin) {
      await inviteRef.delete().catch(() => {});
    }
  }

  if (requireAdmin && userData.role !== 'admin') {
    sendJson(res, 403, { error: 'Bạn không có quyền quản trị viên (Admin).' });
    return null;
  }

  if (requireApproved && userData.status !== 'approved' && userData.role !== 'admin') {
    sendJson(res, 403, {
      error:
        userData.status === 'rejected'
          ? 'Tài khoản của bạn đã bị từ chối truy cập.'
          : 'Tài khoản đang chờ quản trị viên phê duyệt.',
      status: userData.status,
    });
    return null;
  }

  return { uid, user: userData, db, auth, storage, storageBucketName };
}
