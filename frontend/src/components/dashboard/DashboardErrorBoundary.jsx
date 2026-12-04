import { Component } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default class DashboardErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering error in this dashboard section.',
    };
  }

  componentDidUpdate(prevProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  componentDidCatch(error, info) {
    console.error('Dashboard section error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="dash-card-in rounded-[1.75rem] border border-rose-200 bg-white p-8 shadow-xs text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 border border-rose-200">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h2 className="font-arch text-xl font-black text-[#2B1600]">
              Unable to render this section
            </h2>
            <p className="text-xs sm:text-sm text-[#2B1600]/65 max-w-md mx-auto">
              {this.state.errorMessage}
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-4 py-2 text-xs font-bold text-[#2B1600] hover:border-[#CFB37F]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </button>
            {this.props.onGoHome && (
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, errorMessage: '' });
                  this.props.onGoHome();
                }}
                className="cursor-pointer rounded-xl bg-[#2B1600] px-4 py-2 text-xs font-bold text-[#CFB37F] shadow-[-0.125rem_0.125rem_0_0_#CFB37F]"
              >
                Back to Dashboard
              </button>
            )}
          </div>
        </section>
      );
    }

    return this.props.children;
  }
}
