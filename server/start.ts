import 'dotenv/config';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

if (process.env.NODE_ENV === 'production' && (process.env.FIREBASE_AUTH_EMULATOR_HOST || process.env.FIRESTORE_EMULATOR_HOST)) {
  throw new Error('Firebase emulator endpoints must never be configured in production.');
}

const publicConfig = {
  firebaseApiKey: process.env.FIREBASE_WEB_API_KEY ?? '',
  firebaseProjectId: process.env.FIREBASE_PROJECT_ID ?? '',
};

await writeFile(
  resolve(process.cwd(), 'dist/runtime-config.js'),
  'window.__APP_CONFIG__ = ' + JSON.stringify(publicConfig) + ';\n',
  'utf8',
);

const { startServer } = await import('./index.ts');
startServer();
