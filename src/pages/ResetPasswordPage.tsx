import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { confirmPasswordReset, verifyPasswordResetCode } from 'firebase/auth';
import { AlertCircle, CheckCircle2, KeyRound, Loader2 } from 'lucide-react';
import { AuthShell, UnderlineField, mapAuthError } from '../components/AuthShell';
import { Button } from '../components/ui/Button';
import { auth } from '../lib/firebase';
import { resetPasswordSchema } from '../lib/types';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const oobCode = searchParams.get('oobCode') ?? '';

  const [checking, setChecking] = useState(Boolean(oobCode));
  const [targetEmail, setTargetEmail] = useState('');
  const [codeError, setCodeError] = useState(
    oobCode ? '' : 'Liên kết đặt lại mật khẩu thiếu mã xác thực. Vui lòng yêu cầu gửi lại email.'
  );

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ password?: string; confirmPassword?: string }>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!oobCode) return;
    let active = true;
    setChecking(true);
    verifyPasswordResetCode(auth, oobCode)
      .then((email) => {
        if (active) setTargetEmail(email);
      })
      .catch((err) => {
        if (active) setCodeError(mapAuthError(err));
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [oobCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setFormError('');

    const parsed = resetPasswordSchema.safeParse({ password, confirmPassword });
    if (!parsed.success) {
      const next: { password?: string; confirmPassword?: string } = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'password') next.password = issue.message;
        if (issue.path[0] === 'confirmPassword') next.confirmPassword = issue.message;
      }
      setFieldErrors(next);
      return;
    }

    setSubmitting(true);
    try {
      await confirmPasswordReset(auth, oobCode, parsed.data.password);
      setDone(true);
    } catch (err) {
      setFormError(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Password Reset"
      title="Đặt lại mật khẩu"
      description={
        targetEmail
          ? `Tạo mật khẩu mới cho tài khoản ${targetEmail}.`
          : 'Tạo mật khẩu mới để khôi phục quyền truy cập ClientFinder.'
      }
      footer={
        <Link to="/login" className="text-primary hover:underline font-medium">
          Quay lại đăng nhập
        </Link>
      }
    >
      {checking ? (
        <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin text-primary" />
          Đang kiểm tra liên kết…
        </div>
      ) : codeError ? (
        <div className="space-y-4">
          <div
            role="alert"
            className="rounded-[4px] border border-destructive/40 bg-destructive/10 p-4 flex items-start gap-3 text-xs text-destructive leading-relaxed"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{codeError}</span>
          </div>
          <Link to="/forgot-password" className="block">
            <Button variant="primary" className="w-full">
              Yêu cầu liên kết mới
            </Button>
          </Link>
        </div>
      ) : done ? (
        <div className="space-y-4">
          <div className="rounded-[4px] border border-primary/30 bg-primary/10 p-4 flex items-start gap-3 text-xs leading-relaxed">
            <CheckCircle2 className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-medium text-foreground">Đổi mật khẩu thành công</p>
              <p className="text-muted-foreground">
                Bạn có thể đăng nhập ngay bằng mật khẩu mới.
              </p>
            </div>
          </div>
          <Link to="/login" className="block">
            <Button variant="primary" className="w-full">
              Đến trang đăng nhập
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <UnderlineField
            id="reset-password"
            label="Mật khẩu mới"
            type="password"
            value={password}
            onChange={setPassword}
            placeholder="Tối thiểu 6 ký tự"
            autoFocus
            autoComplete="new-password"
            error={fieldErrors.password}
            disabled={submitting}
          />
          <UnderlineField
            id="reset-confirm"
            label="Xác nhận mật khẩu mới"
            type="password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            placeholder="Nhập lại mật khẩu mới"
            autoComplete="new-password"
            error={fieldErrors.confirmPassword}
            disabled={submitting}
          />

          {formError && (
            <div
              role="alert"
              className="rounded-[4px] border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs text-destructive"
            >
              {formError}
            </div>
          )}

          <Button type="submit" variant="primary" className="w-full h-11" disabled={submitting}>
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <KeyRound className="w-4 h-4" />
            )}
            {submitting ? 'Đang cập nhật…' : 'Lưu mật khẩu mới'}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
