import React from 'react';
import { Link } from 'react-router-dom';

export function ClientFinderLogo({ size = 'md' }: { size?: 'sm' | 'md' }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <svg
        className={size === 'sm' ? 'w-5 h-5' : 'w-6 h-6'}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="2"
          y="2"
          width="20"
          height="20"
          rx="3"
          className="stroke-primary"
          strokeWidth="1.75"
        />
        <circle cx="12" cy="10.5" r="3" className="fill-primary" />
        <path
          d="M7.5 17.5C8.6 15.6 10.2 14.8 12 14.8C13.8 14.8 15.4 15.6 16.5 17.5"
          className="stroke-primary"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
      </svg>
      <span
        className={
          size === 'sm'
            ? 'font-display text-base font-bold tracking-tight text-foreground'
            : 'font-display text-lg font-bold tracking-tight text-foreground'
        }
      >
        ClientFinder
      </span>
    </span>
  );
}

export function AuthShell({
  eyebrow,
  title,
  description,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="w-full border-b border-border">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/login" className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-[4px]">
            <ClientFinderLogo />
          </Link>
          <span className="mono-label hidden sm:inline">Internal Directory</span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:py-16">
        <div className="w-full max-w-[420px]">
          <div className="rounded-[4px] border border-border bg-card p-6 sm:p-8">
            <div className="space-y-2 mb-6">
              <p className="mono-label text-primary">{eyebrow}</p>
              <h1 className="font-display text-2xl font-bold tracking-tight text-foreground text-balance">
                {title}
              </h1>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {description}
              </p>
            </div>
            {children}
          </div>
          {footer && <div className="mt-5 text-center text-sm text-muted-foreground">{footer}</div>}
        </div>
      </main>
    </div>
  );
}

export function GoogleGlyph() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function UnderlineField({
  id,
  label,
  type = 'text',
  value,
  onChange,
  placeholder,
  error,
  autoFocus,
  autoComplete,
  inputMode,
  mono,
  disabled,
}: {
  id: string;
  label: string;
  type?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
  autoFocus?: boolean;
  autoComplete?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  mono?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="mono-label block">
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        autoComplete={autoComplete}
        inputMode={inputMode}
        disabled={disabled}
        className={`w-full bg-transparent border-0 border-b border-border py-2.5 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary transition-colors disabled:opacity-50 ${
          mono ? 'font-mono tabular-nums tracking-wide' : 'font-sans'
        } ${error ? 'border-destructive focus:border-destructive' : ''}`}
      />
      {error && (
        <p role="alert" className="text-xs text-destructive pt-0.5">
          {error}
        </p>
      )}
    </div>
  );
}

export function mapAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email hoặc mật khẩu không chính xác.';
    case 'auth/invalid-email':
      return 'Địa chỉ email không hợp lệ.';
    case 'auth/email-already-in-use':
      return 'Email này đã được đăng ký tài khoản.';
    case 'auth/weak-password':
      return 'Mật khẩu quá yếu. Vui lòng chọn tối thiểu 6 ký tự.';
    case 'auth/too-many-requests':
      return 'Bạn đã thử quá nhiều lần. Vui lòng đợi ít phút rồi thử lại.';
    case 'auth/popup-closed-by-user':
      return 'Đã huỷ cửa sổ đăng nhập.';
    case 'auth/popup-blocked':
      return 'Trình duyệt đã chặn cửa sổ đăng nhập. Vui lòng cho phép pop-up và thử lại.';
    case 'auth/operation-not-allowed':
      return 'Phương thức đăng nhập email/mật khẩu chưa được bật trong Firebase Console. Vui lòng đăng nhập bằng Google hoặc bật Email/Password trong mục Authentication.';
    case 'auth/invalid-action-code':
    case 'auth/expired-action-code':
      return 'Liên kết đặt lại mật khẩu đã hết hạn hoặc không hợp lệ.';
    case 'auth/network-request-failed':
      return 'Không thể kết nối mạng. Vui lòng kiểm tra kết nối Internet.';
    default:
      return 'Đã xảy ra lỗi xác thực. Vui lòng thử lại.';
  }
}
