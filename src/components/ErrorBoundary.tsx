import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F7F5] text-[#141413] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-black/10 p-8 space-y-4">
            <p className="text-xs uppercase tracking-widest text-[#66645E]">BICHITRA Notice</p>
            <h1 className="font-[var(--font-display)] text-2xl font-semibold">
              Something interrupted your session
            </h1>
            <p className="text-sm text-[#66645E] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#0F5132] text-white text-sm font-medium hover:bg-[#0B3D26] transition-colors"
            >
              Reload Storefront
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
