import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  TotpMultiFactorGenerator,
  multiFactor,
  type TotpSecret,
} from 'firebase/auth';
import QRCode from 'qrcode';
import { ArrowLeft, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { AuthShell, UnderlineField, mapAuthError } from '../components/AuthShell';
import { Button } from '../components/ui/Button';
import { useAuth } from '../contexts/AuthContext';
import { safeReturnTo } from '../lib/utils';

export function MfaPage() {
  const { user, mfaResolver, setMfaResolver, refreshUser } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const returnTo = safeReturnTo(searchParams.get('returnTo'));

  // Challenge state (during sign-in)
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Enrollment state (when already signed in)
  const [secretObj, setSecretObj] = useState<TotpSecret | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [enrollLoading, setEnrollLoading] = useState(false);
  const [enrolledSuccess, setEnrolledSuccess] = useState(false);

  const enrolledFactors = user ? multiFactor(user).enrolledFactors : [];
  const hasTotp = enrolledFactors.length > 0;

  useEffect(() => {
    if (!secretObj || !user?.email) return;
    const uri = secretObj.generateQrCodeUrl(user.email, 'ClientFinder');
    QRCode.toDataURL(uri, {
      width: 200,
      margin: 2,
      color: { dark: '#09090b', light: '#fafafa' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [secretObj, user?.email]);

  const handleResolveChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaResolver) return;
    const cleanCode = otp.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Vui lòng nhập đủ 6 chữ số từ ứng dụng xác thực.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const hint = mfaResolver.hints[0];
      const assertion = TotpMultiFactorGenerator.assertionForSignIn(hint.uid, cleanCode);
      await mfaResolver.resolveSignIn(assertion);
      setMfaResolver(null);
      toast.success('Xác thực hai lớp thành công.');
      navigate(returnTo, { replace: true });
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartEnroll = async () => {
    if (!user) return;
    setError('');
    setEnrollLoading(true);
    try {
      const session = await multiFactor(user).getSession();
      const generated = await TotpMultiFactorGenerator.generateSecret(session);
      setSecretObj(generated);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/requires-recent-login') {
        setError('Vui lòng đăng xuất và đăng nhập lại trước khi bật xác thực hai lớp.');
      } else if (code === 'auth/unverified-email') {
        setError('Bạn cần xác thực email trước khi bật xác thực hai lớp.');
      } else if (code === 'auth/operation-not-allowed' || code === 'auth/unsupported-first-factor') {
        setError(
          'Xác thực hai lớp TOTP chưa được bật trong dự án Firebase (Authentication → Settings → Multi-factor authentication).'
        );
      } else {
        setError(mapAuthError(err));
      }
    } finally {
      setEnrollLoading(false);
    }
  };

  const handleConfirmEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !secretObj) return;
    const cleanCode = otp.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Vui lòng nhập đủ 6 chữ số từ ứng dụng xác thực.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const assertion = TotpMultiFactorGenerator.assertionForEnrollment(secretObj, cleanCode);
      await multiFactor(user).enroll(assertion, 'ClientFinder TOTP');
      await refreshUser();
      setEnrolledSuccess(true);
      setSecretObj(null);
      setOtp('');
      toast.success('Đã kích hoạt xác thực hai lớp.');
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  // Mode 1: Active MFA sign-in challenge
  if (mfaResolver) {
    return (
      <AuthShell
        eyebrow="Two-Factor Auth"
        title="Xác thực hai lớp"
        description="Nhập mã 6 chữ số từ ứng dụng xác thực (Google Authenticator / Authy) để hoàn tất đăng nhập."
        footer={
          <button
            type="button"
            onClick={() => {
              setMfaResolver(null);
              navigate('/login', { replace: true });
            }}
            className="text-primary hover:underline font-medium cursor-pointer"
          >
            Quay lại đăng nhập
          </button>
        }
      >
        <form onSubmit={handleResolveChallenge} className="space-y-5" noValidate>
          <UnderlineField
            id="mfa-code"
            label="Mã xác thực 6 số"
            value={otp}
            onChange={setOtp}
            placeholder="123456"
            inputMode="numeric"
            mono
            autoFocus
            autoComplete="one-time-code"
            disabled={submitting}
          />

          {error && (
            <div
              role="alert"
              className="rounded-[4px] border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs text-destructive"
            >
              {error}
            </div>
          )}

          <Button type="submit" variant="primary" className="w-full h-11" disabled={submitting}>
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ShieldCheck className="w-4 h-4" />
            )}
            {submitting ? 'Đang xác minh…' : 'Xác minh & đăng nhập'}
          </Button>
        </form>
      </AuthShell>
    );
  }

  // Mode 2: Not signed in and no pending challenge
  if (!user) {
    return (
      <AuthShell
        eyebrow="Two-Factor Auth"
        title="Xác thực hai lớp"
        description="Bạn cần đăng nhập trước để thiết lập hoặc xác minh lớp bảo mật hai bước."
      >
        <Link to="/login" className="block">
          <Button variant="primary" className="w-full h-11">
            Đến trang đăng nhập
          </Button>
        </Link>
      </AuthShell>
    );
  }

  // Mode 3: Signed-in user managing TOTP 2FA
  return (
    <AuthShell
      eyebrow="Security Settings"
      title="Bảo mật hai lớp (2FA)"
      description="Bảo vệ tài khoản ClientFinder bằng mã TOTP từ ứng dụng xác thực."
      footer={
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-primary hover:underline font-medium"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Quay lại danh bạ
        </Link>
      }
    >
      <div className="space-y-5">
        {hasTotp || enrolledSuccess ? (
          <div className="rounded-[4px] border border-primary/30 bg-primary/10 p-4 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs leading-relaxed">
              <p className="font-medium text-foreground">Đã bật xác thực hai lớp</p>
              <p className="text-muted-foreground">
                Tài khoản <span className="font-mono text-foreground">{user.email}</span> hiện được bảo vệ bằng mã TOTP khi đăng nhập.
              </p>
            </div>
          </div>
        ) : !secretObj ? (
          <div className="space-y-4">
            <p className="text-xs text-muted-foreground leading-relaxed">
              Khi kích hoạt, mỗi lần đăng nhập bạn sẽ nhập thêm mã 6 chữ số từ ứng dụng như Google Authenticator hoặc Microsoft Authenticator.
            </p>
            {error && (
              <div
                role="alert"
                className="rounded-[4px] border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs text-destructive leading-relaxed"
              >
                {error}
              </div>
            )}
            <Button
              variant="primary"
              className="w-full h-11"
              onClick={handleStartEnroll}
              disabled={enrollLoading}
            >
              {enrollLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ShieldCheck className="w-4 h-4" />
              )}
              {enrollLoading ? 'Đang khởi tạo mã…' : 'Thiết lập TOTP'}
            </Button>
          </div>
        ) : (
          <form onSubmit={handleConfirmEnroll} className="space-y-4" noValidate>
            {qrDataUrl && (
              <div className="flex flex-col items-center gap-2 rounded-[4px] border border-border bg-background p-4">
                <img
                  src={qrDataUrl}
                  alt="Mã QR thiết lập xác thực hai lớp"
                  className="w-[180px] h-[180px] rounded-[4px]"
                />
                <p className="mono-label text-center">Quét mã bằng ứng dụng xác thực</p>
                <p className="font-mono text-xs text-foreground break-all text-center select-all">
                  {secretObj.secretKey}
                </p>
              </div>
            )}

            <UnderlineField
              id="mfa-enroll-code"
              label="Mã xác nhận 6 số"
              value={otp}
              onChange={setOtp}
              placeholder="123456"
              inputMode="numeric"
              mono
              autoFocus
              disabled={submitting}
            />

            {error && (
              <div
                role="alert"
                className="rounded-[4px] border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs text-destructive"
              >
                {error}
              </div>
            )}

            <Button type="submit" variant="primary" className="w-full h-11" disabled={submitting}>
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ShieldCheck className="w-4 h-4" />
              )}
              {submitting ? 'Đang kích hoạt…' : 'Kích hoạt xác thực hai lớp'}
            </Button>
          </form>
        )}
      </div>
    </AuthShell>
  );
}
