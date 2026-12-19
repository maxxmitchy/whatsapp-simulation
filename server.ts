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

  app.use(vite.middlewares);

  app.listen(port, host, () => {
    console.log(`Conversation Studio full-stack dev server listening on http://${host}:${port}`);
  });
}

void startDevServer();
