import React from 'react';

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error('mono/board UI error:', error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex h-full w-full items-center justify-center bg-bg px-6 text-text-primary">
        <div className="max-w-sm text-center">
          <p className="text-[16px] font-semibold tracking-[-0.02em]">Something went wrong</p>
          <p className="mt-1 text-[12.5px] text-text-secondary">
            The canvas hit an unexpected error. Reload to keep working — your boards are saved locally.
          </p>
          <button
            type="button"
            className="mt-4 rounded-md bg-ink px-3 py-1.5 text-[12.5px] font-medium text-ink-contrast"
            onClick={() => window.location.reload()}
          >
            Reload
          </button>
        </div>
      </div>
    );
  }
}
