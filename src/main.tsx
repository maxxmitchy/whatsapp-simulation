import {Component, StrictMode, type ErrorInfo, type ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const PRELOAD_RELOAD_KEY = 'conversation-studio:preload-reload-ts';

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
    try {
      const last = Number(sessionStorage.getItem(PRELOAD_RELOAD_KEY) ?? '0');
      if (Date.now() - last > 15_000) {
        sessionStorage.setItem(PRELOAD_RELOAD_KEY, String(Date.now()));
        window.location.reload();
      }
    } catch {
      window.location.reload();
    }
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
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={{minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, fontFamily: 'Inter, system-ui, sans-serif', background: '#f8fafc', color: '#0f172a'}}>
        <div style={{maxWidth: 420, background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 24, textAlign: 'center'}}>
          <h1 style={{margin: '0 0 8px', fontSize: 18, fontWeight: 700}}>The studio could not finish loading</h1>
          <p style={{margin: '0 0 16px', fontSize: 14, color: '#475569'}}>{this.state.error.message || 'An unexpected error interrupted loading.'}</p>
          <button type="button" onClick={() => window.location.reload()} style={{padding: '8px 16px', borderRadius: 8, border: 'none', background: '#10251e', color: '#fff', fontWeight: 600, cursor: 'pointer'}}>Reload workspace</button>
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
  void import('./components/motion/MotionHeadlessRenderer').then(({mountMotionHeadlessRenderer}) => {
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
