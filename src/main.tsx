import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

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
      <App />
    </StrictMode>,
  );
}
