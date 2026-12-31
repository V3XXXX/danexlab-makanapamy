import { Component, type ErrorInfo, type ReactNode } from 'react';
import { COPY } from '@/lib/i18n';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/** Catches unexpected render errors and shows a calm, bilingual recovery screen. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // The app has no analytics; log only to the local console for debugging.
    console.error('MakanApaMY render error', error, info.componentStack);
  }

  private goHome = (): void => {
    window.location.hash = '#/';
    this.setState({ hasError: false });
  };

  render(): ReactNode {
    if (!this.state.hasError) return this.props.children;
    const isEnglish = typeof document !== 'undefined' && document.documentElement.lang.toLowerCase().startsWith('en');
    const copy = COPY[isEnglish ? 'en' : 'ms'];
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F5F2E9] px-4 py-12 text-[#141613]">
        <div className="w-full max-w-lg rounded-xl border-2 border-[#141613] bg-white p-6 shadow-[6px_6px_0_#141613] md:p-8">
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#9B2C17]">MakanApaMY · DanexLab</p>
          <h1 className="mt-3 font-display text-3xl font-bold leading-[0.98] tracking-[-0.03em]">{copy['common.errorTitle']}</h1>
          <p className="mt-3 text-base leading-relaxed text-[#555A52]">{copy['common.errorBody']}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex min-h-11 items-center justify-center rounded-md border-2 border-[#141613] bg-[#D4FA45] px-4 py-2 font-bold text-[#141613] shadow-[4px_4px_0_#141613]"
            >
              {copy['common.reload']}
            </button>
            <button
              type="button"
              onClick={this.goHome}
              className="inline-flex min-h-11 items-center justify-center rounded-md border-2 border-[#141613] bg-white px-4 py-2 font-bold text-[#141613]"
            >
              {copy['common.goHome']}
            </button>
          </div>
        </div>
      </main>
    );
  }
}
