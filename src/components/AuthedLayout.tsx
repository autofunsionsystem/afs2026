import React, { useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, Loader2, LogOut, MailCheck, RefreshCw, Shield } from 'lucide-react';
import { toast } from 'sonner';
import { ClientFinderLogo } from './AuthShell';
import { Button } from './ui/Button';
import { useAuth } from '../contexts/AuthContext';

export function AuthedLayout() {
  const { user, profile, authReady, logout, refreshUser, resendVerificationEmail } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin text-primary" />
          <span>Đang kiểm tra phiên đăng nhập…</span>
        </div>
      </div>
    );
  }

  if (!user) {
    const returnTo = `${location.pathname}${location.search}${location.hash}`;
    const target = returnTo && returnTo !== '/'
      ? `/login?returnTo=${encodeURIComponent(returnTo)}`
      : '/login';
    return <Navigate to={target} replace />;
  }

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch {
      toast.error('Không thể đăng xuất, vui lòng thử lại.');
    }
  };

  if (!user.emailVerified) {
    const handleCheck = async () => {
      setChecking(true);
      try {
        const refreshed = await refreshUser();
        if (refreshed?.emailVerified) {
          toast.success('Email đã được xác thực.');
        } else {
          toast.error('Email chưa được xác thực. Vui lòng kiểm tra hộp thư.');
        }
      } catch {
        toast.error('Không thể kiểm tra trạng thái xác thực.');
      } finally {
        setChecking(false);
      }
    };

    const handleResend = async () => {
      setResending(true);
      try {
        await resendVerificationEmail();
        toast.success('Đã gửi lại email xác thực.');
      } catch {
        toast.error('Chưa thể gửi lại email. Vui lòng đợi ít phút.');
      } finally {
        setResending(false);
      }
    };

    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col">
        <header className="w-full border-b border-border bg-background/95 sticky top-0 z-30">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <ClientFinderLogo />
            <Button variant="outline" size="sm" onClick={handleLogout}>
              <LogOut className="w-3.5 h-3.5" />
              Đăng xuất
            </Button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-[4px] border border-border bg-card p-6 sm:p-8 space-y-5">
            <div className="space-y-2">
              <p className="mono-label text-primary">Access Pending</p>
              <h1 className="font-display text-2xl font-bold tracking-tight">
                Tài khoản chưa được xác thực
              </h1>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Địa chỉ <span className="font-mono text-foreground">{user.email}</span> chưa hoàn tất bước xác thực email nên chưa thể truy cập sổ danh bạ.
              </p>
            </div>
            <div className="rounded-[4px] border border-primary/30 bg-primary/10 p-3.5 flex items-start gap-3 text-xs leading-relaxed">
              <MailCheck className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <span>Vui lòng nhấn liên kết xác thực được gửi vào hộp thư rồi bấm nút kiểm tra bên dưới.</span>
            </div>
            <div className="space-y-2.5">
              <Button variant="primary" className="w-full" onClick={handleCheck} disabled={checking}>
                {checking ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                Tôi đã xác thực email
              </Button>
              <Button variant="outline" className="w-full" onClick={handleResend} disabled={resending}>
                {resending ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                Gửi lại email xác thực
              </Button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const displayName =
    profile?.displayName?.trim() ||
    user.displayName?.trim() ||
    user.email?.split('@')[0] ||
    'Người dùng';

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="w-full border-b border-border bg-background/95 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-[4px]"
          >
            <ClientFinderLogo />
          </Link>

          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <Link
              to="/mfa"
              title="Thiết lập bảo mật hai lớp"
              className="hidden sm:inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors truncate max-w-[220px]"
            >
              <Shield className="w-3.5 h-3.5 shrink-0 text-primary" />
              <span className="truncate">{displayName}</span>
            </Link>
            <span className="sm:hidden text-xs text-muted-foreground truncate max-w-[120px]">
              {displayName}
            </span>
            <Button variant="outline" size="sm" onClick={handleLogout}>
              <LogOut className="w-3.5 h-3.5" />
              <span>Đăng xuất</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <Outlet />
      </main>
    </div>
  );
}
