import React, { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { getMultiFactorResolver, type MultiFactorError } from 'firebase/auth';
import { Loader2, LogIn } from 'lucide-react';
import { AuthShell, GoogleGlyph, UnderlineField, mapAuthError } from '../components/AuthShell';
import { Button } from '../components/ui/Button';
import { useAuth } from '../contexts/AuthContext';
import { auth } from '../lib/firebase';
import { loginFormSchema } from '../lib/types';
import { safeReturnTo } from '../lib/utils';

export function LoginPage() {
  const { user, authReady, loginWithGoogle, loginWithEmail, setMfaResolver } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const returnTo = safeReturnTo(searchParams.get('returnTo'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState<'email' | 'google' | null>(null);

  if (authReady && user) {
    return <Navigate to={returnTo} replace />;
  }

  const handleGoogleSignIn = async () => {
    setFormError('');
    setSubmitting('google');
    try {
      await loginWithGoogle();
      navigate(returnTo, { replace: true });
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/multi-factor-auth-required') {
        setMfaResolver(getMultiFactorResolver(auth, err as MultiFactorError));
        navigate(`/mfa?returnTo=${encodeURIComponent(returnTo)}`, { replace: true });
        return;
      }
      setFormError(mapAuthError(err));
    } finally {
      setSubmitting(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFieldErrors({});

    const parsed = loginFormSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrors: { email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'email') nextErrors.email = issue.message;
        if (issue.path[0] === 'password') nextErrors.password = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting('email');
    try {
      await loginWithEmail(parsed.data.email, parsed.data.password);
      navigate(returnTo, { replace: true });
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/multi-factor-auth-required') {
        setMfaResolver(getMultiFactorResolver(auth, err as MultiFactorError));
        navigate(`/mfa?returnTo=${encodeURIComponent(returnTo)}`, { replace: true });
        return;
      }
      setFormError(mapAuthError(err));
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <AuthShell
      eyebrow="Access Control"
      title="Đăng nhập ClientFinder"
      description="Truy cập sổ danh bạ công ty khách hàng và bản đồ vị trí nội bộ."
      footer={
        <span>
          Chưa có tài khoản?{' '}
          <Link
            to={`/register${returnTo !== '/' ? `?returnTo=${encodeURIComponent(returnTo)}` : ''}`}
            className="text-primary hover:underline font-medium"
          >
            Đăng ký tài khoản
          </Link>
        </span>
      }
    >
      <div className="space-y-5">
        <Button
          variant="outline"
          className="w-full h-11"
          onClick={handleGoogleSignIn}
          disabled={submitting !== null}
        >
          {submitting === 'google' ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <GoogleGlyph />
          )}
          Tiếp tục với Google
        </Button>

        <div className="flex items-center gap-3">
          <div className="h-px flex-1 bg-border" />
          <span className="mono-label">Hoặc email</span>
          <div className="h-px flex-1 bg-border" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <UnderlineField
            id="login-email"
            label="Email"
            type="email"
            value={email}
            onChange={setEmail}
            placeholder="nhanvien@congty.vn"
            autoComplete="email"
            error={fieldErrors.email}
            disabled={submitting !== null}
          />
          <div className="space-y-1.5">
            <UnderlineField
              id="login-password"
              label="Mật khẩu"
              type="password"
              value={password}
              onChange={setPassword}
              placeholder="••••••••"
              autoComplete="current-password"
              error={fieldErrors.password}
              disabled={submitting !== null}
            />
            <div className="flex justify-end">
              <Link
                to="/forgot-password"
                className="text-xs text-muted-foreground hover:text-primary transition-colors"
              >
                Quên mật khẩu?
              </Link>
            </div>
          </div>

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
              <LogIn className="w-4 h-4" />
            )}
            {submitting === 'email' ? 'Đang đăng nhập…' : 'Đăng nhập'}
          </Button>
        </form>
      </div>
    </AuthShell>
  );
}
