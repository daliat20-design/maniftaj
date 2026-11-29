import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen bg-[#FAF5E8] text-[#0F433E] flex items-center justify-center p-6"
        >
          <div className="max-w-md w-full bg-[#FFFDF8] rounded-3xl border border-[#E5DEC9] p-6 text-right space-y-4">
            <h1 className="font-display text-xl font-bold">אירעה שגיאה בלתי צפויה</h1>
            <p className="text-sm text-[#456863]">
              אנא רענני את העמוד ונסי שוב. אם הבעיה נמשכת, ניתן לפנות לדלית ואלסי.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F433E] text-white font-display font-bold text-sm cursor-pointer"
            >
              רענון העמוד
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
