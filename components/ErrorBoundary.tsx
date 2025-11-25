
import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null
  };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
    this.setState({ errorInfo });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '20px', fontFamily: 'sans-serif', textAlign: 'center', direction: 'rtl' }}>
          <h1 style={{ color: '#e11d48' }}>عذراً، حدث خطأ غير متوقع.</h1>
          <p style={{ color: '#475569', marginBottom: '20px' }}>يرجى تحديث الصفحة أو المحاولة لاحقاً.</p>
          <details style={{ whiteSpace: 'pre-wrap', textAlign: 'left', direction: 'ltr', background: '#f1f5f9', padding: '10px', borderRadius: '8px', overflow: 'auto', maxHeight: '300px' }}>
            <summary style={{ cursor: 'pointer', color: '#3b82f6' }}>تفاصيل الخطأ (للمطورين)</summary>
            <br />
            <strong>{this.state.error?.toString()}</strong>
            <br />
            {this.state.errorInfo?.componentStack}
          </details>
          <button 
            onClick={() => window.location.reload()}
            style={{ marginTop: '20px', padding: '10px 20px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', fontSize: '16px' }}
          >
            تحديث الصفحة
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
