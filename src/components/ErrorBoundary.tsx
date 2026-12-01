import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.error('Application error caught by ErrorBoundary:', error.message);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen flex items-center justify-center bg-[#DCE3F7] text-[#0B1E49] p-6"
        >
          <div className="max-w-md w-full bg-[#EAEFFB] border border-[#0B1E49]/15 rounded-2xl p-6 text-center shadow-lg">
            <h2 className="text-xl font-bold mb-2">حدث خطأ غير متوقع</h2>
            <p className="text-sm text-[#0B1E49]/80 mb-5">
              نعتذر عن هذا الخلل المؤقت. يمكنك إعادة تحميل الصفحة للمتابعة.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-[#1546C2] hover:bg-[#0E3496] text-white text-sm font-semibold transition-colors cursor-pointer"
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
