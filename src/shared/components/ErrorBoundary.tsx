import React from "react";

interface ErrorBoundaryProps {
  children: React.ReactNode;
  resetKey?: string;
  title?: string;
  description?: string;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidUpdate(previousProps: ErrorBoundaryProps) {
    if (this.state.error && previousProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  private retry = () => {
    this.setState({ error: null });
  };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main
        role="alert"
        aria-live="assertive"
        className="min-h-screen bg-canvas px-4 py-10 flex items-center justify-center"
      >
        <section className="w-full max-w-lg rounded-2xl border border-line bg-surface p-6 text-center shadow-ih-md">
          <h1 className="font-display text-xl font-bold text-ink">
            {this.props.title || "Não foi possível carregar o ItemHub."}
          </h1>
          <p className="mt-2 text-sm text-ink-secondary">
            {this.props.description || "Ocorreu um erro inesperado. Tente novamente ou recarregue a página."}
          </p>
          <button
            type="button"
            onClick={this.retry}
            className="mt-5 min-h-11 rounded-[10px] bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover motion-fast"
          >
            Tentar novamente
          </button>
        </section>
      </main>
    );
  }
}
