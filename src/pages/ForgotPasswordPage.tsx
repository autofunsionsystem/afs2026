import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Loader2, Send } from 'lucide-react';
import { AuthShell, UnderlineField, mapAuthError } from '../components/AuthShell';
import { Button } from '../components/ui/Button';
import { useAuth } from '../contexts/AuthContext';
import { forgotPasswordSchema } from '../lib/types';

export function ForgotPasswordPage() {
  const { sendResetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [formError, setFormError] = useState('');
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldError('');
    setFormError('');

    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? 'Email không hợp lệ.');
      return;
    }

    setSubmitting(true);
    try {
      await sendResetPassword(parsed.data.email);
      setSent(true);
    } catch (err) {
      setFormError(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Recovery"
      title="Quên mật khẩu"
      description="Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu."
      footer={
        <Link to="/login" className="text-primary hover:underline font-medium">
          Quay lại đăng nhập
        </Link>
      }
    >
      {sent ? (
        <div className="space-y-4">
          <div className="rounded-[4px] border border-primary/30 bg-primary/10 p-4 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs leading-relaxed">
              <p className="font-medium text-foreground">Đã gửi liên kết đặt lại mật khẩu</p>
              <p className="text-muted-foreground">
                Nếu địa chỉ <span className="font-mono text-foreground">{email}</span> tồn tại trong hệ thống, bạn sẽ nhận được email hướng dẫn trong ít phút.
              </p>
            </div>
          </div>
          <Button variant="outline" className="w-full" onClick={() => setSent(false)}>
            Gửi lại bằng email khác
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <UnderlineField
            id="forgot-email"
            label="Email tài khoản"
            type="email"
            value={email}
            onChange={setEmail}
            placeholder="nhanvien@congty.vn"
            autoFocus
            autoComplete="email"
            error={fieldError}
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
              <Send className="w-4 h-4" />
            )}
            {submitting ? 'Đang gửi yêu cầu…' : 'Gửi liên kết đặt lại'}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
