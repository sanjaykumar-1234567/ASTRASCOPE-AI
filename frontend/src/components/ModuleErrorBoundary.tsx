import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ModuleErrorBoundaryProps {
  moduleName: string;
  children: React.ReactNode;
}

interface ModuleErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ModuleErrorBoundary extends React.Component<
  ModuleErrorBoundaryProps,
  ModuleErrorBoundaryState
> {
  constructor(props: ModuleErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ModuleErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering error',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error(`[ASTRASCOPE ModuleErrorBoundary:${this.props.moduleName}]`, error, info.componentStack);
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="glass-panel rounded-xl p-6 border border-rose-500/40 bg-rose-950/20 text-xs space-y-3">
          <div className="flex items-center gap-2 text-rose-300 font-semibold text-sm">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>{this.props.moduleName} encountered a rendering error</span>
          </div>
          <p className="font-mono text-rose-200/90 bg-slate-950/70 p-3 rounded-lg border border-rose-500/20">
            {this.state.errorMessage}
          </p>
          <button
            type="button"
            onClick={this.handleRetry}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Retry Module
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
