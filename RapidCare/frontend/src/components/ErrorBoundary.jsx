import React from "react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("[ErrorBoundary] Caught render crash:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#f8fbff] p-6 text-slate-900">
          <div className="max-w-xl rounded-[12px] border border-rose-200 bg-white p-6 shadow-md">
            <h1 className="text-lg font-semibold text-rose-700">Admin Dashboard Failed to Render</h1>
            <p className="mt-2 text-sm text-slate-600">
              A runtime error occurred while rendering the admin dashboard. Check browser console logs for details.
            </p>
            <pre className="mt-4 overflow-auto rounded bg-slate-50 p-3 text-xs text-slate-700">
              {String(this.state.error?.message || this.state.error || "Unknown error")}
            </pre>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
