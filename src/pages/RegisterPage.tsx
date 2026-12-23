import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Loader2, MailCheck, RefreshCw, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { AuthShell, GoogleGlyph, UnderlineField, mapAuthError } from '../components/AuthShell';
import { Button } from '../components/ui/Button';
import { useAuth } from '../contexts/AuthContext';
import { registerFormSchema } from '../lib/types';
import { safeReturnTo } from '../lib/utils';

export function RegisterPage() {
  const {
    user,
    authReady,
    registerWithEmail,
    loginWithGoogle,
    resendVerificationEmail,
    refreshUser,
  } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const returnTo = safeReturnTo(searchParams.get('returnTo'));

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [step, setStep] = useState<'form' | 'verify'>('form');
  const [submitting, setSubmitting] = useState<'email' | 'google' | 'check' | 'resend' | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((prev) => prev - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  if (authReady && user && user.emailVerified && step === 'form') {
    return <Navigate to={returnTo} replace />;
  }

  const handleGoogle = async () => {
    setFormError('');
    setSubmitting('google');
    try {
      await loginWithGoogle();
      navigate(returnTo, { replace: true });
    } catch (err) {
      setFormError(mapAuthError(err));
    } finally {
      setSubmitting(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFieldErrors({});

    const parsed = registerFormSchema.safeParse({
      displayName,
      email,
      password,
      confirmPassword,
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? '');
        if (key && !next[key]) next[key] = issue.message;
      }
      setFieldErrors(next);
      return;
    }

    setSubmitting('email');
    try {
      await registerWithEmail(parsed.data.displayName, parsed.data.email, parsed.data.password);
      setStep('verify');
      setCooldown(60);
      toast.success('Đã gửi email xác thực tới hộp thư của bạn.');
    } catch (err) {
      setFormError(mapAuthError(err));
    } finally {
      setSubmitting(null);
    }
  };

  const handleCheckVerified = async () => {
    setSubmitting('check');
    setFormError('');
    try {
      const updated = await refreshUser();
      if (updated?.emailVerified) {
        toast.success('Xác thực tài khoản thành công.');
        navigate(returnTo, { replace: true });
      } else {
        setFormError('Email chưa được xác thực. Vui lòng mở hộp thư và nhấn vào liên kết xác thực.');
      }
    } catch (err) {
      setFormError(mapAuthError(err));
    } finally {
      setSubmitting(null);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0) return;
    setSubmitting('resend');
    setFormError('');
    try {
      await resendVerificationEmail();
      setCooldown(60);
      toast.success('Đã gửi lại email xác thực.');
    } catch (err) {
      setFormError(mapAuthError(err));
    } finally {
      setSubmitting(null);
    }
  };

  if (step === 'verify' || (authReady && user && !user.emailVerified)) {
    return (
      <AuthShell
        eyebrow="Email Verification"
        title="Xác thực email"
        description={`Chúng tôi đã gửi liên kết xác thực đến ${user?.email ?? email}. Vui lòng mở email để kích hoạt tài khoản.`}
        footer={
          <Link to="/login" className="text-primary hover:underline font-medium">
            Quay lại đăng nhập
          </Link>
        }
      >
        <div className="space-y-4">
          <div className="rounded-[4px] border border-primary/30 bg-primary/10 p-4 flex items-start gap-3">
            <MailCheck className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <p className="text-xs text-foreground leading-relaxed">
              Sau khi nhấn vào liên kết xác thực trong hộp thư (kiểm tra cả mục Thư rác nếu chưa thấy), hãy bấm nút kiểm tra bên dưới để vào danh bạ.
            </p>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-[4px] border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs text-destructive"
            >
              {formError}
            </div>
          )}

          <Button
            variant="primary"
            className="w-full h-11"
            onClick={handleCheckVerified}
            disabled={submitting !== null}
          >
            {submitting === 'check' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            Tôi đã xác thực email
          </Button>

          <Button
            variant="outline"
            className="w-full h-10"
            onClick={handleResend}
            disabled={submitting !== null || cooldown > 0}
          >
            {submitting === 'resend' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4" />
            )}
            {cooldown > 0 ? `Gửi lại sau ${cooldown}s` : 'Gửi lại email xác thực'}
          </Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow="New Account"
      title="Đăng ký tài khoản"
      description="Tạo tài khoản nội bộ để lưu trữ và tra cứu danh bạ khách hàng."
      footer={
        <span>
          Đã có tài khoản?{' '}
          <Link to="/login" className="text-primary hover:underline font-medium">
            Đăng nhập
          </Link>
        </span>
      }
    >
      <div className="space-y-5">
        <Button
          variant="outline"
          className="w-full h-11"
          onClick={handleGoogle}
          disabled={submitting !== null}
        >
          {submitting === 'google' ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <GoogleGlyph />
          )}
          Đăng ký nhanh với Google
        </Button>

        <div className="flex items-center gap-3">
          <div className="h-px flex-1 bg-border" />
          <span className="mono-label">Hoặc email</span>
          <div className="h-px flex-1 bg-border" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <UnderlineField
            id="reg-name"
            label="Họ và tên"
            value={displayName}
            onChange={setDisplayName}
            placeholder="Nguyễn Văn A"
            autoComplete="name"
            error={fieldErrors.displayName}
            disabled={submitting !== null}
          />
          <UnderlineField
            id="reg-email"
            label="Email"
            type="email"
            value={email}
            onChange={setEmail}
            placeholder="nhanvien@congty.vn"
            autoComplete="email"
            error={fieldErrors.email}
            disabled={submitting !== null}
          />
          <UnderlineField
            id="reg-password"
            label="Mật khẩu"
            type="password"
            value={password}
            onChange={setPassword}
            placeholder="Tối thiểu 6 ký tự"
            autoComplete="new-password"
            error={fieldErrors.password}
            disabled={submitting !== null}
          />
          <UnderlineField
            id="reg-confirm"
            label="Xác nhận mật khẩu"
            type="password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            placeholder="Nhập lại mật khẩu"
            autoComplete="new-password"
            error={fieldErrors.confirmPassword}
            disabled={submitting !== null}
          />

          {formError && (
            <div
              role="alert"
              className="rounded-[4px] border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs text-destructive leading-relaxed"
            >
              {formError}
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            className="w-full h-11"
            disabled={submitting !== null}
          >
            {submitting === 'email' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <UserPlus className="w-4 h-4" />
            )}
            {submitting === 'email' ? 'Đang tạo tài khoản…' : 'Tạo tài khoản'}
          </Button>
        </form>
      </div>
    </AuthShell>
  );
}
