import React, { useState } from 'react';
import {
  Lock,
  Clock,
  XCircle,
  ShieldCheck,
  RotateCw,
  LogOut,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import GoogleAuthButton from './GoogleAuthButton';

export default function AuthGate({ children }) {
  const {
    currentUser,
    authLoading,
    backendError,
    isApproved,
    isPending,
    isRejected,
    refreshMe,
    logout,
  } = useAuth();

  const [checking, setChecking] = useState(false);

  const handleRefreshStatus = async () => {
    setChecking(true);
    await refreshMe();
    setChecking(false);
  };

  // 0. LOADING SESSION FROM BACKEND
  if (authLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-red-950 to-slate-900 text-white flex flex-col items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-amber-400 animate-spin" />
          <p className="text-xs text-slate-300 font-medium">Đang xác thực phiên học tập...</p>
        </div>
      </div>
    );
  }

  // 1. APPROVED: RENDER FULL APPLICATION
  if (currentUser && isApproved) {
    return (
      <>
        {backendError && currentUser.isLocalDevFallback && (
          <div className="bg-amber-500 text-slate-950 text-xs font-semibold px-4 py-1.5 text-center">
            {backendError}
          </div>
        )}
        {children}
      </>
    );
  }

  // 2. PENDING APPROVAL SCREEN
  if (currentUser && isPending) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-red-950 to-slate-900 text-white flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full space-y-6 bg-slate-900/85 backdrop-blur-xl border border-amber-500/30 p-8 rounded-3xl shadow-2xl text-center">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-300 mx-auto">
            <Clock className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-black text-white">Tài Khoản Đang Chờ Phê Duyệt</h1>
            <p className="text-xs text-slate-300 leading-relaxed">
              Tài khoản <strong className="text-amber-300">{currentUser.email}</strong> đã đăng ký thành công.
              Vui lòng chờ quản trị viên chấp thuận để mở khóa lộ trình học.
            </p>
          </div>
          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleRefreshStatus}
              disabled={checking}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-all disabled:opacity-60"
            >
              <RotateCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
              <span>{checking ? 'Đang kiểm tra...' : 'Kiểm tra lại trạng thái'}</span>
            </button>
            <button
              type="button"
              onClick={logout}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 font-semibold text-xs transition-all"
            >
              <LogOut className="w-4 h-4" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. REJECTED SCREEN
  if (currentUser && isRejected) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-red-950 to-slate-900 text-white flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full space-y-6 bg-slate-900/85 backdrop-blur-xl border border-rose-500/30 p-8 rounded-3xl shadow-2xl text-center">
          <div className="w-16 h-16 rounded-2xl bg-rose-500/20 border border-rose-400/30 flex items-center justify-center text-rose-300 mx-auto">
            <XCircle className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-black text-white">Yêu Cầu Truy Cập Bị Từ Chối</h1>
            <p className="text-xs text-slate-300 leading-relaxed">
              Tài khoản <strong className="text-rose-300">{currentUser.email}</strong> hiện chưa được cấp quyền truy cập.
              Vui lòng liên hệ quản trị viên nếu bạn cho rằng đây là nhầm lẫn.
            </p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 font-semibold text-xs transition-all"
          >
            <LogOut className="w-4 h-4" />
            <span>Đăng xuất & đổi tài khoản khác</span>
          </button>
        </div>
      </div>
    );
  }

  // 4. NOT LOGGED IN: SHOW OFFICIAL GOOGLE LOGIN PAGE
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-red-950 to-slate-900 text-white flex flex-col items-center justify-center p-4 selection:bg-red-500 selection:text-white">
      <div className="max-w-md w-full space-y-6 bg-slate-900/85 backdrop-blur-xl border border-white/10 p-8 rounded-3xl shadow-2xl text-center">
        {/* Header */}
        <div className="text-center space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-red-600 to-amber-500 flex items-center justify-center text-white shadow-xl shadow-red-500/30 mx-auto font-hanzi font-bold text-3xl">
            汉
          </div>

          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500/20 border border-red-500/30 text-red-300 text-xs font-semibold">
              <Lock className="w-3.5 h-3.5" />
              <span>Học Viện Tiếng Trung Trực Tuyến</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight text-white mt-2">
              Hán Ngữ Zero to Hero
            </h1>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              Đăng nhập bằng tài khoản Google để bắt đầu lộ trình học bài bản từ con số 0 và đồng bộ tiến độ đa thiết bị.
            </p>
          </div>
        </div>

        {/* Backend Error Notice if any */}
        {backendError && (
          <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-left flex items-start gap-2.5 text-xs text-rose-200">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{backendError}</span>
          </div>
        )}

        {/* MAIN GOOGLE SIGN-IN BUTTON CONTAINER */}
        <div className="p-6 rounded-2xl bg-white/5 border border-white/10 space-y-4">
          <p className="text-xs text-slate-300">
            Bấm nút bên dưới để xác thực an toàn qua tài khoản <strong className="text-white">Google</strong>:
          </p>

          <div className="flex justify-center py-1">
            <GoogleAuthButton />
          </div>

          <div className="pt-3 border-t border-white/10 flex items-center justify-center gap-1.5 text-[11px] text-slate-400 font-medium">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Xác thực Token bảo mật qua máy chủ</span>
          </div>
        </div>
      </div>
    </div>
  );
}
