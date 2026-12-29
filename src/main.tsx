import {Component, StrictMode, type ErrorInfo, type ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {isDynamicImportError, retryDynamicImport, triggerGuardedModuleReload} from './lib/dynamicImport';

if (typeof window !== 'undefined') {
  if (typeof document !== 'undefined' && !document.querySelector('link[data-inter-font]')) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600;700&family=Inter:wght@400;500;600;700;800&family=Playfair+Display:ital,wght@0,600;0,700;1,600&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap';
    link.dataset.interFont = 'true';
    document.head.appendChild(link);
  }
  window.addEventListener('vite:preloadError', event => {
    event.preventDefault();
    triggerGuardedModuleReload();
  });
}

type ErrorBoundaryProps = {children: ReactNode};
type ErrorBoundaryState = {error: Error | null};

class AppErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  declare props: Readonly<ErrorBoundaryProps>;
  state: ErrorBoundaryState = {error: null};

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {error};
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application render error:', error, info.componentStack);
    if (isDynamicImportError(error)) {
      triggerGuardedModuleReload();
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="min-h-screen grid place-items-center p-6 bg-slate-50 text-slate-900 font-sans">
        <div className="max-w-md bg-white border border-slate-200 rounded-xl p-6 text-center shadow-sm">
          <h1 className="m-0 mb-2 text-lg font-bold">The studio could not finish loading</h1>
          <p className="m-0 mb-4 text-sm text-slate-600">{this.state.error.message || 'An unexpected error interrupted loading.'}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-lg border-0 bg-[#10251e] text-white font-semibold cursor-pointer"
          >
            Reload workspace
          </button>
        </div>
      </div>
    );
  }
}

const rootEl = document.getElementById('root')!;
const isMotionRenderView =
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('view') === 'motion-render';

if (isMotionRenderView) {
  void retryDynamicImport(() => import('./components/motion/MotionHeadlessRenderer')).then(({mountMotionHeadlessRenderer}) => {
    mountMotionHeadlessRenderer(rootEl);
  });
} else {
  createRoot(rootEl).render(
    <StrictMode>
      <AppErrorBoundary>
        <App />
      </AppErrorBoundary>
    </StrictMode>,
  );
}
