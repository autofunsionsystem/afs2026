import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from './ui/Button';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Đã xảy ra sự cố không mong muốn.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('ClientFinder ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-[4px] border border-border bg-card p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-[4px] bg-destructive/15 border border-destructive/30 flex items-center justify-center text-destructive shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <p className="mono-label">Hệ thống</p>
                <h1 className="font-display text-lg font-semibold">Đã xảy ra lỗi hiển thị</h1>
              </div>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Ứng dụng gặp lỗi khi tải dữ liệu. Vui lòng tải lại trang để tiếp tục làm việc.
            </p>
            <Button
              variant="primary"
              className="w-full"
              onClick={() => window.location.reload()}
            >
              <RotateCcw className="w-4 h-4" />
              Tải lại trang
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
