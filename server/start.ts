import 'dotenv/config';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const publicConfig = {
  firebaseApiKey: process.env.FIREBASE_WEB_API_KEY ?? '',
  firebaseProjectId: process.env.FIREBASE_PROJECT_ID ?? '',
};

await writeFile(
  resolve(process.cwd(), 'dist/runtime-config.js'),
  'window.__APP_CONFIG__ = ' + JSON.stringify(publicConfig) + ';\n',
  'utf8',
);

await import('./index.ts');
