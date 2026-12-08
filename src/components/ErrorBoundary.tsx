import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAFAFA] text-[#171717] flex items-center justify-center p-6 text-center">
          <div className="max-w-md bg-white border border-neutral-200 rounded-xl p-8 space-y-4">
            <h1 className="font-display text-xl font-bold text-[#C8102E]">
              تعذر إتمام العملية
            </h1>
            <p className="text-sm text-neutral-600 leading-relaxed">
              حدث خطأ أثناء الاتصال بقاعدة البيانات أو التحقق من الصلاحيات. يرجى إعادة تحميل الصفحة والمحاولة مجدداً.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-lg cursor-pointer"
            >
              إعادة تحميل الصفحة
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
