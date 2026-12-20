import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  auth,
  signInWithGoogleFirebase,
  signInWithGoogleRedirectMode,
  signOutFirebase,
} from '../firebase';
import { getRedirectResult, onAuthStateChanged } from 'firebase/auth';
import { api } from '../services/api';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [backendError, setBackendError] = useState('');
  const [redirectAuthError, setRedirectAuthError] = useState('');

  // Server-synced progress snapshot loaded from /api/me
  const [initialProgress, setInitialProgress] = useState(null);

  // Admin state (only populated when an Admin opens the modal)
  const [users, setUsers] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState('');

  const syncUserFromBackend = useCallback(async (firebaseUser) => {
    if (!firebaseUser) {
      setCurrentUser(null);
      setInitialProgress(null);
      setUsers([]);
      setPendingCount(0);
      setBackendError('');
      setAuthLoading(false);
      return null;
    }

    setAuthLoading(true);
    setBackendError('');
    try {
      const data = await api.getMe();
      setCurrentUser(data.user);
      setInitialProgress(data.progress || null);
      setPendingCount(data.pendingCount || 0);
      return data.user;
    } catch (err) {
      console.error('Backend /api/me sync failed:', err);
      // Graceful fallback ONLY in local Vite dev when `vercel dev` isn't running
      if (import.meta.env.DEV && (err.status === 404 || err.status === 503 || err.name === 'TypeError')) {
        const devUser = {
          uid: firebaseUser.uid,
          email: (firebaseUser.email || '').toLowerCase(),
          name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Dev User',
          picture:
            firebaseUser.photoURL ||
            `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(firebaseUser.uid)}`,
          role: 'user',
          status: 'approved',
          isLocalDevFallback: true,
        };
        setCurrentUser(devUser);
        setBackendError('Đang chạy chế độ Local Dev (chưa kết nối /api/*). Chạy `vercel dev` để test đầy đủ Backend.');
        return devUser;
      }

      setBackendError(
        err.code === 'BACKEND_NOT_CONFIGURED'
          ? 'Hệ thống Backend chưa được cấu hình Firebase Admin SDK. Vui lòng thiết lập biến môi trường trên Vercel.'
          : err.message || 'Không thể xác thực tài khoản với máy chủ.'
      );
      setCurrentUser(null);
      return null;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    getRedirectResult(auth)
      .then((result) => {
        const hadPendingRedirect = (() => {
          try {
            const flag = sessionStorage.getItem('pending_redirect_auth');
            sessionStorage.removeItem('pending_redirect_auth');
            return flag === '1';
          } catch {
            return false;
          }
        })();

        if (result?.user) {
          syncUserFromBackend(result.user);
        } else if (hadPendingRedirect && !auth.currentUser) {
          setRedirectAuthError(
            'Trình duyệt đang chặn cookie bên thứ 3 nên "Đăng nhập chuyển hướng" không giữ được phiên. Vui lòng bấm nút trắng "Đăng nhập bằng Google" (Popup) ở trên để vào ngay.'
          );
        }
      })
      .catch((err) => {
        try {
          sessionStorage.removeItem('pending_redirect_auth');
        } catch {
          // ignore
        }
        console.error('Redirect auth result error:', err);
        const code = err.code || '';
        const msg = err.message || '';
        if (code.includes('auth/unauthorized-domain') || msg.includes('unauthorized-domain')) {
          setRedirectAuthError(
            `Tên miền "${window.location.hostname}" chưa được cấp phép trong Firebase! Vui lòng vào Firebase Console -> Authentication -> Settings -> Authorized domains để thêm tên miền này.`
          );
        } else {
          setRedirectAuthError(`Lỗi đăng nhập Google: ${msg || code}`);
        }
      });

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      syncUserFromBackend(firebaseUser);
    });

    return () => unsubscribe();
  }, [syncUserFromBackend]);

  const refreshMe = useCallback(async () => {
    if (!auth.currentUser) return null;
    return syncUserFromBackend(auth.currentUser);
  }, [syncUserFromBackend]);

  const loginWithGoogle = async () => {
    const { user, error, code } = await signInWithGoogleFirebase();
    if (error || !user) {
      return { success: false, error: error || 'Đăng nhập Google thất bại.', code };
    }
    return { success: true, user };
  };

  const loginWithGoogleRedirect = async () => {
    return signInWithGoogleRedirectMode();
  };

  const logout = async () => {
    await signOutFirebase();
    setCurrentUser(null);
    setInitialProgress(null);
    setUsers([]);
    setPendingCount(0);
    setBackendError('');
  };

  // --- Admin Operations (Server-enforced RBAC) ---
  const loadAdminUsers = useCallback(async () => {
    setAdminLoading(true);
    setAdminError('');
    try {
      const data = await api.adminListUsers();
      const list = data.users || [];
      setUsers(list);
      setPendingCount(list.filter((u) => u.status === 'pending').length);
      return list;
    } catch (err) {
      setAdminError(err.message || 'Không thể tải danh sách người dùng.');
      return [];
    } finally {
      setAdminLoading(false);
    }
  }, []);

  const runAdminAction = useCallback(
    async (payload) => {
      setAdminError('');
      try {
        const result = await api.adminAction(payload);
        await loadAdminUsers();
        return { success: true, ...result };
      } catch (err) {
        setAdminError(err.message || 'Thao tác quản trị thất bại.');
        return { success: false, error: err.message };
      }
    },
    [loadAdminUsers]
  );

  const approveUser = (targetUid) => runAdminAction({ action: 'approve', targetUid });
  const rejectUser = (targetUid) => runAdminAction({ action: 'reject', targetUid });
  const approveAllPending = () => runAdminAction({ action: 'approveAllPending' });
  const deleteUser = (targetUid) => runAdminAction({ action: 'delete', targetUid });
  const toggleAdminRole = (targetUid) => runAdminAction({ action: 'toggleAdmin', targetUid });
  const addAdminEmail = async (email) => {
    const res = await runAdminAction({ action: 'addAdmin', email });
    return res.success;
  };

  const isAdmin = currentUser?.role === 'admin';
  const isApproved = Boolean(currentUser && (currentUser.status === 'approved' || isAdmin));
  const isPending = Boolean(currentUser && currentUser.status === 'pending' && !isAdmin);
  const isRejected = Boolean(currentUser && currentUser.status === 'rejected' && !isAdmin);

  const value = {
    currentUser,
    authLoading,
    backendError,
    initialProgress,
    users,
    adminLoading,
    adminError,
    isApproved,
    isPending,
    isRejected,
    isAdmin,
    pendingCount,
    redirectAuthError,
    setRedirectAuthError,
    refreshMe,
    loginWithGoogle,
    loginWithGoogleRedirect,
    loadAdminUsers,
    approveUser,
    rejectUser,
    approveAllPending,
    deleteUser,
    toggleAdminRole,
    addAdminEmail,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export { AuthContext };

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
