import 'dotenv/config';
import { createServer as createViteServer } from 'vite';

// This entry point is the Vite-backed development server, including hosted
// app-preview containers. Preserve explicit test mode for emulator-backed E2E
// runs; otherwise select development behavior before importing the API app.
if (process.env.NODE_ENV !== 'test') process.env.NODE_ENV = 'development';

export function parseListenOptions(
  argv: string[],
  envPort = process.env.PORT,
): { port: number; host: string } {
  let port = Number(envPort ?? 3000);
  let host = '0.0.0.0';

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--port' && argv[index + 1]) {
      const parsed = Number(argv[index + 1]);
      if (Number.isInteger(parsed) && parsed > 0) port = parsed;
      index += 1;
    } else if (arg.startsWith('--port=')) {
      const parsed = Number(arg.slice('--port='.length));
      if (Number.isInteger(parsed) && parsed > 0) port = parsed;
    } else if (arg === '--host' && argv[index + 1]) {
      host = argv[index + 1];
      index += 1;
    } else if (arg.startsWith('--host=')) {
      host = arg.slice('--host='.length);
    }
  }

  if (!Number.isInteger(port) || port <= 0) port = 3000;
  return { port, host };
}

const NOOP_VITE_CLIENT_SOURCE = `const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  const noop = () => {};
  return {
    data: {},
    accept: noop,
    acceptExports: noop,
    dispose: noop,
    prune: noop,
    decline: noop,
    invalidate: noop,
    on: noop,
    off: noop,
    send: noop,
  };
}
export function injectQuery(url) {
  return url;
}
export class ErrorOverlay extends HTMLElement {}
`;

async function startDevServer() {
  const { app } = await import('./server/index');
  const { port, host } = parseListenOptions(process.argv.slice(2));
  const hmrDisabled = process.env.DISABLE_HMR === 'true' || Boolean(process.env.K_SERVICE);
  const configuredAllowedHosts = (process.env.VITE_ALLOWED_HOSTS ?? '')
    .split(',')
    .map(host => host.trim())
    .filter(Boolean);
  const allowedHosts = configuredAllowedHosts.length > 0
    ? configuredAllowedHosts
    : process.env.K_SERVICE
      ? ['.run.app']
      : [];
  const vite = await createViteServer({
    server: {
      middlewareMode: true,
      // Hosted preview domains must be explicitly trusted; never disable Vite's host check.
      allowedHosts,
      hmr: hmrDisabled ? false : true,
      ...(hmrDisabled ? { ws: false } : {}),
    },
    appType: 'spa',
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API_ROUTE_NOT_FOUND', message: 'The requested API endpoint does not exist.' });
  });

  if (hmrDisabled) {
    // Vite 6 still injects /@vite/client in middlewareMode even when hmr/ws are false,
    // attempting a broken WebSocket to port 24678 and throwing an uncaught pageerror.
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.type('application/javascript').send(NOOP_VITE_CLIENT_SOURCE);
    });
  }

  app.use(vite.middlewares);

  app.listen(port, host, () => {
    console.log(`Conversation Studio full-stack dev server listening on http://${host}:${port}`);
  });
}

void startDevServer();
